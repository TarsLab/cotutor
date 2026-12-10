/** 分块包导入用自造的真正 PDF。校验完整覆盖、跨页、失败不落盘、并发、改名与家长端 HTTP 入口。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { BOOK_INDEX_VERSION, type ZonePack, type ZonePage } from '../src/schema/index.ts';
import { bookIndex, pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { bookZones, vaultZonesDir, readZoneBook, writeZonePages } from '../src/memory/textbook-zones.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-pack-'));
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, createHandler } = await import('../src/app/http/app.ts');
const { fetchZonePack } = await import('../src/app/textbook-download.ts');
const { root } = await initWorkspace({ slug: 'pack', dir: join(home, 'ws') });
const ws = loadWorkspace(root), shelf = ws.paths.textbooks, cache = join(root, '.cotutor', 'textbooks');
await mkdir(shelf, { recursive: true });
const file = '数学二年级上册-试验版.pdf', pdf = join(shelf, file);
await writeFile(pdf, makePdf([['MAPLE'], ['BIRCH'], ['WILLOW']]));
const id = await pdfIdentity(pdf), index = (await bookIndex(shelf, cache, file))!;
const perPage = index.pages.map((p): ZonePack['content']['pages'][number] => ({
  page: p.n, name: String(p.n), kind: '正文', printed: p.n, base: jsonDigest(p),
  zones: [{ id: p.n + '-1', kind: 'para', label: '新稿', say: [[0, p.lines[0].text.length]], box: [0, 0, 1000, 1000] }],
}));
const build = (pages = perPage, revision = 1, sha256 = id.sha256) => {
  const content: ZonePack['content'] = {
    source: { sha256, bytes: id.bytes, pages: 3 }, extractor: BOOK_INDEX_VERSION, revision,
    layout: 'math', toc: [], lessons: [{ title: '甲', from: 1, to: 2, pages: [1, 2], unit: null, no: null, kind: 'lesson' }, { title: '乙', from: 3, to: 3, pages: [3, 3], unit: null, no: null, kind: 'lesson' }], pages
  };
  return JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
};
const vdir = vaultZonesDir(shelf, id.sha), old: ZonePage[] = perPage.map(p => ({ page: p.page, name: p.name, kind: p.kind, zones: [{ id: p.page + '-1', kind: 'para', box: [0, 0, 1000, 1000], label: '原稿' }] }));
const view = async () => { const i = (await bookIndex(shelf, cache, file))!; return bookZones(shelf, cache, i); };
const server = createServer(createHandler(createContext(ws)));
let expected = build(), corrupt = false;
const remote = createServer((req, res) => {
  if (req.url?.endsWith(id.sha256 + '.json')) {
    res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({
      v: 4, source: id.sha256, extractor: BOOK_INDEX_VERSION, revision: 1,
      bytes: Buffer.byteLength(expected), sha256: createHash('sha256').update(expected).digest('hex'), url: '/pack'
    }));
  }
  else if (req.url === '/pack') res.end(corrupt ? 'damaged' : expected);
  else { res.writeHead(404); res.end(); }
});
async function serve(s: typeof server) { await new Promise<void>(r => s.listen(0, '127.0.0.1', r)); return 'http://127.0.0.1:' + (s.address() as { port: number }).port; }
try {
  const initial = await view(); assert.ok(initial.rules[1]);
  await writeZonePages(vdir, index, old, 'workbench');
  const part = build(perPage.slice(0, 2));
  await installZonePack(shelf, part);
  let v = await view();
  assert.equal(v.vault[1].zones[0].say, 'MAPLE'); assert.equal(v.vault[2].zones[0].say, 'BIRCH');
  assert.equal(v.vault[3].zones[0].label, '原稿');
  const pointer = () => readFile(join(vdir, '.current'), 'utf8');
  const first = await pointer();
  await installZonePack(shelf, part);
  assert.equal(await pointer(), first, '重复安装同一份包时直接使用已安装的一代');
  const orphan = structuredClone(perPage);
  orphan[1].zones[0].cont = '缺页-1';
  await assert.rejects(installZonePack(shelf, build(orphan)), /前页/);
  await assert.rejects(installZonePack(shelf, build([perPage[1]])), /缺少同一课/);
  await assert.rejects(installZonePack(shelf, part.replace('新稿', '坏稿')), /校验/);
  await assert.rejects(installZonePack(shelf, build(perPage, 1, 'a'.repeat(64))), /SHA-256/);
  assert.equal(await pointer(), first);
  await Promise.all([installZonePack(shelf, build(perPage.slice(0, 2), 2)), installZonePack(shelf, build(perPage.slice(2), 2))]);
  assert.equal((await view()).vault[3].zones[0].say, 'WILLOW');
  await writeZonePages(vdir, index, [old[1]], 'workbench');
  assert.equal((await view()).vault[2].zones[0].label, '原稿');
  const guided = build([perPage[0], { ...perPage[1], fallback: true }], 3);
  await installZonePack(shelf, guided);
  assert.equal((await view()).vault[2].zones[0].label, '原稿', '整课补齐的底页保留已有家庭稿');
  assert.equal((await readZoneBook(vdir))?.pages['2'].by, 'workbench');
  const saved = await pointer();
  await installZonePack(shelf, guided);
  assert.equal(await pointer(), saved);
  await rm(join(vdir, '.packages', saved, '002.json'));
  await installZonePack(shelf, guided);
  assert.equal((await view()).vault[2].zones[0].say, 'BIRCH', '没有已有页时安装随包底页');
  const base = await serve(server);
  const res = await fetch(base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: expected });
  assert.equal(res.status, 200, await res.text()); assert.equal((await view()).vault[2].zones[0].label, '新稿');
  const cold = join(home, 'cold'), reloaded = (await bookIndex(shelf, cold, file))!;
  v = await bookZones(shelf, cold, reloaded);
  assert.deepEqual(v.rules, {}); assert.equal(await stat(cold).then(() => true, () => false), false);
  assert.equal((await readZoneBook(vdir))?.pages['1'].by, 'pack');
  await rm(join(vdir, '.packages', await pointer(), '002.json'));
  await installZonePack(shelf, expected);
  assert.equal((await view()).vault[2].zones[0].say, 'BIRCH', '同一份包可修复缺页');
  process.env.COTUTOR_ZONES_URL = await serve(remote);
  const fetched = await fetchZonePack(ws, file, 'community'); assert.equal(fetched.sha256, id.sha256);
  const before = await pointer(); corrupt = true;
  await assert.rejects(fetchZonePack(ws, file, 'community'), /校验|不完整/);
  assert.equal(await pointer(), before);
  console.log('整课覆盖、断包拒绝、并发更新、离线重开、家长端导入和社区下载通过');
} finally {
  for (const s of [server, remote]) if (s.listening) await new Promise<void>((r, j) => s.close(e => e ? j(e) : r()));
  await rm(home, { recursive: true, force: true });
}
