import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/adf.js';

const { toHtml } = globalThis.DaylogAdf;
const doc = (...content) => ({ type: 'doc', version: 1, content });
const p = (...content) => ({ type: 'paragraph', content });
const t = (text, ...marks) => ({ type: 'text', text, marks });

test('headings, lists, marks and code', () => {
  assert.equal(toHtml(doc({ type: 'heading', attrs: { level: 2 }, content: [t('เป้าหมาย')] })), '<h4>เป้าหมาย</h4>');
  assert.equal(toHtml(doc({ type: 'bulletList', content: [{ type: 'listItem', content: [p(t('a', { type: 'strong' }))] }] })), '<ul><li><p><strong>a</strong></p></li></ul>');
  assert.equal(toHtml(doc({ type: 'codeBlock', content: [t('x < 1')] })), '<pre><code>x &lt; 1</code></pre>');
});
test('card text and links cannot inject code', () => {
  assert.equal(toHtml(doc(p(t('<img src=x onerror=alert(1)>')))), '<p>&lt;img src=x onerror=alert(1)&gt;</p>');
  assert.equal(toHtml(doc(p(t('go', { type: 'link', attrs: { href: 'javascript:alert(1)' } })))), '<p>go</p>');
  assert.match(toHtml(doc(p(t('go', { type: 'link', attrs: { href: 'https://a.co/"onclick="x' } })))), /href="https:\/\/a\.co\/&quot;onclick=&quot;x"/);
  assert.equal(toHtml(doc(p({ type: 'inlineCard', attrs: { url: 'data:text/html,x' } }))), '<p>data:text/html,x</p>');
});
test('attachments are named, unknown nodes keep their text, empty is empty', () => {
  assert.match(toHtml(doc({ type: 'mediaSingle', content: [{ type: 'media' }] })), /ดูใน Jira/);
  assert.equal(toHtml(doc({ type: 'futureNode', content: [p(t('kept'))] })), '<p>kept</p>');
  assert.equal(toHtml(null), '');
  assert.equal(toHtml(doc()), '');
});
