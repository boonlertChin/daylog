// Jira card descriptions (Atlassian Document Format) → safe HTML. Free of DOM/db so it can be unit-tested (web/test/adf.test.mjs).
// Every text and attribute is escaped and only http(s)/mailto links are kept, so card text can never run as code.
(function (root) {
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const link = (href, html) => (/^(https?:|mailto:)/i.test(href || '') ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${html}</a>` : html);
  const MARKS = { strong: 'strong', em: 'em', code: 'code', strike: 's', underline: 'u' };
  const WRAP = { paragraph: 'p', bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote', tableRow: 'tr', tableHeader: 'th', tableCell: 'td', decisionList: 'ul', decisionItem: 'li', taskList: 'ul' };

  function text(n) {
    return (n.marks || []).reduce((html, m) => {
      if (m.type === 'link') return link(m.attrs && m.attrs.href, html);
      const tag = MARKS[m.type];
      return tag ? `<${tag}>${html}</${tag}>` : html;
    }, esc(n.text));
  }

  function node(n) {
    if (!n || typeof n !== 'object') return '';
    const a = n.attrs || {}, kids = () => (Array.isArray(n.content) ? n.content : []).map(node).join('');
    if (WRAP[n.type]) return `<${WRAP[n.type]}>${kids()}</${WRAP[n.type]}>`;
    switch (n.type) {
      case 'text': return text(n);
      case 'hardBreak': return '<br>';
      case 'rule': return '<hr>';
      case 'heading': return `<h4>${kids()}</h4>`;
      case 'codeBlock': return `<pre><code>${kids()}</code></pre>`;
      case 'table': return `<div class="scroll"><table>${kids()}</table></div>`;
      case 'panel': return `<blockquote>${kids()}</blockquote>`;
      case 'taskItem': return `<li>${a.state === 'DONE' ? '☑' : '☐'} ${kids()}</li>`;
      case 'expand': case 'nestedExpand': return `<p><strong>${esc(a.title)}</strong></p>${kids()}`;
      case 'mention': case 'status': return esc(a.text);
      case 'emoji': return esc(a.text || a.shortName);
      case 'date': return esc(Number(a.timestamp) ? new Date(Number(a.timestamp)).toISOString().slice(0, 10) : '');
      case 'inlineCard': case 'blockCard': case 'embedCard': return link(a.url, esc(a.url));
      case 'mediaSingle': case 'mediaGroup': case 'mediaInline': case 'media': return '<em class="nomedia">[รูปหรือไฟล์แนบ — ดูใน Jira]</em>';
      default: return kids(); // unknown node: keep its text
    }
  }

  root.DaylogAdf = { toHtml: (doc) => (typeof doc === 'string' ? `<p>${esc(doc)}</p>` : node(doc)) };
})(globalThis);
