/** 笔记页走家长的路由读取库内文件，来历用真实话题索引重新核对。临时 HOME、库和索引贯穿全程。 */
import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { ConversationIndex } from '../src/schema/index.ts';
import './_check.ts';
import { createServer } from 'node:http';
import { once } from 'node:events';

const home = await realpath(await mkdtemp(join(tmpdir(), 'cotutor-notes-')));
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, createHandler, route } = await import('../src/app/http/app.ts');
const { writeIndex, undoVaultWrite, deleteThread } = await import('../src/runtime/journal/store.ts');
try {
  const now = new Date(2026, 10, 30, 12);
  const { root } = await initWorkspace({ slug: 'notes', grade: 2, now });
  const ws = loadWorkspace(root),
    ctx = createContext(ws, { now: () => now });
  const put = async (p: string, text: string) => {
    const f = join(ws.paths.vault, p);
    await mkdir(dirname(f), { recursive: true });
    await writeFile(f, text);
  };
  const request = (part: string, path = '') => route('GET', '/api/parent/vault/' + part + '?' + new URLSearchParams({ path }), ctx);
  async function note(path: string) {
    const r = await request('note', path);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    return r.json as { html: string; use: string; obsidian: string | null; mtime: number; issues: unknown[] };
  }
  const line = '- 2026-11-30 先摆小棒。',
    date = '2026-11-30';
  const diary = '## 数学 · 摆小棒\n\n- 观察:学会了。\n';
  const other = '## 数学 · 摆小棒\n\n- 观察:第二遍。\n';
  await put('档案外的材料.md', '# 说明\n正文');
  await put(
    '孩子.md',
    '---\ncotutor: profile\nsemester: 二年级上\n---\n[[档案外的材料#说明|材料]] [[教材/数学二年级上册.pdf]] ![[图.png]] [[缺失]] [[档案外的材料#没有|缺节]] [[#本篇标题]]\n## 本篇标题\n' +
      '甲'.repeat(4010)
  );
  await put('图.png', '图片字节');
  await put('教材/数学二年级上册.pdf', '%PDF');
  await put('记忆/孩子.md', '---\ncotutor: memory\nagent: all\n---\n' + line + '\n- 家长后来写的\n');
  await put('我的记忆.md', '---\ncotutor: memory\nagent: math-tutor/检查作业\n---\n' + line + '\n');
  await put('日记/' + date + '.md', diary + '\n' + other);
  await put('计划/2026-W49.md', '---\nweek: 2026-W49\nstatus: draft\n---\n## 数学老师\n- 练习');
  await put('另一份.md', '---\ncotutor: profile\n---\n');
  await put('.obsidian/藏起来.md', '隐藏');
  await put('作业本/数学/2026-11-30/1230-1.jpg', '照片');
  const format = await readFile(join(import.meta.dirname, '../skills/cotutor-workbook/references/格式.md'), 'utf8');
  const wb = JSON.parse(/```json\n([\s\S]+?)\n```/.exec(format)![1]);
  await put('练习册/示例/workbook.json', JSON.stringify(wb));
  await put('练习册/示例/' + wb.pages[0].image.file, '页图');
  const index: ConversationIndex = {
    tutor: 'math-tutor',
    date,
    session: null,
    sessions: {},
    ratings: {},
    booked: {},
    messages: [
      {
        job: 'a',
        thread: 'a',
        at: now.toISOString(),
        from: 'kid',
        text: '一起来摆',
        result: 'ok',
        artifacts: [],
        activity: { name: '检查作业', params: {} },
        memoryLines: [{ before: null, after: line }],
        childLines: [{ before: null, after: line }]
      },
      {
        job: 'b',
        thread: 'a',
        at: now.toISOString(),
        from: 'system',
        text: '记账',
        result: 'ok',
        artifacts: [],
        bookkeep: { thread: 'a' },
        diaryBlock: diary
      },
      { job: 'c', thread: 'c', at: now.toISOString(), from: 'kid', text: '再来', result: 'ok', artifacts: [], diaryBlock: other }
    ]
  };
  await writeIndex(ws, index);
  const tree = (await request('tree')).json as {
    version: string;
    rows: { path: string; group: string; issue?: boolean }[];
    files: { path: string }[];
  };
  const loc = (path: string) => tree.rows.find((r) => r.path === path);
  assert.equal(loc('孩子.md')?.group, '孩子');
  assert.equal(loc('我的记忆.md')?.group, '老师们');
  assert.equal(loc('计划/2026-W49.md')?.group, '计划');
  assert.ok(loc('另一份.md')?.issue);
  assert.equal(loc('练习册/示例/workbook.json')?.group, '书和本子');
  assert.equal(loc('作业本/数学/2026-11-30/1230-1.jpg')?.group, '书和本子');
  assert.ok(tree.files.every((f) => !f.path.split('/').some((s) => s.startsWith('.'))));
  const profile = await note('孩子.md');
  assert.ok(profile.obsidian?.startsWith('obsidian://open?path='));
  assert.match(profile.html, /read-cut/);
  assert.match(profile.html, /href="\/parent\/notes\?path=.*#note-/);
  assert.match(profile.html, /href="\/parent\/books\?file=/);
  assert.match(profile.html, /src="\/api\/parent\/vault\/asset/);
  assert.match(profile.html, /class="unresolved">缺失/);
  assert.match(profile.html, /class="unresolved">缺节/);
  assert.match(profile.html, /#note-%E6%9C%AC/);
  assert.match((await note('档案外的材料.md')).use, /按需|翻/);
  assert.match((await note('练习册/示例/workbook.json')).html, /第 1 页/);
  assert.match((await note('另一份.md')).use, /老师读的是/);
  const cached = join(ws.root, '.cotutor', 'vault-origins-v1.json');
  const cacheTime = (await stat(cached)).mtimeMs;
  assert.match((await note('记忆/孩子.md')).html, /thread=a/);
  assert.match((await note('记忆/孩子.md')).html, /你或助手写的/);
  assert.match((await note('我的记忆.md')).html, /thread=a/);
  const html = (await note('日记/' + date + '.md')).html;
  assert.match(html, /thread=a/);
  assert.match(html, /thread=c/);
  assert.match(html, /class="observation"/);
  assert.equal((await stat(cached)).mtimeMs, cacheTime);
  await undoVaultWrite(ws, 'math-tutor', date, 'a', { kind: 'child', job: 'a', n: 0 });
  assert.notEqual(((await request('version')).json as { version: string }).version, tree.version);
  assert.doesNotMatch((await note('记忆/孩子.md')).html, /thread=a/);
  assert.match((await note('我的记忆.md')).html, /thread=a/);
  await deleteThread(ws, 'math-tutor', date, 'a');
  assert.doesNotMatch((await note('日记/' + date + '.md')).html, /thread=a/);
  assert.match((await note('日记/' + date + '.md')).html, /thread=c/);
  await put('孩子.md', '---\ncotutor: 不认识\n---\n刚换好');
  assert.match((await note('孩子.md')).html, /刚换好/);
  assert.ok((await note('孩子.md')).issues.length);
  const asset = await request('asset', '图.png');
  assert.equal(asset.contentType, 'image/png');
  assert.equal(asset.cacheControl, 'private, no-store');
  assert.ok(asset.sandboxFile);
  for (const p of ['../外部.png', '.obsidian/藏起来.md', '图.png/../孩子.md']) assert.equal((await request('note', p)).status, 404);
  assert.equal((await request('asset', '孩子.md')).status, 404);
  if (process.platform !== 'win32') {
    await writeFile(join(home, '外面.png'), '外部');
    await symlink(join(home, '外面.png'), join(ws.paths.vault, '外链.png'));
    await symlink(join(ws.paths.vault, '.obsidian', '藏起来.md'), join(ws.paths.vault, '暗链.md'));
    await symlink(join(ws.paths.vault, '图.png'), join(ws.paths.vault, '内链.png'));
    assert.equal((await request('asset', '外链.png')).status, 404);
    assert.equal((await request('note', '暗链.md')).status, 404);
    assert.equal((await request('asset', '内链.png')).status, 200);
  }
  assert.equal((await route('PUT', '/api/parent/vault/note?path=孩子.md', ctx)).status, 405);
  if (process.platform !== 'win32' && process.getuid?.() !== 0) {
    const locked = '还没同步.md';
    await put(locked, '临时检查文件');
    const lockedFile = join(ws.paths.vault, locked);
    await chmod(lockedFile, 0);
    try {
      const tree = (await request('tree')).json as { rows: {path:string;issue?:boolean}[] };
      assert.ok(tree.rows.find((r) => r.path === locked)?.issue);
      const blocked = await note(locked);
      assert.ok(blocked.issues.length);
      assert.match(blocked.html, /暂时读不到正文/);
    } finally { await chmod(lockedFile, 0o600); }
  }
  const server = createServer(createHandler(ctx));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const url = 'http://127.0.0.1:' + addr.port + '/api/parent/vault/asset?';
    const pdf = await fetch(url + new URLSearchParams({ path: '教材/数学二年级上册.pdf' }), { headers: { range: 'bytes=0-2' } });
    assert.equal(pdf.status, 206);
    assert.equal(await pdf.text(), '%PD');
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.equal(pdf.headers.get('cache-control'), 'private, no-store');
    await put('图.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const svg = await fetch(url + new URLSearchParams({ path: '图.svg' }), { method: 'HEAD' });
    assert.equal(svg.headers.get('x-content-type-options'), 'nosniff');
    assert.match(svg.headers.get('content-security-policy') ?? '', /sandbox/);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
} finally {
  await rm(home, { recursive: true, force: true });
}
console.log('笔记目录、原文渲染、资产范围、练习册、来历与撤回均已验证');
