/*
 * Stand-in for the Claude artifact runtime (window.claude.use).
 * The app was written against claude.use('db') (Firestore-like) and claude.use('mcp')
 * (Atlassian MCP). Here both talk to our own NestJS backend instead, so index.html
 * barely changed. Later you can replace these calls in the app with direct fetches.
 */
(function () {
  async function api(method, url, body) {
    let r;
    try {
      r = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw { code: 'upstream_error', message: 'ต่อ backend ไม่ได้: ' + (e && e.message) };
    }
    if (r.status === 401) {
      location.href = '/auth/github';
      throw { code: 'unauthenticated', message: 'ต้อง sign in ใหม่' };
    }
    const t = await r.text();
    let j = null;
    try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) {
      const msg = j && (Array.isArray(j.message) ? j.message.join(', ') : j.message);
      throw { code: (j && j.code) || 'http_' + r.status, message: msg || t.slice(0, 200) };
    }
    return j;
  }

  /* ---------- db: Firestore-like API over /api/db ---------- */
  const listeners = {};
  const cache = {};
  const snap = (col) => ({
    docs: (cache[col] || []).map((d) => ({
      id: d.id,
      data: () => { const { id, ...rest } = d; return rest; },
    })),
    metadata: { fromCache: false },
  });
  async function refresh(col) {
    cache[col] = await api('GET', '/api/db/' + col);
    (listeners[col] || new Set()).forEach((l) => l.cb(snap(col)));
  }
  function refreshAll() {
    Object.keys(listeners).forEach((col) => {
      if (listeners[col].size) refresh(col).catch((e) => listeners[col].forEach((l) => l.err && l.err(e)));
    });
  }
  window.addEventListener('focus', refreshAll);
  setInterval(refreshAll, 60000);

  const db = {
    collection(col) {
      return {
        onSnapshot(cb, err) {
          const l = { cb, err };
          (listeners[col] = listeners[col] || new Set()).add(l);
          refresh(col).catch((e) => err && err(e));
          return () => listeners[col].delete(l);
        },
        async add(data) {
          const r = await api('POST', '/api/db/' + col, data);
          await refresh(col);
          return { id: r.id };
        },
      };
    },
    doc(path) {
      const i = path.indexOf('/');
      const col = path.slice(0, i), id = path.slice(i + 1);
      const u = '/api/db/' + col + '/' + encodeURIComponent(id);
      return {
        async set(d) { await api('PUT', u, d); await refresh(col); },
        async update(d) { await api('PATCH', u, d); await refresh(col); },
        async delete() { await api('DELETE', u); await refresh(col); },
      };
    },
  };

  /* ---------- mcp: the Atlassian MCP calls the app makes → /api/jira ---------- */
  const mcp = {
    async callTool(_server, tool, args) {
      args = args || {};
      if (tool === 'searchJiraIssuesUsingJql') {
        return { payload: await api('POST', '/api/jira/search', { jql: args.jql, fields: args.fields, maxResults: args.maxResults }) };
      }
      if (tool === 'atlassianUserInfo') return { payload: await api('GET', '/api/jira/myself') };
      const name = args.name, i = args.inputs || {};
      const key = encodeURIComponent(i.issueIdOrKey || '');
      if (tool === 'executeRead' && name === 'listJiraIssueWorklogs') {
        const q = new URLSearchParams();
        if (i.startedAfter != null) q.set('startedAfter', i.startedAfter);
        if (i.startedBefore != null) q.set('startedBefore', i.startedBefore);
        return { payload: await api('GET', '/api/jira/issue/' + key + '/worklog?' + q) };
      }
      if (tool === 'executeWrite' && name === 'addOrEditJiraIssueWorklog') {
        const body = { timeSpent: i.timeSpent, started: i.started, comment: i.comment };
        const p = i.worklogId
          ? await api('PUT', '/api/jira/issue/' + key + '/worklog/' + encodeURIComponent(i.worklogId), body)
          : await api('POST', '/api/jira/issue/' + key + '/worklog', body);
        return { payload: p };
      }
      throw { code: 'unsupported_tool', message: tool + ' ' + (name || '') };
    },
  };

  window.claude = {
    async use(cap) {
      if (cap === 'db') return db;
      if (cap === 'mcp') return mcp;
      return null;
    },
  };
})();
