/** 用自造 PDF 连续更新会员基础分块，校验工作台手校、冲突选择和回退都以当前孩子实际读到的页为准。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { BOOK_INDEX_VERSION, zoneFile, type MemberTextbook, type ZonePack } from '../src/schema/index.ts';
import { bookIndex, pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { bookZones, readZoneBook, writeZonePages } from '../src/memory/textbook-zones.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import {
  basicZoneStatus, compareBasicZonePack, installBasicZonePack, installZonePack,
  rollbackBasicZonePack, updateBasicZonePack, ZoneInstallConflict, ZoneMergeConflict,
} from '../src/memory/textbook-install.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-textbook-update-'));
process.env.HOME = process.env.USERPROFILE = home;
delete process.env.COTUTOR_WORKSPACE;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { root } = await initWorkspace({ slug: 'update', dir: join(home, 'ws'), vault: join(home, 'vault') });
  const ws = loadWorkspace(root), shelf = ws.paths.textbooks, cache = join(root, '.cotutor', 'textbooks');
  const name = '语文二年级上册-统编版', file = name + '.pdf', pdf = join(shelf, file);
  const words = ['MAPLE', 'BIRCH', 'WILLOW', 'OAK', 'PINE', 'CEDAR'];
  const original = makePdf(words.map(word => [word]));
  await mkdir(shelf, { recursive: true });
  await writeFile(pdf, original);
  const id = await pdfIdentity(pdf), index = (await bookIndex(shelf, cache, file))!;
  const dir = installedZonesDir(root, id.sha256);
  const pointer = () => readFile(join(dir, '.current'), 'utf8');

  // 印刷页与 PDF 页序故意不同，防止把家长选择的冲突页按错误坐标写回。
  function pack(revision: number, labels: string[]) {
    const content: ZonePack['content'] = {
      source: { sha256: id.sha256, bytes: id.bytes, pages: words.length }, extractor: BOOK_INDEX_VERSION, revision,
      layout: 'prose', toc: [], lessons: [{ title: '树', kind: 'lesson', unit: null, no: '1', from: 11, to: 16, pages: [1, 6] }],
      pages: index.pages.map(p => ({
        page: p.n, printed: p.n + 10, name: String(p.n + 10), kind: '正文', base: jsonDigest(p),
        zones: [{ id: p.n + '-1', kind: 'para', box: [p.n === 4 && revision >= 3 ? 20 : 0, 0, 1000, 1000],
          label: labels[p.n - 1], say: [[0, words[p.n - 1].length]] }],
      })),
    };
    const data = JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
    const book: MemberTextbook = { name, pages: words.length, source: id.sha256, extractor: BOOK_INDEX_VERSION,
      revision, bytes: Buffer.byteLength(data), sha256: createHash('sha256').update(data).digest('hex') };
    return { data, book, status: () => basicZoneStatus(ws, book, id.sha),
      compare: () => compareBasicZonePack(ws, data, book),
      update: (token: string, take: number[] = []) => updateBasicZonePack(ws, data, book, token, take) };
  }
  async function read() {
    const current = (await bookIndex(shelf, cache, file, 'installed'))!;
    const { vault, problems } = await bookZones(shelf, cache, current);
    assert.deepEqual(problems, []);
    const pages = current.pages.map(p => vault[p.n]);
    assert.deepEqual(pages.map(p => p.zones[0].say), words);
    return { current, pages, labels: pages.map(p => p.zones[0].label) };
  }
  async function handEdit(labels: Record<number, string>) {
    const { current, pages } = await read();
    const edited = pages.filter(p => p.page in labels);
    for (const p of edited) {
      p.zones[0].label = labels[p.page];
      if (p.page === 4) p.zones[0].box[0] = 10;
    }
    await writeZonePages(dir, current, edited, 'workbench');
  }
  const one = pack(1, ['甲', '原乙', '丙', '丁', '戊', '己']);
  const two = pack(2, ['甲', '乙', '丙', '丁', '戊', '己']);
  const three = pack(3, ['甲', '新版乙', '同改丙', '新版丁', '新版戊', '己']);
  const four = pack(4, ['新版甲', '新版乙', '同改丙', '新版丁', '新版戊', '新版己']);
  assert.equal((await one.status()).state, 'ready');
  await installBasicZonePack(ws, one.data, one.book);
  assert.equal((await one.status()).state, 'installed');
  assert.equal((await two.status()).state, 'update');
  const first = await pointer(), clean = await two.compare();
  assert.deepEqual([clean.from, clean.to], [1, 2]);
  assert.deepEqual(clean.changes.map(c => [c.page, c.printed, c.kind]), [[2, 12, 'remote']]);
  assert.equal(await pointer(), first, '只查看差异不切换分块');
  await assert.rejects(three.update(clean.token), ZoneInstallConflict, '不能用第二版确认令牌安装第三版');

  // 家庭直接改了 JSON，book.json 的来源仍为 pack。旧入口要识别，确认时也要重新检查。
  const firstPage = join(await activeZoneDir(dir), zoneFile('11'));
  const originalPage = await readFile(firstPage, 'utf8');
  await writeFile(firstPage, originalPage.replace('甲', '文件手校甲'));
  assert.equal((await readZoneBook(dir))!.pages['11'].by, 'pack');
  assert.equal((await two.status()).editedPages, 1);
  assert.deepEqual((await two.compare()).changes.map(c => [c.page, c.kind]), [[1, 'local'], [2, 'remote']]);
  await assert.rejects(installZonePack(ws, two.data), ZoneInstallConflict);
  await assert.rejects(two.update(clean.token), ZoneInstallConflict);
  assert.equal((await read()).labels[0], '文件手校甲');
  await writeFile(firstPage, originalPage);

  const digest = (await readZoneBook(dir))!.pack!.digest;
  const base = join(guideObjectsDir(root, id.sha256), digest + '.zones.json');
  await rename(base, join(home, '暂存底稿'));
  assert.equal((await two.status()).state, 'protected');
  await assert.rejects(two.compare(), ZoneInstallConflict);
  await assert.rejects(two.update(clean.token), ZoneInstallConflict);
  await assert.rejects(installZonePack(ws, two.data), ZoneInstallConflict);
  assert.equal(await pointer(), first);
  await rename(join(home, '暂存底稿'), base);

  // 无手改的旧导入入口也要保留可恢复的一代，不得拿低版本直接覆盖新版。
  await installZonePack(ws, two.data);
  const direct = await two.status();
  assert.equal(direct.rollback?.revision, 1);
  await assert.rejects(installZonePack(ws, one.data), ZoneInstallConflict);
  await rollbackBasicZonePack(ws, id.sha256, direct.rollback!.token);
  assert.equal(await pointer(), first);

  const second = await two.update(clean.token);
  assert.deepEqual([second.file, second.revision, second.pages, second.kept, second.rollback.revision], [file, 2, 6, [], 1]);
  assert.deepEqual((await read()).labels, ['甲', '乙', '丙', '丁', '戊', '己']);

  const before = await pointer(), stale = await three.compare();
  await handEdit({ 6: '己' });
  await assert.rejects(installZonePack(ws, four.data), ZoneInstallConflict, '工作台保存过的页即使内容相同也不能由旧入口覆盖');
  await handEdit({ 1: '手校甲', 3: '同改丙', 4: '手校丁', 5: '手校戊' });
  await assert.rejects(three.update(stale.token), ZoneInstallConflict);
  await assert.rejects(rollbackBasicZonePack(ws, id.sha256, second.rollback.token), ZoneInstallConflict);
  await assert.rejects(installZonePack(ws, three.data), ZoneInstallConflict);
  assert.equal(await pointer(), before);
  assert.deepEqual((await read()).labels, ['手校甲', '乙', '同改丙', '手校丁', '手校戊', '己']);
  const mixed = await three.compare();
  assert.deepEqual(mixed.changes.map(c => [c.page, c.kind]), [
    [1, 'local'], [2, 'remote'], [3, 'same'], [4, 'conflict'], [5, 'conflict'],
  ]);
  const fourth = mixed.changes.find(c => c.page === 4)!;
  assert.deepEqual([fourth.before, fourth.local, fourth.remote].map(v => v.boxes[0].box[0]), [0, 10, 20]);
  assert.deepEqual(fourth.readings, [{id:'4-1',before:'丁 · OAK',local:'手校丁 · OAK',remote:'新版丁 · OAK'}]);
  for (const take of [[1], [5, 5], [15]]) await assert.rejects(three.update(mixed.token, take), ZoneInstallConflict);
  assert.equal(await pointer(), before, '不能指定无冲突页、重复页或印刷页');
  const merged = await three.update(mixed.token, [5]);
  assert.deepEqual(merged.kept, [1, 4]);
  const kept = ['手校甲', '新版乙', '同改丙', '手校丁', '新版戊', '己'];
  assert.deepEqual((await read()).labels, kept);
  const meta = (await readZoneBook(dir))!;
  assert.deepEqual(words.map((_, i) => meta.pages[String(i + 11)].by), ['workbench', 'pack', 'pack', 'workbench', 'pack', 'pack']);

  // 第四版没有再动丁。以第三版官方包为基线，上一轮保留的丁仅为本机修改。
  const state = await four.status();
  assert.deepEqual([state.state, state.localRevision, state.editedPages], ['update', 3, 2]);
  const next = await four.compare();
  assert.deepEqual(next.changes.map(c => [c.page, c.kind]), [[1, 'conflict'], [4, 'local'], [6, 'remote']]);
  const prior = join(await activeZoneDir(dir), zoneFile('14'));
  const latest = await four.update(next.token);
  assert.deepEqual(latest.kept, [1, 4], '未勾选采用新版的冲突保留手校');
  assert.deepEqual((await read()).labels, [...kept.slice(0, 5), '新版己']);
  assert.equal(latest.rollback.revision, 3);
  assert.deepEqual((await four.status()).rollback, latest.rollback);
  await assert.rejects(rollbackBasicZonePack(ws, id.sha256, merged.rollback.token), ZoneInstallConflict);
  const active = await pointer();
  await rename(prior, join(home, '暂存前一版手校页'));
  await assert.rejects(rollbackBasicZonePack(ws, id.sha256, latest.rollback.token), ZoneInstallConflict);
  assert.equal(await pointer(), active, '前代缺页时不能切换');
  await rename(join(home, '暂存前一版手校页'), prior);
  // 没有会员服务，PDF 暂时离线。只凭本机已核对的两代即可回退。
  await rename(pdf, join(home, '暂存原件'));
  assert.equal((await rollbackBasicZonePack(ws, id.sha256, latest.rollback.token)).revision, 3);
  await rename(join(home, '暂存原件'), pdf);
  assert.deepEqual((await read()).labels, kept, '回退恢复上次合并结果，含家庭手校');
  assert.equal((await read()).pages[3].zones[0].box[0], 10);
  assert.equal((await four.status()).state, 'update');
  // 新包内的续读合法，但若沿用家庭第一页，就缺少新版第二页引用的起始块。
  const linked: ZonePack = JSON.parse(four.data);
  linked.content.pages[0].zones[0].id = '1-2';
  linked.content.pages[1].zones[0].cont = '1-2';
  linked.sha256 = jsonDigest(linked.content);
  const data = JSON.stringify(linked);
  const remote = { ...four.book, bytes:Buffer.byteLength(data), sha256:createHash('sha256').update(data).digest('hex') };
  const review = await compareBasicZonePack(ws,data,remote), still = await pointer();
  await assert.rejects(updateBasicZonePack(ws,data,remote,review.token,[]),ZoneMergeConflict);
  assert.equal(await pointer(),still);
  const resolved = await updateBasicZonePack(ws,data,remote,review.token,[1]);
  assert.deepEqual(resolved.kept,[4]);
  assert.equal((await read()).pages[1].zones[0].cont,'1-2');
  assert.deepEqual(await readFile(pdf), original);
  console.log('基础分块连续升级、逐页合并、冲突选择、回退及旧入口保护通过');
} finally {
  await rm(home, { recursive: true, force: true });
}
