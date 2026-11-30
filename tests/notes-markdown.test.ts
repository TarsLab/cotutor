/** 笔记和课本报告按同一套 Markdown 显示，文件里的内容不能成为 HTML 或可执行链接。 */
import assert from 'node:assert/strict';
import { renderMarkdown } from '../src/ui/shared/markdown.ts';

const doc = renderMarkdown(
  [
    '---',
    '昵称: 小禾',
    '---',
    '# 标题',
    '一段 **粗**，*斜*，`代码`，==高亮==。',
    '',
    '- [x] 做过',
    '- [ ] 待做',
    '1. 一',
    '2. 二',
    '',
    '> 引用',
    '',
    '> [!note] 约定',
    '> 正文',
    '',
    '| A | B |',
    '| --- | --- |',
    '| 1 | 2 |',
    '---',
    '```html',
    '<b>代码</b>',
    '```',
    '<i>原文</i>',
    '[网站](https://example.org)',
    '[[笔记#标题|去看看]]',
    '![[图.png]]',
    '[[缺篇]]'
  ].join('\n'),
  {
    link: (t, wiki) =>
      wiki ? { '笔记#标题': '/parent/notes?path=n#note-title', '图.png': '/api/parent/vault/asset?path=x.png' }[t] : undefined
  }
);
for (const value of [
  '<dt>昵称</dt><dd>小禾</dd>',
  'id="note-标题"',
  '<p>',
  '<strong>粗</strong>',
  '<em>斜</em>',
  '<code>代码</code>',
  '<mark>高亮</mark>',
  '☑ 做过',
  '☐ 待做',
  '<ol>',
  '<blockquote>',
  'class="callout"',
  '<th>A</th>',
  '<td>2</td>',
  '<hr>',
  '&lt;b&gt;代码&lt;/b&gt;',
  '&lt;i&gt;原文&lt;/i&gt;',
  'href="https://example.org"',
  'href="/parent/notes?path=n#note-title"',
  'src="/api/parent/vault/asset?path=x.png"',
  'class="unresolved">缺篇'
])
  assert.ok(doc.includes(value), value);
assert.doesNotMatch(doc, /<input|<i>原文|<b>代码/);
const content = '<img onload="raw"> [无效](data:text/html,raw) [[标题"|<i>]]';
const escaped = renderMarkdown(content);
assert.doesNotMatch(escaped, /<img|href="data:|<i>/);
assert.match(escaped, /&lt;img/);
const md = '---\r\ncotutor: profile\r\n---\r\n# 一\r\n连续一段话';
const at = md.indexOf('一段');
for (const tail of [false, true]) {
  const result = renderMarkdown(md, { cut: { at, tail } });
  assert.equal(result.match(/class="read-cut"/g)?.length, 1);
  assert.ok(result.includes(tail ? '<span class="faded">连续</span>' : '<span class="faded">一段话</span>'));
}
assert.match(renderMarkdown('```\n## 不是标题\n- 观察: 不是观察\n```', { observations: true }), /<pre><code>## 不是标题/);
console.log('笔记块、行内语法、链接、转义和双向阅读边界通过');
