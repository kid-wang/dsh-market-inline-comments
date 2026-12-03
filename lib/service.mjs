// @kid-wang/dsh-market-inline-comments — Host service.
//
// Web RPC is mounted DIRECTLY on this plugin's injected `webServer`, following
// the dsh-pocket compatibility path. We deliberately do NOT use
// `connection.rpc.handle()`: in dsh >= 0.1.5-alpha the dsh-client-connection
// service dropped `webServer` from its own inject, so rpc.handle() reads
// `owner.webServer` from the connection service's fiber and throws
// `cannot get property "webServer" without inject` regardless of what THIS
// plugin declares. The wire protocol below is byte-for-byte the same
// (client-request -> server-response), so the browser client is unaffected.

const name = '@kid-wang/dsh-market-inline-comments';
const CHANNEL = '/dsh-market-inline-comments';
const CREDENTIAL_KEY = 'dsh-market-inline-comments/github';
const REPO = 'awesome-dsh-plugin/awesome-dsh-plugin';
const API = 'https://api.github.com';
const BUILD = 'v3-direct-mount';

const BODY_MAX = 8 * 1024 * 1024;
const ENDPOINT_SEGMENT_PATTERN = /^[A-Za-z0-9_$.-]+$/;
const INVALID_RPC_ID = 'invalid-request';

// Bounded in-process caches: GitHub's unauthenticated REST quota is 60/h per IP.
const DISCUSSION_TTL_MS = 10 * 60 * 1000;
const COMMENTS_TTL_MS = 2 * 60 * 1000;
const discussionCache = new Map(); // slug -> { at, discussion }
const commentsCache = new Map();   // number -> { at, value }

function pluginSlug(url) {
  if (typeof url !== 'string') return '';
  let s = url.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/^git\+/, '');
  s = s.replace(/\.git$/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  const parts = s.split('/');
  if (parts.length < 2) return '';
  const owner = parts[0];
  const repo = parts[1];
  const tree = s.indexOf('/tree/');
  if (tree >= 0) {
    const sub = s.slice(tree + '/tree/'.length).split('/').slice(1).join('-');
    return sub ? `${owner}/${repo}--${sub}` : `${owner}/${repo}`;
  }
  return `${owner}/${repo}`;
}

function termFor(url) {
  return `plugin:${pluginSlug(url)}`;
}

