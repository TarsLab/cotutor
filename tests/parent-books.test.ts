/**
 * 家长课本页的收件走真 HTTP 流，列表和结果读临时 vault。给造的小书配索引，
 * 逐页写入、还原分块，验证助手与工作台的改动都能在下一次读取时看见。
 */
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { bookIndexOf } from './_book.ts';
import { guideAudioSample } from './_guide-audio.ts';

const home = await realpath(await mkdtemp(join(tmpdir(), 'cotutor-parent-books-')));
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, createHandler, route } = await import('../src/app/http/app.ts');
const { receiveBook } = await import('../src/app/http/parent-books.ts');
const { readCover, saveCover } = await import('../src/memory/textbook-cover.ts');
const { readZoneBook, removeZonePages, vaultZonesDir, writeZonePages } = await import('../src/memory/textbook-zones.ts');
const { ruleZones } = await import('../src/memory/textbook-zones-rules.ts');

const { root } = await initWorkspace({ slug: 'book', grade: 2, now: new Date(2026, 10, 30), dir: join(home, 'ws') });
const ws = loadWorkspace(root);
let now = new Date('2026-11-30T08:00:00Z');
const ctx = createContext(ws, { now: () => now });
const dir = ws.paths.textbooks,
  inbox = join(dir, '待整理');
