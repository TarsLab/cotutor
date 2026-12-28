/** 用自造 PDF、隔离的家庭、会员与对象服务验证课本中心，检查云端实际收到的每个请求。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fakeMember } from './_fake-member.ts';
import { makePdf } from './_text-pdf.ts';
import { BOOK_INDEX_VERSION, type ZonePack } from '../src/schema/index.ts';
import { bookIndex, pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { bookZones, vaultZonesDir, writeZonePages } from '../src/memory/textbook-zones.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';

const home = await mkdtemp(join(tmpdir(), 'member-textbooks-'));
process.env.HOME = process.env.USERPROFILE = home;
delete process.env.COTUTOR_WORKSPACE;
const member = await fakeMember();
process.env.COTUTOR_MEMBER_URL = member.url;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { memberStatus } = await import('../src/app/member/auth.ts');
const { createContext, createHandler } = await import('../src/app/http/app.ts');
const { root } = await initWorkspace({ slug: 'test-child', name: '小禾', grade: 2 });
const ws = loadWorkspace(root);
const server = createServer(createHandler(createContext(ws)));
await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
async function post(path: string, body: object, status = 200) {
  const response = await fetch(base + '/api/parent/member/' + path, {
    method: 'POST', headers: { origin: base, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const text = await response.text();
  assert.equal(response.status, status, text);
  assert(!text.includes(member.token) && !text.includes('/basic.zones.json'), '浏览器不接收凭据和签名地址');
  return JSON.parse(text);
}
try {
  await post('textbooks', {}, 401);
  const { attemptId } = await post('login/start', { label: '书房' });
  await post('login/poll', { attemptId });
  member.profile.active = false;
  await post('textbooks', {}, 403);
  member.profile.active = true;
  member.calls.length = 0;
  await post('textbooks', { file: '家庭资料.pdf' }, 400);
  assert.equal(member.calls.length, 0);
  assert.deepEqual(await post('textbooks', {}), { books: [] });

  const name = '语文二年级上册-统编版', file = '小禾改过名字的语文书.pdf';
  const shelf = ws.paths.textbooks, cache = join(root, '.cotutor', 'textbooks');
  const pdf = join(shelf, file), original = makePdf([['MAPLE'], ['BIRCH']]);
  await mkdir(shelf, { recursive: true });
  await writeFile(pdf, original);
  const id = await pdfIdentity(pdf), index = (await bookIndex(shelf, cache, file))!;
  const content: ZonePack['content'] = {
    source: { sha256: id.sha256, pages: 2, bytes: id.bytes }, extractor: BOOK_INDEX_VERSION, revision: 4, layout: 'prose', toc: [],
    lessons: [{ title: '树', no: '1', unit: null, kind: 'lesson', from: 1, to: 2, pages: [1, 2] }],
    pages: index.pages.map(p => ({
      page: p.n, name: String(p.n), kind: '正文', base: jsonDigest(p), printed: p.n,
      zones: [{ id: p.n + '-1', kind: 'para', label: '课文', box: [0, 0, 1000, 1000], say: [[0, 5]] }],
    })),
  };
  const data = JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
  const release = { source: id.sha256, extractor: BOOK_INDEX_VERSION, revision: 4, bytes: Buffer.byteLength(data),
    sha256: createHash('sha256').update(data).digest('hex') };
  const book = { name, pages: 2, ...release };
  member.textbooks.books.push(book);
  member.textbooks.release = { v: 4, ...release };
  member.content['basic.zones.json'] = data;
  const choice = { source: book.source, sha256: book.sha256 };
  const row = async () => (await post('textbooks', {})).books[0];
  const install = (status = 200) => post('textbooks/install', choice, status);
  member.textbooks.books.push({ ...book });
  await post('textbooks', {}, 400);
  member.textbooks.books.pop();
  member.profile.active = false;
  await install(403);
  member.profile.active = true;
  await post('textbooks/install', { ...choice, url: member.url }, 400);
  await post('textbooks/install', { ...choice, sha256: '0'.repeat(64) }, 409);
  await rename(pdf, join(home, file));
  assert.equal((await row()).state, 'missing');
  await install(409);
  await writeFile(join(shelf, name + '.pdf'), makePdf([['ELMS']]));
  assert.equal((await row()).state, 'mismatch');
  await install(409);
  await rename(join(home, file), pdf);
  book.extractor++;
  assert.equal((await row()).state, 'incompatible');
  await install(409);
  book.extractor--;
  const legacy = vaultZonesDir(shelf, id.sha);
  await writeZonePages(legacy, { ...index, from: { file: '私人文件.pdf', ocr: false, at: new Date().toISOString() } }, [], 'agent');
  assert.deepEqual(await row(), { ...book, state: 'ready', file });
  const catalogs = ['/v1/textbooks', '/v1/textbooks?previews=1'];
  assert(member.calls.every(c => catalogs.includes(c.url)));
  member.textbooks.release.revision++;
  await install(409);
  member.textbooks.release.revision--;
  assert(!member.calls.some(c => c.store));
  member.state.corrupt = 'basic.zones.json';
  await install(400);
  member.state.corrupt = '';
  assert.equal((await row()).state, 'ready');
  // 检查查目录之后、下载完成之前出现的本地手校。
  member.state.onObject = async () => {
    await writeZonePages(legacy, index, [{ page: 1, name: '1', kind: '正文', zones: [] }], 'workbench');
  };
  await install(409);
  member.state.onObject = undefined;
  assert.equal((await row()).state, 'protected');
  await install(409);
  await rename(legacy, join(home, '原有手校'));
  assert.deepEqual(await install(), { file, revision: 4, pages: 2 });
  assert.deepEqual(await row(), { ...book, state: 'installed', file });
  const dir = join(root, 'textbook-zones', id.sha256);
  const pointer = () => readFile(join(dir, '.current'), 'utf8');
  const saved = await pointer();
  await install(409);
  const current = (await bookIndex(shelf, cache, file, 'installed'))!;
  const zones = await bookZones(shelf, cache, current);
  assert.equal(zones.vault[1].zones[0].say, 'MAPLE');
  assert.equal(zones.vault[2].zones[0].say, 'BIRCH');
  // 相同修订号、另一份内容，以及丢失了本地索引，都不能误报为安装成功。
  book.sha256 = '0'.repeat(64);
  assert.equal((await row()).state, 'protected');
  book.sha256 = release.sha256;
  const installedIndex = join(dir, '.packages', saved, '.index.json');
  await rename(installedIndex, join(home, '暂存索引'));
  assert.equal((await row()).state, 'protected');
  await rename(join(home, '暂存索引'), installedIndex);
  await writeZonePages(dir, current, [zones.vault[2]], 'workbench');
  assert.equal((await row()).state, 'protected');
  await install(409);
  assert.equal(await pointer(), saved);
  assert.deepEqual(await readFile(pdf), original);
  assert.equal(member.calls.filter(c => c.store).length, 3);
  for (const call of member.calls) {
    assert.equal(call.method, 'GET');
    assert.equal(call.body, '');
    assert.equal(call.auth, call.store ? undefined : 'Bearer ' + member.token);
    if (call.store) assert.equal(call.url, '/basic.zones.json');
    else assert([...catalogs, '/v1/zones/v4/' + BOOK_INDEX_VERSION + '/' + id.sha256 + '.json'].includes(call.url));
  }
  // 新版改两页，本机手校第二页。先检查、查看差异，再确认，任一步不能擅自替换现用分块。
  const localPage = zones.vault[2];
  localPage.zones[0].label = '家庭手校';
  await writeZonePages(dir, current, [localPage], 'workbench');
  const newer = structuredClone(content);
  newer.revision++;
  for (const page of newer.pages) page.zones[0].label = '新版';
  const replacement = JSON.stringify({ v: 4, sha256: jsonDigest(newer), content: newer });
  const next = { ...release, revision: 5, bytes: Buffer.byteLength(replacement), sha256: createHash('sha256').update(replacement).digest('hex') };
  const selected = { source: book.source, sha256: next.sha256 };
  Object.assign(book, next);
  member.textbooks.release = { v: 4, ...next };
  member.content['basic.zones.json'] = replacement;
  member.calls.length = 0;
  assert.deepEqual(await row(), { ...book, state: 'update', localRevision: 4, editedPages: 1, file });
  await post('textbooks/install', selected, 409);
  await post('textbooks/compare', choice, 409);
  assert(!member.calls.some(c => c.store));

  for (const path of ['import', 'fetch?source=member&file=' + encodeURIComponent(file)]) {
    const response = await fetch(base + '/api/parent/books/' + path, {
      method: 'POST', headers: { origin: base, 'content-type': 'application/json' },
      body: path === 'import' ? replacement : '{}',
    });
    const text = await response.text();
    assert.equal(response.status, 409, text);
    assert(text.includes('课本中心'));
  }
  assert.equal(await pointer(), saved);
  member.calls.length = 0;
  const plan = await post('textbooks/compare', selected);
  assert.deepEqual([plan.from, plan.to], [4, 5]);
  assert.deepEqual(plan.changes.map((p: { page: number; kind: string }) => [p.page, p.kind]), [[1, 'remote'], [2, 'conflict']]);
  assert.equal(await pointer(), saved);
  const update = { ...selected, token: plan.token, take: [] };
  const checked = member.calls.length;
  await post('textbooks/update', { ...update, take: [2, 2] }, 400);
  await post('textbooks/update', { ...update, file }, 400);
  await post('textbooks/update', { ...update, token: 'oops' }, 400);
  await post('textbooks/rollback', update, 400);
  assert.equal(member.calls.length, checked);
  await post('textbooks/update', { ...update, take: [1] }, 409);
  member.profile.active = false;
  await post('textbooks/update', update, 403);
  member.profile.active = true;
  book.sha256 = 'f'.repeat(64);
  await post('textbooks/update', update, 409);
  book.sha256 = next.sha256;
  member.textbooks.release.revision++;
  await post('textbooks/update', update, 409);
  member.textbooks.release.revision--;
  await post('textbooks/update', { ...update, token: 'f'.repeat(64) }, 409);
  assert.equal(await pointer(), saved);

  const applied = await post('textbooks/update', update);
  assert.deepEqual(applied, { file, revision: 5, pages: 2, kept: [2], rollback: { revision: 4, token: applied.rollback.token } });
  assert.equal(member.calls.filter(c => c.store).length, 1, '确认更新时可以复用已验过的分块包');
  assert(member.calls.every(c => c.method === 'GET' && c.body === '' && c.auth === (c.store ? undefined : 'Bearer ' + member.token)));
  const cached = (await post('textbooks/check', {})).books[0];
  assert.deepEqual(cached.rollback, applied.rollback);
  assert.equal(cached.state, 'installed');
  const readLabels = async () => {
    const active = (await bookIndex(shelf, cache, file, 'installed'))!;
    const { vault } = await bookZones(shelf, cache, active);
    return [1, 2].map(n => vault[n].zones[0].label);
  };
  assert.deepEqual(await readLabels(), ['新版', '家庭手校']);
  const rollback = { source: book.source, token: applied.rollback.token };
  await post('logout', {});
  member.calls.length = 0;
  const result = async () => {
    const response = await fetch(base + '/api/parent/books/result?file=' + encodeURIComponent(file));
    assert.equal(response.status, 200);
    return response.json();
  };
  assert.equal((await fetch(base + '/parent/books')).status, 200);
  assert.deepEqual((await result()).rollback, { ...rollback, revision: 4 });
  await post('textbooks/rollback', { ...rollback, token: '0'.repeat(64) }, 409);
  assert.deepEqual(await post('textbooks/rollback', rollback), { revision: 4 });
  await post('textbooks/rollback', rollback, 409);
  assert.equal((await result()).rollback, undefined);
  assert.equal(member.calls.length, 0);
  assert.equal(await pointer(), saved);
  assert.deepEqual(await readLabels(), ['课文', '家庭手校']);
  assert.deepEqual(await readFile(pdf), original);

  // 讲解没开通的册退回基础分块，云端连分块也没有时说明原因。已开通的册名原样带到状态里。
  const again = await post('login/start', { label: '书房' });
  await post('login/poll', { attemptId: again.attemptId });
  Object.assign(member.profile, { books: ['数学二年级上册-人教版'] });
  assert.deepEqual(await memberStatus().then(s => 'books' in s && s.books), ['数学二年级上册-人教版']);
  member.textbooks.locked = true;
  const fetchBook = async () => {
    const response = await fetch(base + '/api/parent/books/fetch?source=member&file=' + encodeURIComponent(file), {
      method: 'POST', headers: { origin: base, 'content-type': 'application/json' }, body: '{}' });
    return { status: response.status, text: await response.text() };
  };
  // 同科还留着另一份不同指纹的试验原件。按家庭操作明确选定要领讲稿的这册，CLI 也要读到新配置。
  const selectedBook = await fetch(base + '/api/parent/books/use?tutor=chinese-tutor&file=' + encodeURIComponent(file), {
    method: 'PUT', headers: { origin: base, 'content-type': 'application/json' }, body: '{}' });
  assert.equal(selectedBook.status, 200);
  const release4 = member.textbooks.release;
  member.textbooks.release = undefined;
  const refused = await fetchBook();
  assert(refused.status >= 400 && refused.text.includes('这一册的讲解还没有开通'), refused.text);
  const { textbookCommand } = await import('../src/app/cli/textbook.ts');
  await assert.rejects(textbookCommand(['fetch', file], { source: 'member' }, { workspace: root, json: false }),
    (e: Error) => e.constructor.name === 'UsageError' && e.message.includes('这一册的讲解还没有开通'), '命令行只报一句原因，不打堆栈');
  member.textbooks.release = release4;
  assert(!(await fetchBook()).text.includes('讲解还没有开通'), '有基础分块时继续走原来的安装检查');
  console.log('会员课本匹配、安装保护、逐页对比、保留手校、离线回退与回读通过');
} finally {
  await new Promise<void>(r => server.close(() => r()));
  await member.close();
  await rm(home, { recursive: true, force: true });
}