async function githubFetch(path, token, options = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'dsh-market-inline-comments'
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(`${API}${path}`, { ...options, headers, signal: controller.signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('GitHub API 请求超时，请重试。');
    throw error;
  } finally {
    clearTimeout(timer);
  }
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* keep raw text */ }
  if (!response.ok) {
    if (response.status === 403 || response.status === 429) {
      const reset = response.headers.get('x-ratelimit-reset');
      const when = reset ? new Date(Number(reset) * 1000).toLocaleTimeString() : '';
      const message = when
        ? `GitHub API 请求次数已达上限，请稍后（${when}）重试，或在令牌设置中配置 Personal Access Token。`
        : 'GitHub API 请求次数已达上限，请稍后重试，或在令牌设置中配置 Personal Access Token。';
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    const error = new Error(body?.message || text || `GitHub HTTP ${response.status}`);
    error.status = response.status;
    error.body = body;
    throw error;
  }
  return { body, remaining: Number(response.headers.get('x-ratelimit-remaining') ?? NaN) };
}

async function findDiscussion(url, token) {
  const term = termFor(url);
  if (!term || term === 'plugin:') return null;
  const slug = pluginSlug(url);
  const cached = discussionCache.get(slug);
  if (cached && Date.now() - cached.at < DISCUSSION_TTL_MS) return cached.discussion;
  for (let page = 1; page <= 10; page += 1) {
    const { body } = await githubFetch(`/repos/${REPO}/discussions?per_page=100&page=${page}`, token);
    if (!Array.isArray(body) || body.length === 0) {
      discussionCache.set(slug, { at: Date.now(), discussion: null });
      return null;
    }
    const hit = body.find(d => d.title === term);
    if (hit) {
      discussionCache.set(slug, { at: Date.now(), discussion: hit });
      return hit;
    }
    if (body.length < 100) {
      discussionCache.set(slug, { at: Date.now(), discussion: null });
      return null;
    }
  }
  return null;
}

async function listComments(url, token) {
  const discussion = await findDiscussion(url, token);
  if (!discussion) return { found: false, comments: [], remaining: NaN };
  const cached = commentsCache.get(discussion.number);
  if (cached && Date.now() - cached.at < COMMENTS_TTL_MS) return cached.value;
  const all = [];
  let remaining = NaN;
  for (let page = 1; page <= 20; page += 1) {
    const result = await githubFetch(`/repos/${REPO}/discussions/${discussion.number}/comments?per_page=100&page=${page}`, token);
    remaining = result.remaining;
    if (!Array.isArray(result.body) || result.body.length === 0) break;
    for (const c of result.body) {
      all.push({
        id: c.id,
        nodeId: c.node_id,
        body: c.body || '',
        author: c.user?.login || 'unknown',
        avatar: c.user?.avatar_url || '',
        createdAt: c.created_at,
        updatedAt: c.updated_at,
        reactions: c.reactions?.total_count || 0
      });
    }
    if (result.body.length < 100) break;
  }
  const value = { found: true, number: discussion.number, comments: all, remaining };
  commentsCache.set(discussion.number, { at: Date.now(), value });
  return value;
}

async function postComment(url, token, bodyText, replyToId) {
  if (!token) throw new Error('NO_TOKEN');
  const discussion = await findDiscussion(url, token);
  if (!discussion) throw new Error('DISCUSSION_NOT_FOUND');
  const query = 'mutation($input: AddDiscussionCommentInput!) { addDiscussionComment(input: $input) { comment { id body } } }';
  const input = { discussionId: discussion.node_id, body: String(bodyText) };
  if (replyToId) input.replyToId = replyToId;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'dsh-market-inline-comments'
      },
      body: JSON.stringify({ query, variables: { input } }),
      signal: controller.signal
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('发表超时，请重试。');
    throw error;
  } finally {
    clearTimeout(timer);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.errors?.length) {
    const message = payload?.errors?.map(e => e.message).join('; ') || payload?.message || `GraphQL HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  commentsCache.delete(discussion.number);
  return { ok: true, comment: payload?.data?.addDiscussionComment?.comment || null };
}

function ok(value) { return { ok: true, value }; }
function fail(message, code = 'bad-request') {
  return { ok: false, error: { code, message, details: { issues: [{ message }] } } };
}

function buildHandler(ctx) {
  const credentials = ctx.credentials || ctx.get?.('credentials');

  async function readToken() {
    if (!credentials) return null;
    const record = await credentials.readRecord(CREDENTIAL_KEY);
    if (record?.kind !== 'grant' || record.payload?.version !== 1 || typeof record.payload.token !== 'string') return null;
    return record.payload.token;
  }
  async function writeToken(token) {
    if (!credentials) throw new Error('NO_CREDENTIALS_STORE');
    await credentials.modifyRecord(CREDENTIAL_KEY, async () => ({ kind: 'grant', payload: { version: 1, token } }));
  }
  async function clearToken() {
    if (!credentials) return;
    await credentials.deleteRecord(CREDENTIAL_KEY);
  }

  return async (endpoint, payload = {}) => {
    try {
      if (endpoint === 'comments.list') {
        if (typeof payload.url !== 'string') return fail('url is required');
        const token = await readToken();
        return ok(await listComments(payload.url, token));
      }
      if (endpoint === 'comments.post') {
        if (typeof payload.url !== 'string' || typeof payload.body !== 'string' || !payload.body.trim()) return fail('url and body are required');
        const token = await readToken();
        if (!token) return fail('NO_TOKEN', 'NO_TOKEN');
        return ok(await postComment(payload.url, token, payload.body, payload.replyTo || null));
      }
      if (endpoint === 'auth.status') {
        return ok({ configured: Boolean(await readToken()) });
      }
      if (endpoint === 'auth.set') {
        if (typeof payload.token !== 'string' || !payload.token.trim()) return fail('token is required');
        await writeToken(payload.token.trim());
        discussionCache.clear();
        commentsCache.clear();
        if (!(await readToken())) {
          await clearToken();
          return fail('Credential readback failed');
        }
        return ok({ configured: true });
      }
      if (endpoint === 'auth.clear') {
        await clearToken();
        discussionCache.clear();
        commentsCache.clear();
        return ok({ configured: false });
      }
      return fail(`Unknown endpoint: ${endpoint}`);
    } catch (error) {
      const message = error?.message || String(error);
      return fail(message, error?.status === 403 || error?.status === 429 ? 'RATE_LIMITED' : 'bad-request');
    }
  };
}

// ---- Wire protocol (client-request -> server-response), mirrored from dsh-pocket ----

function endpointFromPath(channel, pathname) {
  if (!pathname.startsWith(`${channel}/`)) return undefined;
  const endpoint = pathname.slice(channel.length + 1);
  if (endpoint.split('/').some(seg => seg === '' || seg === '.' || seg === '..' || !ENDPOINT_SEGMENT_PATTERN.test(seg))) return undefined;
  return endpoint;
}

function serverResponse(rpcId, result) {
  return new Response(JSON.stringify({ type: 'server-response', rpcId, result }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  });
}

function makeFetchHandler(channel, handler, log) {
  return {
    async fetch(request) {
      const endpoint = endpointFromPath(channel, new URL(request.url).pathname);
      if (request.method !== 'POST' || endpoint === undefined) return new Response('not found', { status: 404 });
      const mediaType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
      if (mediaType !== 'application/json') return new Response('content type must be application/json', { status: 415 });
      let body;
      try { body = await request.json(); } catch { return new Response('body is not JSON', { status: 400 }); }
      const rpcId = body && typeof body.rpcId === 'string' ? body.rpcId : INVALID_RPC_ID;
      const method = body && typeof body.method === 'string' ? body.method : null;
      if (rpcId === INVALID_RPC_ID || method === null) return serverResponse(INVALID_RPC_ID, fail('invalid client-request message'));
      if (method !== endpoint) return serverResponse(rpcId, fail(`method ${JSON.stringify(method)} does not match endpoint ${JSON.stringify(endpoint)}`));
      try {
        return serverResponse(rpcId, await handler(endpoint, body.payload, request.signal));
      } catch (err) {
        log?.error?.(`${name}: rpc ${endpoint} failed: ${err?.message ?? err}`);
        return new Response(`handler failure: ${String(err)}`, { status: 500 });
      }
    }
  };
}

async function httpBridge(req, res, fetchHandler, maxBodyBytes) {
  const abort = new AbortController();
  res.on('close', () => { if (!res.writableEnded) abort.abort(); });
  const declared = req.headers['content-length'];
  if (declared !== undefined && Number(declared) > maxBodyBytes) {
    res.writeHead(413, { connection: 'close' });
    res.end();
    req.destroy();
    return;
  }
  const chunks = [];
  let received = 0;
  let tooLarge = false;
  for await (const chunk of req) {
    received += chunk.length;
    if (received > maxBodyBytes) { tooLarge = true; break; }
    chunks.push(chunk);
  }
  if (tooLarge) {
    res.writeHead(413, { connection: 'close' });
    res.end();
    req.destroy();
    return;
  }
  const url = `http://${req.headers.host ?? '127.0.0.1'}${req.url}`;
  const init = {
    method: req.method ?? 'GET',
    headers: Object.fromEntries(Object.entries(req.headers).filter(([, v]) => typeof v === 'string')),
    signal: abort.signal
  };
  if (chunks.length > 0) init.body = Buffer.concat(chunks);
  const response = await fetchHandler.fetch(new Request(url, init));
  res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
  if (response.body === null) { res.end(); return; }
  for await (const chunk of response.body) {
    if (!res.write(chunk)) {
      await new Promise((resolve) => {
        const done = () => { res.off('drain', done); res.off('close', done); resolve(); };
        res.once('drain', done);
        res.once('close', done);
      });
    }
    if (res.writableEnded) break;
  }
  res.end();
}