const handler = createHandler(ctx);
const server = createServer((req, res) => {
  if (req.url !== '/small') return handler(req, res);
  void receiveBook(ws, '限制.pdf', req, 12).then((r) => {
    res.writeHead(r.status);
    res.end();
  });
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
const base = '/api/parent/books';
const api = (method: string, part: string, file: string) =>
  route(method, base + '/' + part + '?file=' + encodeURIComponent(file), ctx);
const post = (name: string, bytes: Buffer | string) =>
  fetch(origin + base + '/upload?file=' + encodeURIComponent(name), {
    method: 'POST',
    headers: { 'content-type': 'application/pdf' },
    body: typeof bytes === 'string' ? bytes : new Uint8Array(bytes)
  });
async function until(test: () => Promise<boolean>) {
  for (let i = 0; i < 150; i++) {
    if (await test()) return;
    await delay(20);
  }
  assert.fail('上传临时文件没有在时限内变成预期状态');
}
try {
  const bytes = Buffer.alloc(7_000_000, 32);
  bytes.write('%PDF');
  const received = await Promise.all([post('原名.pdf', bytes), post('原名.pdf', '%PDF-第二份')]);
  const names = await Promise.all(
    received.map(async (r) => {
      assert.equal(r.status, 200);
      return (await r.json()).file;
    })
  );
  assert.deepEqual([...names].sort(), ['原名 (2).pdf', '原名.pdf']);
  assert.deepEqual(await readFile(join(inbox, names[0])), bytes);
  for (const bad of ['../a.pdf', '.a.pdf', 'a/b.pdf', 'a\\b.pdf', 'a.txt']) assert.equal((await post(bad, '%PDF')).status, 400);
  assert.equal((await post('损坏.pdf', '照片')).status, 400);
  const oversize = await new Promise<number | undefined>((resolve, reject) => {
    const req = request(
      origin + base + '/upload?file=test.pdf',
      { method: 'POST', headers: { 'content-type': 'application/pdf', 'content-length': 500 * 1024 * 1024 + 1 } },
      (res) => {
        resolve(res.statusCode);
        res.resume();
        req.destroy();
      }
    );
    req.on('error', reject);
    req.flushHeaders();
  });
  assert.equal(oversize, 413);
  const chunked = await new Promise<number | undefined>((resolve, reject) => {
    const req = request(origin + '/small', { method: 'POST' }, (res) => {
      resolve(res.statusCode);
      res.resume();
    });
    req.on('error', reject);
    req.write('%P');
    req.write('DF-file');
    req.end('too-many');
  });
  assert.equal(chunked, 413);
  const aborted = request(origin + base + '/upload?file=cancel.pdf', {
    method: 'POST',
    headers: { 'content-type': 'application/pdf' }
  });
  aborted.on('error', () => {});
  aborted.write('%PDF-begin');
  await until(async () => (await readdir(inbox)).some((f) => f.startsWith('.upload-')));
  aborted.destroy();
  await until(async () => !(await readdir(inbox)).some((f) => f.startsWith('.upload-')));
  assert.deepEqual((await readdir(inbox)).sort(), [...names].sort());
  await writeFile(join(dir, '原名.pdf'), '%PDF-第三份');
  assert.equal(((await api('PUT', 'move', '原名.pdf')).json as { file: string }).file, '原名 (3).pdf');
  for (const file of await readdir(inbox)) assert.equal((await api('DELETE', 'inbox', file)).status, 200);
  const outside = join(home, '保留.pdf');
  await writeFile(outside, '%PDF');
  await symlink(outside, join(inbox, '链接.pdf'));
  assert.equal((await api('DELETE', 'inbox', '链接.pdf')).status, 404);
  assert.equal(await readFile(outside, 'utf8'), '%PDF');

  const file = '语文二年级上册-甲.pdf',
    alternate = '语文二年级上册-乙.pdf';
  const title = file.slice(0, -4),
    cache = join(root, '.cotutor', 'textbooks');
  const pdf = '%PDF-合成的课本',
    sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
  await mkdir(cache, { recursive: true });
  const index = { ...bookIndexOf(), sha, title, file };
  await writeFile(join(dir, file), pdf);
  await writeFile(join(dir, alternate), pdf);
  await writeFile(join(cache, sha + '.json'), JSON.stringify(index));
  const result = async () => {
    const r = await api('GET', 'result', file);
    assert.equal(r.status, 200);
    return r.json as {
      state: string;
      total: number;
      done: number;
      gradeAudio: { revision: number; count: number } | null;
      from: { file: string };
      workspace: string;
      report: string;
      reportHtml: string;
      lessons: { title: string; done: boolean; by: string; at: string }[];
    };
  };
  assert.equal((await result()).state, 'rules');
  assert.equal((await result()).gradeAudio, null, '同名不同原件不显示已审配音');
  const page = await (await fetch(origin + '/parent/books')).text();
  assert(page.includes('已审配音') && page.includes("path('grade-audio', b.file)") && page.includes('从会员同步'));
  for (const action of ['program-check', 'program-install', 'program-rollback']) {
    assert.ok(!page.includes(action), '家长课本页不显示单题发行操作');
    assert.equal((await api('POST', action, file)).status, 405, '不能绕过整册交付操作单题包');
  }
  const audioPath = base + '/grade-audio?file=' + encodeURIComponent(file);
  for (const action of [audioPath, base + '/fetch?source=member&file=' + encodeURIComponent(file)]) {
    assert.equal((await route('POST', action, ctx, {}, 'anon')).status, 403, '未设 PIN 时会员操作只限本机');
    for (const headers of [
      { 'content-type': 'application/json', origin: 'https://other.invalid' },
      { 'content-type': 'text/plain', origin },
    ]) {
      const refused = await fetch(origin + action, { method: 'POST', headers, body: '{}' });
      assert.equal(refused.status, 400);
      assert.match((await refused.json()).message, /会员页面/);
    }
  }
  const unmatched = await fetch(origin + audioPath, {
    method: 'POST', headers: { 'content-type': 'application/json', origin }, body: '{}'
  });
  assert.equal(unmatched.status, 400);
  assert.deepEqual(Object.keys(await unmatched.json()).sort(), ['error', 'message']);
  assert.equal((await api('POST', 'grade-audio', '../越界.pdf')).status, 400);
  assert.equal((await api('POST', 'grade-audio', '移走了.pdf')).status, 404);
  assert.equal((await api('GET', 'grade-audio', file)).status, 405);
  assert.ok((await result()).workspace.startsWith('~/'));
  const work = join(root, '.cotutor', 'zones-work', title);
  await mkdir(work, { recursive: true });
  await writeFile(join(work, 'prep.json'), JSON.stringify({ sha }));
  const pageDir = vaultZonesDir(dir, sha);
  const pages = ruleZones(index);
  const fish = pages.filter((p) => [2, 3].includes(p.page));
  await writeZonePages(pageDir, { sha, title, from: { file: '下载.pdf', ocr: false, at: now.toISOString() } }, fish, 'agent', now);
  await writeFile(
    join(work, 'progress.json'),
    JSON.stringify({ done: { '小鱼吹泡泡@2': { at: now.toISOString(), pages: fish.map((p) => p.name) } } })
  );
  await writeFile(join(work, '报告.md'), '第一版');
  let book = await result();
  assert.equal(book.done, 1);
  assert.equal(book.state, 'working');
  assert.equal(book.report, '第一版');
  assert.equal(book.reportHtml, '<p>第一版</p>');
  assert.equal(book.from.file, '下载.pdf');
  assert.equal(book.lessons.find((l) => l.title === '小鱼吹泡泡')?.by, 'agent');
  now = new Date(now.getTime() + 3600_001);
  assert.equal((await result()).state, 'stalled');
  await writeFile(join(work, '报告.md'), '第二版 <script>原样的字</script>');
  await writeZonePages(pageDir, { sha, title }, pages, 'workbench', now);
  book = await result();
  assert.equal(book.done, book.total);
  assert.equal(book.state, 'complete');
  assert.match(book.report, /第二版/);
  assert.equal(book.lessons.find((l) => l.title === '小鱼吹泡泡')?.by, 'workbench');
  await removeZonePages(pageDir, [2]);
  assert.equal((await result()).done, book.total - 1);
  await writeFile(join(work, 'prep.json'), JSON.stringify({ sha: '旧书' }));
  book = await result();
  assert.equal(book.report, null);
  assert.equal(book.state, 'rules');
  const kid = async () => JSON.stringify((await route('GET', '/api/kid/textbook/base?tutor=chinese-tutor', ctx)).json);
  assert.ok((await kid()).includes(alternate));
  const choose = await route('PUT', base + '/use?file=' + encodeURIComponent(file) + '&tutor=chinese-tutor', ctx);
  assert.equal(choose.status, 200);
  assert.equal(loadWorkspace(root).config.tutors['chinese-tutor'].book, title);
  assert.ok((await kid()).includes(file));
  assert.equal((await route('PUT', base + '/use?file=' + encodeURIComponent(file) + '&tutor=math-tutor', ctx)).status, 400);
  const coverDir = join(root, '.cotutor', 'covers');
  const jpg = 'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, 224, 0, 0, 255, 217]).toString('base64');
  assert.ok(await saveCover(dir, coverDir, file, jpg));
  const cover = await readCover(dir, coverDir, file);
  assert.ok(cover);
  assert.equal((await api('DELETE', 'file', file)).status, 200);
  assert.equal(await stat(cover.file).catch(() => null), null);
  assert.equal(await stat(join(cache, sha + '.json')).catch(() => null), null);
  assert.ok((await kid()).includes(alternate));
  assert.ok((await readZoneBook(pageDir))?.pages);
  assert.equal((await route('DELETE', base + '/stale?sha=' + sha, ctx)).status, 404);
  assert.equal((await api('DELETE', 'file', alternate)).status, 200);
  assert.equal((await route('DELETE', base + '/stale?sha=' + sha, ctx)).status, 200);

  // 用独立的数学安装代模拟已下载的讲稿。切代后不能把旧版的段数显示在新版上。
  const { installedZonesDir } = await import('../src/memory/textbook-disk.ts');
  const { indexQuestions } = await import('../src/memory/textbook-questions.ts');
  const { prepareGuideAudio } = await import('../src/memory/textbook-guide-audio.ts');
  const { pack, script } = guideAudioSample();
  const math = '数学二年级下册-人教版.pdf', generation = randomUUID();
  const sha256 = createHash('sha256').update(pdf).digest('hex');
  const installed = installedZonesDir(root, sha256), active = join(installed, '.packages', generation);
  await writeFile(join(dir, math), pdf);
  await mkdir(active, { recursive: true });
  await writeFile(join(active, '.index.json'), JSON.stringify({ sha256, index: { ...index, layout: 'math' } }));
  pack.content.source.sha256 = sha256;
  await prepareGuideAudio(root, pack);
  await indexQuestions(root, sha256, active, [{ page: 81,
    zones: [{ id: '76-1.3', kind: 'problem', label: '三图', box: [1, 2, 3, 4], explanation: script }] }]);
  await writeFile(join(installed, '.current'), generation);
  const detail = (await api('GET', 'result', math)).json as { generation: string; layout: string };
  assert.equal(detail.generation, generation);
  assert.equal(detail.layout, 'math');
  const check = () => route('GET', base + '/guide-status?' + new URLSearchParams({ file: math, generation }), ctx);
  assert.deepEqual((await check()).json, { stats: { questions: 1, clips: 37 } });
  await writeFile(join(installed, '.current'), randomUUID());
  assert.equal((await check()).status, 409);
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await rm(home, { recursive: true, force: true });
}
console.log('课本 HTTP 流、收件、选书、逐课进度和分块保留均已验证');
