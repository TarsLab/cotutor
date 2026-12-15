/** 第五单元用公开样包查课后题归属、复述换法、已有多音字讲稿和填词停点。无需家庭原件或声音。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookRingAt, bookSheets } from '../src/chalk/kit/book.ts';
import { checkCoverage, parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { guideEnd, prepProblems, walkZones, zonesKidPage, type PackedZone, type Zone } from '../src/schema/index.ts';

const pack = (name: string) => parseZonePack(readFileSync(new URL('../grades/grade-2/textbooks/统编语文二上-' + name + '.zones.json', import.meta.url), 'utf8')).content;
const content = pack('第五单元');
checkCoverage(content);
assert.deepEqual(content.pages.map(p => p.printed), Array.from({ length: 13 }, (_, i) => i + 54));
assert.ok(content.pages.every(p => !p.fallback));
const decode = ({ label: _label, say: _say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(decode) });
const pages = content.pages.map(p => ({ page: p.page, zones: p.zones.map(decode) }));
const all = new Map<string, Zone>();
for (const p of pages) {
  walkZones(p.zones, z => all.set(z.id, z));
  walkZones(zonesKidPage(p).zones, z => assert.equal(z.teacher, undefined));
}
const guided = [...all.values()].filter(z => z.explanation);
const oral = [...all.values()].filter(z => z.teacher?.cues && !z.explanation);
assert.deepEqual(guided.map(z => z.id), ['55-4', '59-4', '59-5', '62-4', '63-3.1', '64-1.2']);
assert.equal(oral.length, 42);
assert.equal(oral.filter(z => z.kind === 'para').length, 20);
assert.equal(oral.filter(z => z.teacher?.goal?.startsWith('自主读练')).length, 24);
assert.equal(all.get('55-6')!.rows?.length, 2, '请和同学交流仍属选做题');
assert.equal(all.has('55-7'), false);
const letters = content.pages.find(p => p.printed === 59)!.zones.find(z => z.id === '59-2')!;
assert.ok(Array.isArray(letters.say));
assert.equal(letters.say.filter(c => c === '、').length, 16, '认字栏换行处分开死和将');
const old = pack('语文园地一五六八-四题').pages.find(p => p.printed === 63)!;
const words = all.get('63-3.1')!.explanation!;
assert.deepEqual(words, old.zones.flatMap(z => z.children ?? []).find(z => z.id === '63-3.1')!.explanation);
assert.equal(new Set(words.methods.map(m => m.topic)).size, 10);
assert.equal(words.methods.length, 11);
for (const m of words.methods) {
  const paper = m.steps.at(-1)?.paper;
  assert.ok(paper && !m.steps.some(s => s.say.includes(paper)), m.id);
}
for (const z of guided) {
  assert.deepEqual(prepProblems(z.teacher!.prep!, z.explanation!), []);
  for (const { steps, id } of z.explanation!.methods) {
    const peek = z.id !== '63-3.1' || id === 'clues';
    assert.equal(steps.length, 5);
    assert.equal(guideEnd(steps, 0, 'part'), 5);
    assert.equal(guideEnd(steps, 0, 'hint'), peek ? 2 : 1);
    if (peek) assert.equal(guideEnd(steps, 0, 'peek'), 1);
    assert.ok(steps.slice(0, peek ? 2 : 1).every(s => !s.paper && !s.sounds && !s.write));
    assert.ok(steps.every(s => !s.write), '仿写和试读不给孩子代填');
  }
}
const blanks = all.get('64-1.2.1')!.regions!;
assert.equal(blanks.length, 4);
for (const { steps } of all.get('64-1.2')!.explanation!.methods) {
  assert.ok(steps.some(s => s.paper));
  assert.doesNotMatch(steps.map(s => s.paper ?? '').join(''), /天空|气球|池塘|荷花/);
}

function course(printed: number) {
  const n = content.pages.find(p => p.printed === printed)!.page;
  const [a, b] = content.lessons.find(l => l.pages[0] <= n && l.pages[1] >= n)!.pages;
  return { n, zones: pages.filter(p => p.page >= a && p.page <= b) };
}
function ask(printed: number, words: string, marks: string[] = []) {
  const { n, zones } = course(printed);
  return gardenOffer(words, zones, new Set([n]), undefined, new Set(marks));
}
for (const [page, text, zone] of [
  [54, '井沿在哪儿', '54-2'], [54, '口渴', '54-4'], [54, '大话', '54-5'],
  [55, '在争论什么', '55-5'], [55, '选做', '55-6'], [56, '第一次劝', '56-4'],
  [57, '好像又是春天', '57-2'], [58, '得过且过', '58-1'], [58, '生活中', '58-4'],
  [59, '寒号鸟的号', '59-2'], [59, '为什么冻死', '59-3'], [60, '花谢', '60-2'],
  [61, '自言自语', '61-1'], [61, '邻居', '61-2'], [62, '一个也没得到', '62-3'],
  [62, '选做', '62-5'], [63, '科学考察船', '63-2.1'], [63, '渔和鱼', '63-2.1.2'],
  [64, '自言自语', '64-1.1'], [64, '书写提示', '64-2.1'], [64, '写吗', '64-2.1.2'],
  [65, '十日空', '65-1.1'], [65, '值日', '65-2.1'], [65, '借书', '65-2.2'],
  [66, '两次这儿', '66-1.1'],
] as const) assert.equal(ask(page, text)?.zone, zone, text);

const targets = (p: number, s: string) => ask(p, s)?.options.map(o => o.target.method);
for (const [p, s, m] of [
  [55, '第一句', 'frog'], [55, '中间那句', 'wide'], [55, '第三句', 'invite'],
  [59, '冻得直打哆嗦', 'action'], [59, '冷得像冰窖', 'compare'],
  [62, '第二题左边', 'fear'], [62, '右框', 'treat'],
  [64, '天空和气球', 'sky'], [64, '下面那句', 'pond'],
] as const) assert.deepEqual(targets(p, s), [m], s);
assert.deepEqual(targets(59, '复述'), ['time', 'pair']);
assert.deepEqual(targets(63, '银行和飞行'), ['travel', 'clues']);
assert.deepEqual(targets(63, '银行和飞行先看一眼，别告诉我读音'), ['clues']);
assert.deepEqual(targets(63, '教师和教书我自己先读'), []);
assert.equal(targets(54, '第一句'), undefined);
assert.equal(targets(55, '第一句和第二句'), undefined);
assert.equal(targets(59, '我觉得像在玩'), undefined);
assert.equal(targets(59, '我觉得直接讲就行'), undefined);
assert.deepEqual(targets(59, '我觉得冷得像冰窖那组挺难的'), ['compare']);
assert.equal(targets(64, '天空和荷花'), undefined);
assert.equal(ask(64, '这儿我不会'), undefined, '不要把指示词当作后页课文的原句');
assert.equal(ask(66, '两个这儿指的地方一样吗')?.zone, '66-1.1');
assert.equal(ask(64, '这格', ['64-2.1.2'])?.zone, '64-2.1.2');

// 圈住待填的括号也能选组。跨两行时保留两种可能让孩子自己选。
function sheet(n: number) { return [{ n, printed: content.pages.find(p => p.page === n)!.printed, w: 1000, h: 1400, lines: [] }]; }
const garden = course(64), sheets = sheet(garden.n), layout = bookSheets(sheets, undefined, 40);
for (const [printed, x, y, zone] of [[63, 812, 322, '63-2.1'], [64, 144, 640, '64-2.1'], [64, 144, 765, '64-2.1']] as const) {
  const { n, zones } = course(printed), pages = sheet(n), paper = bookSheets(pages, undefined, 40);
  const t = paper[0].top + y * 1.4;
  const result = bookRingAt([[x, t], [x+63, t], [x+63, t+56], [x, t+56], [x, t]], pages, paper, zones)!.result;
  assert.ok(result.kind === 'figure' && result.cont.id === zone, '圈住考察船或左右长短色块时，应能找到相应题区');
}
const box = (y: number) => layout[0].top + y * 1.4;
const ring = (top: number, bottom: number) => bookRingAt([[233, box(top)], [345, box(top)], [345, box(bottom)],
  [233, box(bottom)], [233, box(top)]], sheets, layout, garden.zones)?.topics;
assert.deepEqual(ring(462, 490), [{ zone: '64-1.2', topic: '天空和气球' }]);
assert.deepEqual(ring(515, 542), [{ zone: '64-1.2', topic: '池塘和荷花' }]);
assert.deepEqual(ring(462, 542), []);

const { n, zones } = course(59), base = '语文.pdf#寒号鸟', sha = content.source.sha256;
const { revision } = kidBookLines(sha, sheet(n), zones);
const frame = bookGuideContext({
  base, revision, page: n, id: '59-4', method: 'pair', from: 0, origin: 0, clip: 'part', done: true,
  step: 4, audio: false, fraction: 1, closed: true,
}, base, sha, sheet(n), zones);
assert.ok(frame);
const fresh = gardenOffer('第三题左边那组，热得直冒汗，给点提示就停。', zones, new Set([n]), frame);
assert.deepEqual(fresh?.options.map(o => [o.target.id, o.target.method, o.shortOnly]), [['59-5', 'action', 'hint']]);
