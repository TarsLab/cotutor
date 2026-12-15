/** 第四单元回归。核对诗句与词组、读音示范和试读的分界，以及收起读音题后另问仿写。仅用样包，不依赖家庭 PDF。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookRingAt, bookSheets } from '../src/chalk/kit/book.ts';
import { checkCoverage, parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { guideEnd, prepProblems, walkZones, zonesKidPage, type PackedZone, type Zone } from '../src/schema/index.ts';

const { content } = parseZonePack(readFileSync(new URL('../grades/grade-2/textbooks/统编语文二上-第四单元.zones.json', import.meta.url), 'utf8'));
checkCoverage(content);
assert.deepEqual(content.pages.map(p => p.printed), Array.from({ length: 15 }, (_, i) => i + 39));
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
assert.deepEqual(guided.map(z => z.id), ['41-4', '44-3', '49-4', '49-6', '51-1.1']);
assert.equal(oral.length, 45);
assert.equal(oral.filter(z => z.kind === 'para').length, 17);
assert.equal(oral.filter(z => z.kind === 'bubble').length, 4);
assert.equal(oral.filter(z => z.role === 'characters' || z.role === 'models').length, 10);
for (const z of guided) assert.deepEqual(prepProblems(z.teacher!.prep!, z.explanation!), []);
const methods = guided.flatMap(z => z.explanation!.methods);
assert.equal(methods.length, 13);
for (const { steps } of methods) {
  assert.equal(steps.length, 5);
  assert.equal(guideEnd(steps, 0, 'peek'), 1);
  assert.equal(guideEnd(steps, 0, 'hint'), 2);
  assert.equal(guideEnd(steps, 0, 'part'), 5);
  assert.ok(steps.slice(0, 2).every(s => !s.paper && !s.sounds));
  assert.ok(steps.every(s => !s.write));
}
const words = all.get('49-4')!.explanation!.methods;
assert.deepEqual(words.map(m => m.steps[3].sounds?.[0]), [
  ['种葡萄', 'zhòng pú tao'], ['好客', 'hào kè'], ['葡萄干', 'pú tao gān'], ['水分', 'shuǐ fèn'],
]);
for (const [i, [letter, paper]] of [['种', '种菜'], ['好', '好动'], ['干', '饼干'], ['分', '糖分']].entries()) {
  const { steps } = words[i];
  assert.ok(!steps.slice(0, 2).some(s => s.say.includes(letter)));
  assert.equal(steps.at(-1)?.paper, paper);
  assert.ok(!steps.some(s => s.say.includes(paper)));
}
assert.ok(all.get('44-3')!.box[3] >= 734, '三张照片也属于看图写话题');
// 园地三句的行间还印有拼音和着重号。选组应覆盖整行，讲解时只圈题标或句内线索。
const meanings = all.get('51-1.1')!.explanation!;
let previousBottom = 0;
for (const { topic, steps } of meanings.methods) {
  const [[left, top, right, bottom]] = meanings.targets![topic!];
  assert.ok(top > previousBottom && left < 170 && right > 690);
  assert.ok(steps.every(s => s.outline !== topic));
  previousBottom = bottom;
}
assert.match(all.get('45-3')!.teacher!.note!, /北边.*太阳.*日潭.*南边.*月亮.*月潭/);
assert.match(all.get('52-2.1')!.teacher!.note!, /平平.*田野.*昂萨尔.*草原.*赶羊/);

function course(printed: number) {
  const n = content.pages.find(p => p.printed === printed)!.page;
  const [a, b] = content.lessons.find(l => !l.parent && l.pages[0] <= n && l.pages[1] >= n)!.pages;
  return { n, zones: pages.filter(p => p.page >= a && p.page <= b) };
}
function ask(printed: number, words: string, marks: string[] = []) {
  const { n, zones } = course(printed);
  return gardenOffer(words, zones, new Set([n]), undefined, new Set(marks));
}
for (const [printed, text, id] of [
  [39, '白日依山尽', '39-2.2'], [40, '三千尺有多高', '40-1.2'], [41, '山穷水尽', '41-5'],
  [42, '陡峭', '42-7'], [43, '天都峰', '43-2'], [44, '选一张图', '44-3'],
  [45, '北边', '45-3'], [46, '朦胧', '46-3'], [46, '背诵', '46-6'],
  [47, '五光十色', '47-6'], [48, '晾房', '48-1'], [49, '拓展活动', '49-2'],
  [50, '火车票', '50-2.1'], [50, '变更的更怎么读', '50-2.1.3'], [50, '写号', '50-2.1.4'],
  [51, '柳条', '51-1.2'], [52, '玩具', '52-1.1'], [53, '平平', '52-2.1'],
] as const) assert.equal(ask(printed, text)?.zone, id, text);
assert.equal(ask(46, '这儿', ['46-1'])?.zone, '45-5');
assert.equal(ask(53, '圈到这一段', ['53-1.1.1'])?.zone, '52-2.1');
assert.equal(ask(40, '上面那句'), undefined);
assert.equal(ask(47, '第四个词'), undefined);
assert.equal(ask(49, '第一题'), undefined);
assert.equal(ask(49, '好客和水分'), undefined);
assert.equal(ask(49, '水分，我想自己读')?.options.length, 0);
assert.equal(ask(49, '葡萄干，别告诉我读音')?.options.length, 0);
assert.equal(ask(49, '葡萄干，先看一眼，别告诉我读音')?.options[0].shortOnly, 'peek');
assert.equal(ask(51, '隐蔽，给点提示就停，别告诉我词义')?.options[0].shortOnly, 'hint');
for (const [printed, text, method] of [
  [41, '上面那句', 'sun'], [41, '第二题第二行', 'fall'],
  [49, '种子那个种', 'plant'], [49, '好字怎么读', 'welcome'], [49, '第三个词', 'dry'], [49, '最后一个词', 'water'],
  [51, '第一句', 'linger'], [51, '很难发现', 'hide'], [51, '去还是不去', 'worry'],
] as const) assert.deepEqual(ask(printed, text)?.options.map(o => o.target.method), [method], text);

// 点中词下的着重号也能选组，横跨两个词不代选。
const { n, zones } = course(49);
const sheets = [{ n, printed: 49, w: 1000, h: 1400, lines: [] }];
const layout = bookSheets(sheets, undefined, 40);
const y = (k: number) => layout[0].top + k * 1.4;
const circle = (x: number) => bookRingAt([[158, y(377)], [x, y(377)], [x, y(409)], [158, y(409)], [158, y(377)]], sheets, layout, zones);
assert.deepEqual(circle(260)?.topics, [{ zone: '49-4', topic: '种葡萄' }]);
assert.deepEqual(circle(358)?.topics, [], '跨过两个词，不选其中一个');

const base = '语文.pdf#葡萄沟', sha = content.source.sha256;
const { revision } = kidBookLines(sha, sheets, zones);
const fromWater = (closed: boolean) => bookGuideContext({
  base, revision, page: n, id: '49-4', method: 'water', from: 0, origin: 0, clip: 'part', done: true,
  step: 4, audio: false, fraction: 1, ...(closed ? { closed: true } : {}),
}, base, sha, sheets, zones);
const next = '第三题操场上，给点提示就停';
const open = fromWater(false), closed = fromWater(true);
assert.ok(open && closed);
assert.equal(gardenOffer(next, zones, new Set([n]), open), undefined);
const fresh = gardenOffer(next, zones, new Set([n]), closed);
assert.deepEqual(fresh?.options.map(o => [o.target.id, o.target.method, o.shortOnly]), [
  ['49-6', 'sum', 'hint'], ['49-6', 'detail', 'hint'],
]);
assert.deepEqual(fresh?.choices, []);
assert.equal(gardenOffer('我想再听', zones, new Set([n]), closed)?.options[0].target.method, 'water');
assert.equal(gardenOffer('我想听好客', zones, new Set([n]), closed), undefined);
