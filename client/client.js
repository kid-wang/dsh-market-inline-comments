window.__ModuleLoader__.load({
  id: '@kid-wang/dsh-market-inline-comments',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const h = React.createElement;
    const CHANNEL = '/dsh-market-inline-comments';

    const zh = {
      meta: {
        title: 'DSH 市场评论（内置）',
        description: '在 DSH 内直接阅读和发表 DSH 市场插件的评论，无需跳转到浏览器 GitHub。'
      },
      button: '评论',
      title: '插件评论',
      subtitle: '来自 GitHub Discussions（内置阅读）',
      loading: '正在加载评论…',
      retry: '重试',
      loadFailed: '评论加载失败，请检查网络后重试。',
      noComments: '还没有评论，来做第一个吧。',
      noDiscussion: '这个插件还没有评论帖（GitHub Discussion）。',
      commentCount: '{count} 条评论',
      reply: '回复',
      cancel: '取消',
      send: '发表',
      sending: '发表中…',
      placeholder: '写下你的评论…',
      loginNeeded: '需要先设置 GitHub Personal Access Token（PAT）才能发表评论。',
      tokenTitle: '设置 GitHub 令牌',
      tokenLabel: 'Personal Access Token',
      tokenPlaceholder: 'ghp_…（需要 Discussions 权限，请勿分享）',
      tokenPrompt: '粘贴 GitHub Personal Access Token（需 Discussions 写权限）：',
      saveToken: '保存令牌',
      clearToken: '移除令牌',
      tokenSaved: '令牌已保存（仅存于本机 DSH 凭据库）。',
      tokenCleared: '令牌已移除。',
      configured: '已配置 GitHub 令牌',
      notConfigured: '未配置令牌（可阅读评论，发表需先设置）',
      postFailed: '发表失败：',
      posted: '评论已发布。',
      openOnGithub: '在 GitHub 上查看原帖',
      close: '关闭'
    };

    const en = {
      meta: {
        title: 'DSH Market Inline Comments',
        description: 'Read and post DSH-market plugin comments inside DSH without opening GitHub in a browser.'
      },
      button: 'Comments',
      title: 'Plugin comments',
      subtitle: 'From GitHub Discussions, read inline',
      loading: 'Loading comments…',
      retry: 'Retry',
      loadFailed: 'Failed to load comments. Check your network and retry.',
      noComments: 'No comments yet. Be the first.',
      noDiscussion: 'No discussion thread exists for this plugin yet.',
      commentCount: '{count} comments',
      reply: 'Reply',
      cancel: 'Cancel',
      send: 'Post',
      sending: 'Posting…',
      placeholder: 'Write a comment…',
      loginNeeded: 'Set a GitHub Personal Access Token (PAT) before posting.',
      tokenTitle: 'GitHub token',
      tokenLabel: 'Personal Access Token',
      tokenPlaceholder: 'ghp_… (needs Discussions access; keep it private)',
      tokenPrompt: 'Paste a GitHub Personal Access Token (needs Discussions write access):',
      saveToken: 'Save token',
      clearToken: 'Remove token',
      tokenSaved: 'Token saved (stored in local DSH credentials only).',
      tokenCleared: 'Token removed.',
      configured: 'GitHub token configured',
      notConfigured: 'No token configured (reading is fine; set a token to post)',
      postFailed: 'Posting failed: ',
      posted: 'Comment posted.',
      openOnGithub: 'Open thread on GitHub',
      close: 'Close'
    };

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

    function requestRpc(connection, endpoint, payload) {
      if (!connection?.rpc?.call) return Promise.reject(new Error('RPC unavailable'));
      return connection.rpc.call(CHANNEL, endpoint, payload ?? {});
    }

    const css = `
.dsmic-btn{appearance:none;border:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.3));background:transparent;color:var(--dsw-alias-label-secondary,#8b8b8b);border-radius:var(--dsw-radius-sm,6px);padding:2px 8px;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}
.dsmic-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));color:var(--dsw-alias-label-primary,#222)}
.dsmic-btn-primary{background:var(--dsw-alias-brand-primary,#4f6ef7);border-color:var(--dsw-alias-brand-primary,#4f6ef7);color:#fff}
.dsmic-btn-primary:disabled{opacity:.5;cursor:default}
.dsmic-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);padding:24px}
.dsmic-dialog{width:min(660px,100%);max-height:82vh;display:flex;flex-direction:column;background:var(--dsw-alias-bg-layer-1,#1e1e1e);color:var(--dsw-alias-label-primary,#eee);border:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.3));border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.45);overflow:hidden}
.dsmic-head{padding:16px 20px;border-bottom:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.2));display:flex;align-items:flex-start;gap:12px}
.dsmic-head-main{flex:1;min-width:0}
.dsmic-title{margin:0;font-size:16px;font-weight:600}
.dsmic-sub{margin:4px 0 0;font-size:12px;color:var(--dsw-alias-label-tertiary,#888)}
.dsmic-close{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#aaa);font-size:20px;line-height:1;cursor:pointer;padding:2px 6px}
.dsmic-close:hover{color:var(--dsw-alias-label-primary,#fff)}
.dsmic-status{padding:10px 20px;border-bottom:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.2));font-size:12px;color:var(--dsw-alias-label-secondary,#aaa);display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dsmic-dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-error-primary,#e5484d)}
.dsmic-dot-on{background:var(--dsw-alias-state-success-primary,#3fb950)}
.dsmic-link{color:var(--dsw-alias-brand-primary,#6c8cff);text-decoration:none}
.dsmic-link:hover{text-decoration:underline}
.dsmic-list{flex:1;overflow-y:auto;padding:12px 20px;display:flex;flex-direction:column;gap:12px}
.dsmic-empty{padding:32px 8px;text-align:center;color:var(--dsw-alias-label-tertiary,#888);font-size:13px}
.dsmic-comment{display:flex;gap:10px;padding:12px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.08));border-radius:8px}
.dsmic-avatar{width:30px;height:30px;border-radius:50%;flex:0 0 auto;background:var(--dsw-alias-brand-primary,#4f6ef7);color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600}
.dsmic-comment-main{flex:1;min-width:0}
.dsmic-meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--dsw-alias-label-secondary,#aaa);flex-wrap:wrap}
.dsmic-meta strong{color:var(--dsw-alias-label-primary,#eee);font-weight:600}
.dsmic-body{margin:8px 0 0;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-word}
.dsmic-compose{display:flex;flex-direction:column;gap:8px;padding:12px 20px;border-top:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.2))}
.dsmic-textarea{width:100%;min-height:72px;max-height:180px;resize:vertical;box-sizing:border-box;border-radius:8px;border:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.3));background:var(--dsw-alias-bg-base,transparent);color:var(--dsw-alias-label-primary,#eee);padding:10px;font-size:13px;font-family:inherit}
.dsmic-compose-actions{display:flex;align-items:center;justify-content:space-between;gap:10px}
.dsmic-err{color:var(--dsw-alias-state-error-primary,#e5484d);font-size:12px}
.dsmic-ok{color:var(--dsw-alias-state-success-primary,#3fb950);font-size:12px}
.dsmic-token{display:flex;flex-direction:column;gap:8px;padding:12px 20px;border-top:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.2))}
.dsmic-input{width:100%;box-sizing:border-box;border-radius:8px;border:1px solid var(--dsw-alias-border-tertiary,rgba(127,127,127,.3));background:var(--dsw-alias-bg-base,transparent);color:var(--dsw-alias-label-primary,#eee);padding:8px 10px;font-size:13px;font-family:inherit}
`;

    let styleRefs = 0;
    function ensureStyles() {
      if (typeof document === 'undefined') return () => {};
      styleRefs += 1;
      let el = document.getElementById('dsmic-styles');
      if (!el) {
        el = document.createElement('style');
        el.id = 'dsmic-styles';
        el.textContent = css;
        document.head.appendChild(el);
      }
      return () => {
        styleRefs -= 1;
        if (styleRefs <= 0) { el?.remove(); styleRefs = 0; }
      };
    }

    function CommentsDialog({ url, connection, t, onClose }) {
      const [data, setData] = React.useState(null);
      const [loading, setLoading] = React.useState(true);
      const [error, setError] = React.useState('');
      const [auth, setAuth] = React.useState({ configured: false });
      const [token, setToken] = React.useState('');
      const [showToken, setShowToken] = React.useState(false);
      const [body, setBody] = React.useState('');
      const [replyTo, setReplyTo] = React.useState(null);
      const [replyLabel, setReplyLabel] = React.useState('');
      const [sending, setSending] = React.useState(false);
      const [postNotice, setPostNotice] = React.useState('');
      const [tokenNotice, setTokenNotice] = React.useState('');
      const [reloadKey, setReloadKey] = React.useState(0);
      const dialogRef = React.useRef(null);
      const textareaRef = React.useRef(null);
      const returnFocusRef = React.useRef(null);

      React.useEffect(() => {
        let alive = true;
        (async () => {
          try {
            const status = await requestRpc(connection, 'auth.status', {});
            if (alive) setAuth(status?.ok ? status.value : { configured: false });
          } catch { /* ignore */ }
        })();
        return () => { alive = false; };
      }, [connection, reloadKey]);

      React.useEffect(() => {
        let alive = true;
        setLoading(true);
        setError('');
        (async () => {
          try {
            const result = await requestRpc(connection, 'comments.list', { url });
            if (!alive) return;
            if (!result?.ok) throw new Error(result?.error?.message || t('loadFailed'));
            setData(result.value);
          } catch (e) {
            if (alive) setError(e?.message || t('loadFailed'));
          } finally {
            if (alive) setLoading(false);
          }
        })();
        return () => { alive = false; };
      }, [url, connection, t, reloadKey]);

      React.useEffect(() => {
        if (typeof document === 'undefined') return undefined;
        returnFocusRef.current = document.activeElement;
        const dialog = dialogRef.current;
        if (dialog && typeof dialog.focus === 'function') dialog.focus();
        const onKey = (event) => {
          if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
          if (event.key !== 'Tab' || !dialog) return;
          const focusable = dialog.querySelectorAll('button:not([disabled]), textarea, input, a[href]');
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKey);
        return () => {
          document.removeEventListener('keydown', onKey);
          const previous = returnFocusRef.current;
          if (previous && typeof previous.focus === 'function') previous.focus();
        };
      }, [onClose]);

      const slug = pluginSlug(url);
      const discussionUrl = `https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/discussions?discussions_q=${encodeURIComponent('"plugin:' + slug + '"')}`;

      async function saveToken() {
        if (!token.trim()) return;
        setTokenNotice('');
        try {
          const result = await requestRpc(connection, 'auth.set', { token: token.trim() });
          if (!result?.ok) throw new Error(result?.error?.message || t('postFailed'));
          setAuth({ configured: true });
          setToken('');
          setShowToken(false);
          setTokenNotice(t('tokenSaved'));
        } catch (e) {
          setTokenNotice(t('postFailed') + (e?.message || ''));
        }
      }

      async function clearToken() {
        try {
          await requestRpc(connection, 'auth.clear', {});
          setAuth({ configured: false });
          setTokenNotice(t('tokenCleared'));
        } catch (e) {
          setTokenNotice(t('postFailed') + (e?.message || ''));
        }
      }

      async function submit() {
        if (!body.trim() || sending) return;
        setSending(true);
        setPostNotice('');
        try {
          const result = await requestRpc(connection, 'comments.post', { url, body, replyTo });
          if (result?.error?.code === 'NO_TOKEN' || result?.error?.message === 'NO_TOKEN') {
            setAuth({ configured: false });
            setShowToken(true);
            setPostNotice(t('loginNeeded'));
            return;
          }
          if (!result?.ok) throw new Error(result?.error?.message || t('postFailed'));
          setBody('');
          setReplyTo(null);
          setReplyLabel('');
          setPostNotice(t('posted'));
          setReloadKey(k => k + 1);
        } catch (e) {
          setPostNotice(t('postFailed') + (e?.message || ''));
        } finally {
          setSending(false);
        }
      }

      const dialog = h('div', { className: 'dsmic-overlay', onMouseDown: e => { if (e.target === e.currentTarget) onClose(); } },
        h('div', { className: 'dsmic-dialog', ref: dialogRef, role: 'dialog', 'aria-modal': 'true', 'aria-label': t('title'), tabIndex: -1 },
          h('div', { className: 'dsmic-head' },
            h('div', { className: 'dsmic-head-main' },
              h('h2', { className: 'dsmic-title' }, t('title')),
              h('p', { className: 'dsmic-sub' }, slug ? `plugin:${slug} · ${t('subtitle')}` : t('subtitle'))
            ),
            h('button', { type: 'button', className: 'dsmic-close', title: t('close'), 'aria-label': t('close'), onClick: onClose }, '×')
          ),
          h('div', { className: 'dsmic-status' },
            h('span', { className: 'dsmic-dot' + (auth.configured ? ' dsmic-dot-on' : '') }),
            h('span', null, auth.configured ? t('configured') : t('notConfigured')),
            h('a', { className: 'dsmic-link', href: discussionUrl, target: '_blank', rel: 'noreferrer' }, t('openOnGithub'))
          ),
          h('div', { className: 'dsmic-list', 'aria-live': 'polite' },
            loading ? h('div', { className: 'dsmic-empty' }, t('loading')) : null,
            !loading && error ? h('div', { className: 'dsmic-empty' },
              h('div', null, error),
              h('button', { type: 'button', className: 'dsmic-btn', style: { marginTop: 12 }, onClick: () => setReloadKey(k => k + 1) }, t('retry'))
            ) : null,
            !loading && !error && data?.found === false ? h('div', { className: 'dsmic-empty' }, t('noDiscussion')) : null,
            !loading && !error && data?.found && data.comments.length === 0 ? h('div', { className: 'dsmic-empty' }, t('noComments')) : null,
            !loading && !error && data?.found ? h('div', null,
              h('div', { className: 'dsmic-sub', style: { marginBottom: 4 } }, t('commentCount', { count: data.comments.length })),
              data.comments.map(c => h('div', { className: 'dsmic-comment', key: c.id },
                c.avatar ? h('img', { className: 'dsmic-avatar', src: c.avatar, alt: '' }) : h('div', { className: 'dsmic-avatar' }, (c.author || '?').slice(0, 1).toUpperCase()),
                h('div', { className: 'dsmic-comment-main' },
                  h('div', { className: 'dsmic-meta' },
                    h('strong', null, c.author),
                    h('span', null, new Date(c.createdAt).toLocaleString()),
                    c.reactions ? h('span', null, `❤ ${c.reactions}`) : null,
                    h('button', {
                      type: 'button',
                      className: 'dsmic-btn',
                      style: { marginLeft: 'auto' },
                      'aria-label': `${t('reply')} ${c.author || ''}`,
                      onClick: () => { setReplyTo(c.nodeId || null); setReplyLabel(c.author || ''); setBody(''); if (textareaRef.current) textareaRef.current.focus(); }
                    }, t('reply'))
                  ),
                  h('p', { className: 'dsmic-body' }, c.body)
                )
              ))
            ) : null
          ),
          h('div', { className: 'dsmic-compose' },
            replyTo ? h('div', { className: 'dsmic-sub' }, `${t('reply')} ${replyLabel} · `,
              h('button', { type: 'button', className: 'dsmic-btn', onClick: () => { setReplyTo(null); setReplyLabel(''); } }, t('cancel'))
            ) : null,
            h('textarea', { className: 'dsmic-textarea', ref: textareaRef, value: body, placeholder: t('placeholder'), onChange: e => setBody(e.target.value) }),
            h('div', { className: 'dsmic-compose-actions' },
              h('div', { 'aria-live': 'polite' },
                postNotice ? h('span', { className: postNotice.startsWith(t('posted')) ? 'dsmic-ok' : 'dsmic-err' }, postNotice) : null
              ),
              h('div', { style: { display: 'flex', gap: 8 } },
                h('button', { type: 'button', className: 'dsmic-btn', onClick: () => setShowToken(v => !v) }, t('tokenTitle')),
                h('button', { type: 'button', className: 'dsmic-btn dsmic-btn-primary', disabled: sending || !body.trim(), onClick: submit }, sending ? t('sending') : t('send'))
              )
            )
          ),
          showToken ? h('div', { className: 'dsmic-token' },
            h('div', { className: 'dsmic-sub' }, t('tokenPrompt')),
            h('input', { className: 'dsmic-input', type: 'password', value: token, placeholder: t('tokenPlaceholder'), onChange: e => setToken(e.target.value) }),
            h('div', { 'aria-live': 'polite' },
              tokenNotice ? h('div', { className: tokenNotice.startsWith(t('tokenSaved')) || tokenNotice.startsWith(t('tokenCleared')) ? 'dsmic-ok' : 'dsmic-err' }, tokenNotice) : null
            ),
            h('div', { style: { display: 'flex', gap: 8 } },
              h('button', { type: 'button', className: 'dsmic-btn dsmic-btn-primary', disabled: !token.trim(), onClick: saveToken }, t('saveToken')),
              auth.configured ? h('button', { type: 'button', className: 'dsmic-btn', onClick: clearToken }, t('clearToken')) : null
            )
          ) : null
        )
      );
      return typeof document !== 'undefined' && document.body
        ? ReactDOM.createPortal(dialog, document.body)
        : dialog;
    }

    return {
      inject: ['slots', 'connection', 'locale'],
      apply(ctx) {
        const connection = ctx.connection;

        ctx.effect(() => {
          const disposeLocale = ctx.locale.register('@kid-wang/dsh-market-inline-comments', {
            zh,
            'zh-CN': zh,
            en
          });
          return () => { try { disposeLocale?.(); } catch { /* ignore */ } };
        }, 'dsh-market-inline-comments: locale');
        const t = ctx.locale.bind('@kid-wang/dsh-market-inline-comments');

        ctx.effect(() => {
          const disposeStyles = ensureStyles();
          return () => { try { disposeStyles?.(); } catch { /* ignore */ } };
        }, 'dsh-market-inline-comments: styles');

        const store = { url: null, revision: 0, listeners: new Set() };
        const emit = () => { for (const fn of store.listeners) { try { fn(); } catch { /* ignore */ } } };
        const getSnapshot = () => (store.url ? `${store.url}\u0000${store.revision}` : '');
        const subscribe = (fn) => { store.listeners.add(fn); return () => store.listeners.delete(fn); };
        const openComments = (url) => { store.url = url; store.revision += 1; emit(); };
        const closeComments = () => { store.url = null; store.revision += 1; emit(); };

        function githubUrlFrom(node) {
          let card = node;
          for (let i = 0; i < 8 && card; i += 1) {
            const link = card.querySelector?.('a[href^="https://github.com/"]');
            if (link) return link.getAttribute('href');
            card = card.parentElement;
          }
          return null;
        }

        function InlineCommentsOverlay() {
          const [dialogKey, setDialogKey] = React.useState(getSnapshot());
          const [activeUrl, setActiveUrl] = React.useState(store.url);
          React.useEffect(() => subscribe(() => {
            setDialogKey(getSnapshot());
            setActiveUrl(store.url);
          }), []);
          const url = activeUrl;

          // Intercept the existing dshmarket "评论" button (capture phase) so clicking
          // it opens this native dialog instead of dshmarket's giscus modal / GitHub.
          React.useEffect(() => {
            if (typeof document === 'undefined') return undefined;
            const onClick = (event) => {
              const target = event.target;
              if (!target || typeof target.closest !== 'function') return;
              // dshmarket renders 评论 as a <button>; some builds/skins render it
              // as a link that jumps straight to GitHub. Catch both.
              const clickable = target.closest('button, a[href]');
              if (!clickable || clickable.dataset?.dsmic === '1') return;
              const label = (clickable.textContent || '').trim();
              const labels = new Set([t('button'), '评论', 'Comments', 'コメント']);
              if (!labels.has(label)) return;
              let href = null;
              if (clickable.tagName === 'A' && /^https:\/\/github\.com\//i.test(clickable.getAttribute('href') || '')) {
                href = clickable.getAttribute('href');
              }
              href = href || githubUrlFrom(clickable);
              if (!href) return;
              event.preventDefault();
              event.stopPropagation();
              openComments(href);
            };
            document.addEventListener('click', onClick, true);
            return () => document.removeEventListener('click', onClick, true);
          }, [t]);

          // Built-in Discover cards have no comment button. Add one, keyed off the
          // stable data-market-entry attribute rather than hashed CSS classes.
          React.useEffect(() => {
            if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return undefined;
            let scheduled = false;
            const decorate = () => {
              scheduled = false;
              for (const card of document.querySelectorAll('[data-market-entry]')) {
                if (card.querySelector('[data-dsmic="1"]')) continue;
                const name = card.getAttribute('data-market-entry') || '';
                const link = githubUrlFrom(card);
                const repoUrl = link || (name.includes('/') ? `https://github.com/${name}` : null);
                if (!repoUrl) continue;
                const injected = document.createElement('button');
                injected.type = 'button';
                injected.className = 'dsmic-btn';
                injected.dataset.dsmic = '1';
                injected.title = t('title');
                injected.textContent = t('button');
                injected.addEventListener('click', (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  openComments(repoUrl);
                });
                const actions = card.querySelector('[data-market-entry-actions]');
                (actions || card).appendChild(injected);
              }
            };
            const schedule = () => {
              if (scheduled) return;
              scheduled = true;
              queueMicrotask(decorate);
            };
            const observer = new MutationObserver(schedule);
            observer.observe(document.body, { childList: true, subtree: true });
            decorate();
            return () => observer.disconnect();
          }, [t]);

          if (!url) return null;
          return h(CommentsDialog, {
            key: `${url}:${dialogKey}`,
            url,
            connection,
            t,
            onClose: closeComments
          });
        }

        const stopTop = ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-market-inline-comments'
        }, () => h(InlineCommentsOverlay)));

        ctx.effect(() => async () => {
          try { if (stopTop) await stopTop(); } catch { /* ignore */ }
        }, 'dsh-market-inline-comments: cleanup slots');
      }
    };
  }
});