function normalizeDisposer(registered) {
  if (typeof registered === 'function') return () => { try { registered(); } catch { /* already cleaned */ } };
  if (registered && typeof registered.then === 'function') {
    let done = false;
    return async () => {
      if (done) return;
      done = true;
      try { const d = await registered; if (typeof d === 'function') d(); } catch { /* already cleaned */ }
    };
  }
  return () => {};
}

function install(ctx) {
  const webServer = ctx.webServer;
  if (!webServer || typeof webServer.register !== 'function') {
    throw new Error(`${name}: webServer service unavailable (${BUILD})`);
  }
  const connection = ctx.connection;
  const log = ctx.logger || console;
  const handler = buildHandler(ctx);
  const fetchHandler = makeFetchHandler(CHANNEL, handler, log);

  ctx.effect(() => {
    const route = {
      kind: 'prefix',
      path: CHANNEL,
      handler: async (req, res) => {
        // requestRejection MUST be called as a method — extracting it loses `this`
        // and turns every request into a 403.
        let rejection;
        if (typeof connection?.requestRejection === 'function') {
          try { rejection = connection.requestRejection(req); } catch { rejection = 403; }
        }
        if (rejection !== undefined) {
          res.writeHead(rejection, { 'content-type': 'text/plain; charset=utf-8' });
          res.end(rejection === 401 ? 'unauthorized' : 'forbidden');
          return;
        }
        await httpBridge(req, res, fetchHandler, BODY_MAX);
      }
    };
    return normalizeDisposer(webServer.register(route));
  }, `${name}: rpc channel`);

  ctx.provide('dshMarketInlineComments', { handler, pluginSlug, termFor, build: BUILD });
}

// connection.requestRejection is a class method on the connection service, so
// only `connection` and `webServer` are needed here (the direct mount does not
// touch connection.rpc at all).
export const inject = ['connection', 'webServer', 'credentials'];
export function apply(ctx) {
  install(ctx);
}
