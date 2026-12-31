/**
 * 语文跟学与自己做：讲稿格式查错、下发前剥答案、走手势的路线、存笔迹与批改、老师听到的说明。
 * 用这里造的几道小题。应用代码只认手势和做法，不许认某一页某一题，末尾一条专门守着。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { gardenNotes } from '../src/runtime/context/book-explanation.ts';
import { proseContext, proseNotes, prosePlace, saidEnough } from '../src/runtime/context/book-prose.ts';
import { ProseChangeSchema, proseChangeOk, gradeProse, proseReviews, readProse, saveProse, sealProse, wordImage } from '../src/runtime/journal/book-prose.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import type { Look } from '../src/scenes/look.ts';
import { BOOK_INDEX_VERSION, BookProseSchema, ProsePositionSchema, proseParts, proseProblems, proseSteps, kidProse, zonePageProblems, ZonePageSchema, zonesKidPage, type BookProse, type ProsePosition, type ZonePack, type ZonePage } from '../src/schema/index.ts';
import { joined, routeAt, routeBox, routeFollow, routeOf, routeRest, type Point } from '../src/ui/stage/book-prose-path.ts';
import { linkPage, marks, oral, oralPage, order, regions, words, write, writePage } from './_book-prose.ts';

const clone = <T>(v: T): T => structuredClone(v);
const link = linkPage.zones[0].prose!;
const bad = (f: BookProse, change: (f: BookProse) => void, expected: RegExp) => {
  const copy = clone(f);
  change(copy);
  assert.match(proseProblems(copy, regions).join('，'), expected);
};

// 讲稿格式
for (const f of [write, link, oral, order, marks, words]) {
  assert.deepEqual(BookProseSchema.parse(JSON.parse(JSON.stringify(f))), f);
  assert.deepEqual(proseProblems(f, regions), []);
}
assert.deepEqual(proseParts(write), ['a', 'b']);
assert.deepEqual(proseParts(link), ['l2']);
assert.deepEqual(proseParts(oral), []);
assert.deepEqual(proseParts(order), ['egg', 'worm', 'pupa']);
assert.deepEqual(proseParts(kidProse(order)), [], '孩子端没有答案，数不出先后');
bad(write, f => { f.boards[0].steps[0].of = '没有'; }, /找不到要划的字/);
bad(write, f => { delete f.boards[0].wide.hands!.read; }, /「read」缺少手走的路线/);
bad(write, f => { f.boards[0].wide.art.push({ k: 'use', part: '没有' }); }, /不存在的零件/);
bad(write, f => { f.parts = { a: [{ k: 'use', part: 'b' }], b: [{ k: 'use', part: 'a' }] }; f.boards[0].wide.art.push({ k: 'use', part: 'a' }); }, /绕回了自己/);
bad(write, f => { f.boards.push(clone(f.boards[0])); }, /步骤编号重复/);
bad(write, f => { f.pencil = 320; }, /写字题从书上的格子进/);
bad(link, f => { delete f.pencil; }, /连线题缺少铅笔/);
bad(write, f => { if (f.task.kind === 'write') f.task.blanks[0].region = '没有'; }, /没有这一格/);
// 题印到了下一页：那一格从那一页上找。手里只有一页时不查
{
  const f = clone(write);
  assert.ok(f.task.kind === 'write');
  Object.assign(f.task.blanks[1], { region: '下页格', page: 8 });
  assert.deepEqual(proseProblems(f, regions), []);
  assert.deepEqual(proseProblems(f, regions, n => n === 8 ? [{ id: '下页格' }] : []), []);
  assert.match(proseProblems(f, regions, () => []).join(), /没有这一格：下页格/);
}
bad(write, f => { if (f.task.kind === 'write') delete f.task.answers!.b; }, /缺少答案：b/);
bad(write, f => { if (f.task.kind === 'write') f.task.groups![0].of = ['a']; }, /恰好说到一次/);
bad(write, f => { delete f.task.wide.spots!.a; }, /缺少作答位置：a/);
bad(link, f => { if (f.task.kind === 'link') f.task.answers = [['l2', 'r2']]; }, /连了两次/);
bad(link, f => { if (f.task.kind === 'link') f.task.answers = []; }, /答案不全/);
bad(order, f => { delete f.pencil; }, /缺少铅笔/);
bad(order, f => { if (f.task.kind === 'order') f.task.answers = ['egg', 'worm', 'pupa']; }, /恰好排一次/);
bad(marks, f => { if (f.task.kind === 'write') f.task.answers!.a = ['园']; }, /标点的空答案不对/);
bad(write, f => { if (f.task.kind === 'write') f.task.answers!.a = ['，']; }, /写字的空答案不对/);
bad(words, f => { if (f.task.kind === 'write') f.task.answers!.a = ['弯']; }, /不写答案/);
bad(words, f => { if (f.task.kind === 'write') delete f.task.blanks[1].fit; }, /写出那半句/);
bad(words, f => { if (f.task.kind === 'write') { delete f.task.blanks[1].as; f.task.answers!.b = ['黄']; } }, /不能混在一张答卷/);
bad(words, f => { if (f.task.kind === 'write') f.task.groups![0].look = '哪一笔还要改？'; }, /通用的话/);
bad(oral, f => { if (f.task.kind === 'oral') delete f.task.hear; }, /算作做过/);
bad(oral, f => { f.pencil = 300; }, /口头题不放铅笔/);
for (const change of [
  (f: any) => { f.boards[0].steps[0].do = 'shake'; },
  (f: any) => { f.boards[0].wide.art.push({ k: 'path', d: 'M0 0"/><script>' }); },
  (f: any) => { f.boards[0].wide.art.push({ k: 'image', href: 'https://example.com/a.png' }); },
  (f: any) => { f.boards[0].steps[0].say = '一行\n两行'; },
  (f: any) => { f.boards[0].wide.art[0].color = 'url(#x)'; },
]) {
  const copy: any = clone(write);
  change(copy);
  assert.equal(BookProseSchema.safeParse(copy).success, false);
}

// 下发给孩子端的不带答案、讲评和备课，工作台看到的是全的
{
  assert.deepEqual(zonePageProblems(ZonePageSchema.parse(writePage)), []);
  const both = clone(writePage) as any;
  both.zones[0].explanation = { methods: [{ id: 'a', name: '讲', steps: [{ say: '看。' }] }] };
  assert.match(zonePageProblems(both).join(), /只能有一份/);
  for (const page of [writePage, linkPage]) {
    const kid = JSON.stringify(zonesKidPage(page));
    assert.ok(kid.includes('"prose"'));
    for (const word of ['answers', 'complete', 'groups', 'coach', 'hear', '勋章给你', '再想一想', '只给老师']) assert.ok(!kid.includes(word), word);
  }
  const said = JSON.stringify(kidProse(oral));
  assert.ok(!said.includes('hear') && !said.includes('coach') && said.includes('说给我听'));
  assert.ok(BookProseSchema.safeParse(kidProse(write)).success);
}

// 路线：手指偏一点也能往前走，走不到头不算完，绕回来时不会跳到另一段
{
  const straight = routeOf([[0, 0], [100, 0]]);
  assert.deepEqual(routeAt(straight, .5), [50, 0]);
  assert.ok(Math.abs(routeFollow(straight, 0, [40, 18]) - .4) < .02);
  assert.equal(routeFollow(straight, .9, [300, 0]), 1);
  assert.equal(routeFollow(straight, .1, [-50, 0]), 0);
  assert.deepEqual(routeRest(straight, .25), [[25, 0], [100, 0]]);
  assert.deepEqual(routeBox([[3, 9], [-1, 4]], 2), [-3, 2, 5, 11]);
  const back = routeOf([[0, 0], [100, 0], [100, 20], [0, 20]] as Point[]);
  assert.ok(routeFollow(back, 0, [5, 19]) < .1);
  let f = 0;
  for (const to of [[50, 0], [100, 2], [100, 18], [60, 20], [0, 20]] as Point[]) f = routeFollow(back, f, to);
  assert.ok(f > .98);
  assert.equal(routeFollow(routeOf([[5, 5]]), 0, [9, 9]), 1);
}

// 编进讲稿包：题区要对得上，讲稿查出错就编不成，编好的包要求 0.6.5
{
  const bare = (p: ZonePage) => ({ ...p, kind: '正文', printed: Number(p.name), base: '0'.repeat(64), zones: p.zones.map(({ prose: _, ...z }) => z) });
  const content = {
    source: { sha256: 'a'.repeat(64), bytes: 1000, pages: 20 }, extractor: BOOK_INDEX_VERSION, revision: 1, layout: 'prose', toc: [],
    lessons: [{ title: '语文园地', from: 7, to: 8, pages: [7, 8], unit: null, no: null, kind: 'garden' }], pages: [writePage, linkPage].map(bare),
  } as unknown as ZonePack['content'];
  const base = JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
  const source = (p: ZonePage, i: number, prose: BookProse) => ({ page: p.page, zone: p.zones[0].id, anchor: guideAnchor(content.pages[i], content.pages[i].zones[0]), prose });
  const compile = (...sources: object[]) => compileGuideUnit(base, sources.map((q, i) => ({ name: i + '.json', text: JSON.stringify(q) })));
  const w = source(writePage, 0, write), l = source(linkPage, 1, link);
  const pack = compile(w, l);
  assert.deepEqual(pack.content.pages.map(p => p.zones[0].prose), [write, link]);
  assert.equal(checkGuideRelease(pack), '0.6.5');
  assert.throws(() => checkGuideRelease(pack, '0.6.4'), /低估/);
  // 新的几种做法要 0.6.6
  const seal = clone(oral);
  if (seal.task.kind === 'oral') seal.task.seal = '查过';
  for (const f of [marks, words]) assert.equal(checkGuideRelease(compile({ ...w, prose: f }, l)), '0.6.6');
  for (const f of [order, seal]) assert.equal(checkGuideRelease(compile(w, { ...l, prose: f })), '0.6.6');
  const wrong = clone(write);
  delete wrong.boards[0].wide.hands;
  assert.throws(() => compile({ ...w, prose: wrong }), /缺少手走的路线/);
  assert.throws(() => compile({ ...w, anchor: '1'.repeat(64) }), /题区已改变/);
  assert.throws(() => compile({ ...w, coaching: {} }));
  // 底页在家庭里会让位给旧页，写了讲稿却没摘标记时，编包就要停下
  const kept = structuredClone(content);
  kept.pages[1].fallback = true;
  const flagged = JSON.stringify({ v: 4, sha256: jsonDigest(kept), content: kept });
  assert.throws(() => compileGuideUnit(flagged, [{ name: 'l.json', text: JSON.stringify(l) }]), /l\.json：这一页标着底页/);
}

const root = mkdtempSync(join(tmpdir(), 'cotutor-prose-'));
const source = 'a'.repeat(64), page = 7, zone = 'w';
const ink = (x: number): [number, number][][] => [[[200 + x, 200], [700, 700 - x]]];
const seen: { prompt: string; bytes: number }[] = [];
let reply = '';
const look: Look = async o => {
  seen.push({ prompt: o.prompt, bytes: o.image!.data.length });
  return reply ? { ok: true, text: reply, ms: 1 } : { ok: false, error: 'offline', ms: 1 };
};
const put = (cell: string, strokes: [number, number][][]) => saveProse(root, source, page, zone, write, { cell, strokes });
const grade = (say = '') => { reply = say; return gradeProse(root, source, page, zone, write, 'qwen-test', look); };
const counts = async (p: ZonePage, id: string, practiced: number, checked: number, pending: number) =>
  assert.deepEqual(await proseReviews(root, source, { ...p, page }), [{ zone: id, practiced, checked, pending }]);
try {
  // 位置只能是这一题里有的
  for (const change of [{ step: '没有' }, { cell: 'c', strokes: [] }, { links: [['l2', 'r1']] }] as const)
    assert.equal(proseChangeOk(write, ProseChangeSchema.parse(change)), false);
  for (const links of [[['l1', 'r1']], [['l2', 'r2']], [['r1', 'l2']], [['l2', 'r1'], ['l2', 'r1']]])
    assert.equal(proseChangeOk(link, ProseChangeSchema.parse({ links })), false, JSON.stringify(links));
  assert.equal(proseChangeOk(link, { links: [['l2', 'r1']] }), true);
  for (const step of ['', 'do', 'read']) assert.equal(proseChangeOk(write, { step }), true);
  assert.equal(ProseChangeSchema.safeParse({ step: 'read', cell: 'a' }).success, false);
  assert.equal(ProseChangeSchema.safeParse({ cell: 'a', strokes: [[[0, 5000]]] }).success, false);
  await assert.rejects(readProse(root, '../x', page));

  // 空着不看，写一格只看一格，写对的下次不重看
  assert.equal((await grade('园')).verdict, 'unavailable');
  assert.equal(seen.length, 0);
  await put('a', ink(0));
  await counts(writePage, zone, 1, 0, 0);
  const local = await gradeProse(root, source, page, zone, write, 'qwen-test');
  assert.equal(local.verdict, 'saved');
  assert.equal(local.progress.done, false);
  assert.deepEqual(local.progress.saved, ['a']);
  assert.equal(local.text, undefined);
  assert.doesNotMatch(JSON.stringify(local), /checked|pending|review|answers|coach/);
  await counts(writePage, zone, 1, 0, 1);
  assert.equal((await put('a', ink(1))).saved, undefined);
  await counts(writePage, zone, 1, 0, 0);
  assert.deepEqual((await put('a', ink(0))).saved, ['a']);
  const offline = await gradeProse(root, source, page, zone, write, 'qwen-test', async () => { throw new Error('断线'); });
  assert.equal(offline.verdict, 'saved');
  await counts(writePage, zone, 1, 0, 1);
  let r = await grade('园');
  assert.match(seen[0].prompt, /有 1 格/);
  assert.equal(r.verdict, 'correct');
  assert.deepEqual(r.progress.passed, ['a']);
  assert.equal(r.progress.done, false);
  assert.match(r.text!, /还有空着的/);
  await put('b', ink(5));
  assert.equal((await gradeProse(root, source, page, zone, write, 'qwen-test')).verdict, 'saved');
  await counts(writePage, zone, 2, 1, 1);
  r = await grade('园');
  assert.match(seen[1].prompt, /有 1 格/);
  assert.equal(r.verdict, 'retry');
  await counts(writePage, zone, 2, 2, 0);
  assert.equal(r.text, '再想一想，要说的是不是圆圆的样子。');
  assert.ok(!r.text!.includes('圆桌'));
  r = await grade('?');
  assert.equal(r.verdict, 'unclear');
  r = await grade('圆\n圆');
  assert.equal(r.verdict, 'unclear', '行数对不上时不猜是哪一格');
  r = await grade('');
  assert.equal(r.verdict, 'saved');
  assert.deepEqual(r.progress.passed, ['a'], '网络断了不丢已经做好的');
  r = await grade('圆');
  assert.equal(r.verdict, 'correct');
  assert.equal(r.progress.done, true);
  assert.equal(r.text, '两个空都填好了，勋章给你。');
  const times = seen.length;
  assert.equal((await grade('错')).progress.done, true);
  assert.equal(seen.length, times, '全做好以后再交不再认图');

  // 改了笔或换了答案，原来的凭据就不算
  assert.deepEqual((await put('a', ink(9))).passed, ['b']);
  await counts(writePage, zone, 2, 1, 0);
  assert.equal((await put('a', ink(0))).done, true);
  const changed = clone(write);
  if (changed.task.kind === 'write') changed.task.answers!.b = ['元'];
  assert.deepEqual((await saveProse(root, source, page, zone, changed, { step: 'read' })).passed, ['a']);
  assert.equal((await saveProse(root, source, page, zone, write, { step: 'do' })).step, 'do');
  assert.equal((await saveProse(root, source, page, zone, write, { step: '' })).step, undefined);
  assert.deepEqual((await put('a', [])).cells.a, undefined);

  // 认图时孩子又改了笔，刚认出来的不算数
  await put('a', ink(1));
  const late = await gradeProse(root, source, page, zone, write, 'qwen-test', async () => { await put('a', ink(44)); return { ok: true, text: '园', ms: 1 }; });
  assert.deepEqual(late.progress.passed, ['b']);
  await counts(writePage, zone, 2, 1, 0);

  // 同张纸分批认汉字和标点。后一次没连上时，前一批仍保留核对结果。
  const mixed = clone(write);
  assert.ok(mixed.task.kind === 'write');
  mixed.task.blanks[1].as = 'mark';
  mixed.task.answers!.b = ['。'];
  await saveProse(root, source, page, 'mixed', mixed, { cell: 'a', strokes: ink(3) });
  await saveProse(root, source, page, 'mixed', mixed, { cell: 'b', strokes: ink(4) });
  let calls = 0;
  const half = await gradeProse(root, source, page, 'mixed', mixed, 'first', async () =>
    ++calls === 1 ? { ok: true, text: '园', ms: 1 } : { ok: false, error: 'offline', ms: 2 });
  assert.equal(calls, 2);
  assert.equal(half.verdict, 'saved');
  assert.deepEqual(half.progress.passed, ['a']);
  assert.equal(half.progress.done, false);
  await counts({ ...writePage, zones: [{ ...writePage.zones[0], id: 'mixed', prose: mixed }] }, 'mixed', 2, 1, 1);

  // 连线在本机核对，不调模型
  const line = (links: [string, string][]) => saveProse(root, source, page, 'l', link, { links });
  await line([]);
  assert.equal((await gradeProse(root, source, page, 'l', link, 'qwen-test', look)).verdict, 'unavailable');
  await line([['l2', 'r1']]);
  const linked = await gradeProse(root, source, page, 'l', link, 'qwen-test', look);
  assert.equal(linked.progress.done, true);
  await counts(linkPage, 'l', 1, 1, 0);
  assert.equal(seen.length, times);
  // 排序的线不分方向，连成一串，不绕圈。漏了哪一段就请孩子看哪一段
  const chain = (links: [string, string][]) => { assert.ok(proseChangeOk(order, { links }), JSON.stringify(links)); return saveProse(root, source, page, 'c', order, { links }); };
  const sorted = () => gradeProse(root, source, page, 'c', order, 'qwen-test', look);
  for (const links of [[['egg', 'egg']], [['egg', '没有']], [['egg', 'worm'], ['worm', 'pupa'], ['pupa', 'egg']], [['egg', 'worm'], ['egg', 'pupa'], ['egg', 'moth']]] as [string, string][][])
    assert.equal(proseChangeOk(order, { links }), false, JSON.stringify(links));
  await chain([['worm', 'egg'], ['worm', 'pupa']]);
  let line2 = await sorted();
  assert.deepEqual([line2.verdict, line2.progress.passed], ['correct', ['egg', 'worm']]);
  assert.match(line2.text!, /前面几样排好了。还有没连的/);
  await chain([['worm', 'egg'], ['worm', 'moth'], ['moth', 'pupa']]);
  line2 = await sorted();
  assert.deepEqual([line2.verdict, line2.text], ['retry', '最后也排好了。看看哪一样最小。']);
  await counts({ ...linkPage, zones: [{ ...linkPage.zones[0], id: 'c', prose: order }] }, 'c', 3, 3, 0);
  await chain([['worm', 'egg'], ['pupa', 'worm'], ['moth', 'pupa']]);
  assert.equal((await sorted()).progress.done, true);
  assert.equal(seen.length, times);
  // 再拖一次就擦掉，连第三条时挤掉先画的，绕成圈时也挤掉先画的
  assert.deepEqual(joined([['a', 'b']], ['b', 'a'], true), []);
  assert.deepEqual(joined([['a', 'b'], ['b', 'c']], ['b', 'd'], true), [['b', 'c'], ['b', 'd']]);
  assert.deepEqual(joined([['a', 'b'], ['b', 'c'], ['x', 'y']], ['c', 'a'], true), [['b', 'c'], ['x', 'y'], ['c', 'a']]);
  assert.deepEqual(joined([['a', 'b'], ['c', 'd']], ['a', 'd'], false), [['a', 'd']]);

  // 标点认成半角也算，逗号认成顿号当没看清。填词没有定好的答案，只看有没有错字
  const fill = async (f: BookProse, zone: string, say: string) => {
    for (const cell of ['a', 'b']) await saveProse(root, source, page, zone, f, { cell, strokes: ink(say.length % 40) });
    reply = say;
    return gradeProse(root, source, page, zone, f, 'qwen-test', look);
  };
  const read = async (f: BookProse, zone: string, say: string) => { const r = await fill(f, zone, say); return [r.verdict, r.progress.passed, r.text]; };
  assert.deepEqual(await read(marks, 'm1', ',\n?'), ['correct', ['a', 'b'], '两个空都填好了，勋章给你。']);
  assert.match(seen.at(-1)!.prompt, /标点符号/);
  assert.deepEqual(await read(marks, 'm2', '、\n？'), ['unclear', ['b'], '有一个标点要写大一点，再给我看看。']);
  assert.equal((await fill(marks, 'm3', '。\n？')).verdict, 'retry');
  assert.deepEqual(await read(words, 'f1', '弯弯的 对\n金黄的 错'), ['retry', ['a'], '再想一想，要说的是不是圆圆的样子。']);
  assert.match(seen.at(-1)!.prompt, /依次是：（）小路；落满（）树叶/);
  assert.equal((await fill(words, 'f2', '弯弯的 对\n金黄 对')).progress.done, true);
  assert.equal((await fill(words, 'f3', '弯弯的\n金黄 对')).verdict, 'unclear');
  // 两题各存各的，另一本书的同名题也不串
  assert.equal((await readProse(root, source, page)).w.links.length, 0);
  assert.deepEqual(await readProse(root, 'b'.repeat(64), page), {});

  // 旧记录里的自报字段读时丢弃，不算练过，保留同页笔迹和跟学进度。
  assert.equal((await gradeProse(root, source, page, 'o', oral, 'qwen-test', look)).verdict, 'unavailable');
  await saveProse(root, source, page, 'o', oral, { step: 'do' });
  const path = join(root, 'book-prose', source, page + '.json');
  const zones = await readProse(root, source, page);
  const legacy = JSON.stringify({ v: 1, zones: { ...zones, o: { ...zones.o, told: true } } });
  writeFileSync(path, legacy);
  assert.deepEqual(await readProse(root, source, page), zones);
  assert.deepEqual(await proseReviews(root, source, { ...oralPage, page }), []);
  assert.equal(readFileSync(path, 'utf8'), legacy, '只读不迁移');

  // 老师听到口头题的回答才盖印，日期只记第一次。
  await sealProse(root, source, page, 'o', oral, new Date('2026-12-24T08:00:00Z'));
  await sealProse(root, source, page, 'o', oral, new Date('2026-12-25T08:00:00Z'));
  await sealProse(root, source, page, zone, write, new Date());
  const saved = await readProse(root, source, page);
  assert.doesNotMatch(readFileSync(path, 'utf8'), /"told"/);
  assert.equal(saved.o.sealed, '2026-12-24T08:00:00.000Z');
  await counts(oralPage, 'o', 1, 1, 0);
  assert.equal(saved.w.sealed, undefined);

  // 同时写几格，一格都不丢
  await Promise.all(Array.from({ length: 12 }, (_, i) => put(i % 2 ? 'a' : 'b', ink(i))));
  assert.deepEqual((await readProse(root, source, page)).w.cells, { a: ink(11), b: ink(10) });
  assert.ok((await wordImage([ink(0), ink(3)])).length > 500);
} finally { rmSync(root, { recursive: true, force: true }); }

// 孩子按住老师说话：停在哪、说过什么、纸上有什么
{
  const at = (zone: string, phase: 'guide' | 'do', step?: string, closed?: true): ProsePosition =>
    ProsePositionSchema.parse({ zone, phase, ...(step ? { step } : {}), ...(closed ? { closed } : {}) });
  const blank = { cells: {}, links: [], passed: [], done: false };
  const pages = [writePage, linkPage] as ZonePage[];
  const w = prosePlace('7.w', at('w', 'guide', 'read'), pages)!;
  assert.equal(w.page, 7);
  assert.equal(prosePlace('8.w', at('w', 'guide'), pages), undefined);
  assert.equal(prosePlace('7.w', at('l', 'guide'), pages), undefined);
  // 没点开跟学，圈了这道题，或说出一处特征：照同一份稿帮，说出词时只带那张板书
  const cued = pages.map((p, i) => i ? p : { ...p, zones: p.zones.map(z => ({ ...z, teacher: { cues: ['一块地方'] } })) });
  const offer = (text: string, ...circled: string[]) => gardenNotes(text, cued, new Set([7, 8, 9]), new Set(circled));
  assert.equal(offer('你好'), undefined);
  const help = offer('一块地方用哪个字？')!;
  assert.equal(help.zone, 'w');
  assert.match(help.notes.join(), /点题首的标记.*公园是一块地方。上面是口。.*只给老师的提醒.*花园的园填园/);
  assert.match(offer('这个怎么连？', 'l')!.notes.join(), /点栏目名后面的标记.*争连抄/);
  assert.match(offer('我自己先连，可以吗？', 'l')!.notes.join(), /我等你/);
  const two = { ...write, boards: [write.boards[0], { ...link.boards[0], steps: [{ ...link.boards[0].steps[0], say: '另一张板书。' }] }] } as BookProse;
  assert.doesNotMatch(proseNotes(two, '公园是哪个字').join(), /另一张板书/);
  assert.match(proseNotes(two, '不会').join(), /另一张板书/);
  const first = proseContext(w, at('w', 'guide', 'read'), blank)!;
  assert.match(first.where, /第1步，共2步/);
  assert.match(first.teacher.join(), /这一步讲的是：公园是一块地方。.*只给老师的提醒.*不说出答案/s);
  assert.ok(!/圆桌|填圆/.test(first.where + first.teacher.join()), '跟学时不带答案');
  assert.equal(proseContext(w, at('w', 'guide', '没有'), blank), undefined);
  assert.match(proseContext(w, at('w', 'guide', 'read', true), blank)!.where, /收起前/);
  const doing = proseContext(w, at('w', 'do'), { ...blank, cells: { a: ink(0), b: ink(0) }, passed: ['a'] })!;
  assert.match(doing.where, /花园的园已经做好，圆桌的圆写了，还没交或还要再看/);
  assert.match(doing.teacher.join(), /答案只供核对，不说出来/);
  const l = proseContext(prosePlace('8.l', at('l', 'do'), pages)!, at('l', 'do'), { ...blank, links: [['l2', 'r1']] })!;
  assert.match(l.where, /争连了抄/);
  const c = proseContext({ page: 9, zone: 'c', prose: order }, at('c', 'do'), { ...blank, links: [['worm', 'egg']] })!;
  assert.match(c.where, /卵和虫连着，虫和卵连着，蛹没连/);
  assert.match(c.teacher.join(), /先后是卵、虫、蛹、蛾/);
  assert.match(proseContext({ page: 7, zone: 'f', prose: words }, at('f', 'do'), blank)!.teacher.join(), /答案不止一种/);
  const o = { page: 9, zone: 'o', prose: oral };
  assert.match(proseContext(o, at('o', 'do'), blank)!.teacher.join(), /不打分/);
  assert.ok(saidEnough(oral.task, '喜鹊在做窝，寒号鸟在睡觉'));
  for (const text of ['喜鹊', '你好', '喜鹊和寒号鸟怎么讲？', '我不会讲喜鹊和寒号鸟']) assert.ok(!saidEnough(oral.task, text), text);
  // 书上的句子自己带问号和「什么」，读出来不算在问。答案里有「不会」的也一样
  const aloud = { ...oral.task, words: [{ id: 'a', say: '虫子怕什么！' }, { id: 'b', say: '还用治？' }], hear: { words: ['虫子', '还用治', '不会飞'], least: 2 } } as BookProse['task'];
  for (const text of ['虫子怕什么？还用治？', '虫子不会飞。']) assert.ok(saidEnough(aloud, text), text);
  for (const text of ['虫子怕什么！还用治，怎么读？', '虫子怕什么，还用治我不会读']) assert.ok(!saidEnough(aloud, text), text);
  assert.ok(!saidEnough(write.task, '喜鹊寒号鸟'));
  assert.equal(proseSteps(oral).length, 1);
}

// 应用代码里没有写死的页和题。讲词、图、答案都在讲稿里，加一道题不用改应用。
{
  const dir = (p: string) => new URL('../src/' + p, import.meta.url);
  const files = [
    ...readdirSync(dir('ui/stage/')).filter(f => f.startsWith('book-prose')).map(f => 'ui/stage/' + f),
    'schema/book-prose.ts', 'runtime/journal/book-prose.ts', 'runtime/context/book-prose.ts', 'app/http/book-prose.ts',
  ];
  assert.ok(files.includes('ui/stage/book-prose.tsx') && files.includes('ui/stage/book-prose-sheet.tsx'));
  for (const file of files) {
    const code = readFileSync(dir(file), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /['"`]\d{1,3}-\d+(?:\.\d+)*['"`]|data-zone=['"]/, file + ' 认了某一题');
    assert.doesNotMatch(code, /寒号鸟|喜鹊|园|锋|蜂|披红袍/, file + ' 写进了某一题的内容');
  }
}

// 孩子照着写、照着看的字按笔画轮廓画。Safari 里指定系统楷体会变成宋体，标点和没有数据的字才走 hanzi.tsx 里的那一处字体。
{
  const stage = new URL('../src/ui/stage/', import.meta.url);
  for (const file of readdirSync(stage).filter(f => /^(?:book-prose|cell-desk|tian).*\.(?:tsx|css)$/.test(f)))
    assert.doesNotMatch(readFileSync(new URL(file, stage), 'utf8'), /Kaiti|KaiTi/, file + ' 又用了系统楷体');
}
console.log('语文跟学的格式、剥答案、路线、批改、盖印和老师说明通过');
