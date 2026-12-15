/** 统编语文二上识字单元的原题、选组、手指圈选和试读边界。只取回归样包的几何与讲稿，文字引用由题号代替。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookRingAt, bookSheets } from '../src/chalk/kit/book.ts';
import { checkCoverage, parseZonePack } from '../src/memory/textbook-pack.ts';
import { gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { prepProblems, walkZones, zonesKidPage, zonesReviewPage, type PackedZone, type Zone, type BookPage } from '../src/schema/index.ts';

const { content } = parseZonePack(readFileSync(new URL('../grades/grade-2/textbooks/统编语文二上-第二单元.zones.json', import.meta.url), 'utf8'));
checkCoverage(content);
assert.deepEqual(content.pages.map(p => p.printed), Array.from({ length: 12 }, (_, i) => i + 16));
assert.ok(content.pages.every(p => !p.fallback));
const decode = ({ label: _label, say: _say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(decode) });
const zones = content.pages.map(p => ({ page: p.page, zones: p.zones.map(decode) }));
const all = new Map<string, Zone>();
for (const p of zones) {
  walkZones(p.zones, z => all.set(z.id, z));
  walkZones(zonesKidPage(p).zones, z => assert.equal(z.teacher, undefined));
  walkZones(zonesReviewPage(p).zones, z => {
    const prep = all.get(z.id)?.teacher?.prep;
    if (prep) assert.deepEqual(z.teacher?.prep, prep);
  });
}
const questions = [...all.values()].filter(z => z.explanation);
assert.deepEqual(questions.map(z => z.id), ['17-5', '19-4', '22-4', '25-2.2', '26-1.1']);
const oral = [...all.values()].filter(z => !z.explanation && z.teacher?.cues);
assert.equal(oral.length, 40);
assert.equal(oral.filter(z => z.kind === 'para').length, 19);
assert.equal(oral.filter(z => z.role === 'models' || z.role === 'characters').length, 10);
for (const z of questions) {
  const script = z.explanation!;
  assert.deepEqual(prepProblems(z.teacher!.prep!, script), []);
  assert.deepEqual(z.teacher!.prep!.map(p => p.method).sort(), script.methods.map(m => m.id).sort());
}
const methods = questions.flatMap(z => z.explanation!.methods);
assert.equal(methods.length, 8);
assert.equal(methods.flatMap(m => m.steps).length, 43);
for (const { steps } of methods) {
  assert.equal(steps[0].peekSteps, 1);
  assert.equal(steps[0].hintSteps, 2);
  assert.equal(steps[0].partSteps, steps.length);
  assert.ok(steps.slice(0, 2).every(s => !s.paper && !s.write && !s.sounds));
}
const script = (id: string) => methods.find(m => m.id === id)!.steps;
const speech = (id: string) => script(id).map(s => s.say).join('');
assert.doesNotMatch(speech('rows'), /树叶|杨树/);
assert.match(script('rows').at(-1)!.paper!, /树叶.*杨树/);
assert.doesNotMatch(speech('short'), /麻雀|雀|隹/);
assert.doesNotMatch(speech('bird'), /天鹅|鹅/);
assert.doesNotMatch(speech('columns'), /恨|假|漠|富|饥|第[一二三四五六七八九十\d]+页/);
assert.ok(script('columns').every(s => !s.write));
assert.match(speech('strokes'), /第一次.*第二次/);
const course = (first: number) => {
  const [a, b] = content.lessons.find(l => l.from === first)!.pages;
  return zones.filter(p => p.page >= a && p.page <= b);
};
const ask = (first: number, words: string, marks: string[] = []) => {
  const pages = course(first);
  return gardenOffer(words, pages, new Set(pages.map(p => p.page)), undefined, new Set(marks));
};
for (const [first, words, zone] of [
  [16, '第一题', '17-4'], [18, '树人是什么意思', '19-5'], [20, '拍10', '21-6'], [20, '嬉怎么读', '21-3'],
  [23, '稻上场', '23-4'], [23, '第二题插秧', '24-6'], [25, '部首目录', '25-2.2'],
  [25, '诚字怎么写', '26-1.1.4'], [25, '写诚字', '26-1.1.4'], [25, '除去部首有几画这一栏', '26-1.1'],
  [25, '查部首目录', '25-2.2'], [25, '手边的字典', '25-2.3'], [25, '数九歌', '26-2.1'], [25, '正月', '27-1.1'],
] as const) assert.equal(ask(first, words)?.zone, zone, words);
assert.equal(ask(25, '这里怎么写', ['26-1.1.4'])?.zone, '26-1.1.4');
assert.equal(ask(25, '这里怎么读', ['26-1.1.3'])?.zone, '26-1.1.3');
assert.equal(ask(25, '这格怎么填', ['26-1.1.5'])?.zone, '26-1.1');
for (const words of ['我想自己查字典', '我想自己查恨字', '先等我自己填表']) {
  assert.equal(ask(25, words)?.options.length, 0);
}
assert.equal(ask(20, '我想自己认黄鹂')?.options.length, 0);
assert.equal(ask(25, '我想自己查字典，但还是不会，能不能给点提示？')?.options.length, 2);
for (const words of ['绿色那排', '第一组', '大雁和麻雀', '上排']) {
  assert.deepEqual(ask(20, words)?.options.map(o => o.target.method), ['short']);
}
for (const words of ['蓝色那排', '第2组', '第二题，锦鸡', '下面这排']) {
  assert.deepEqual(ask(20, words)?.options.map(o => o.slot), [2]);
}
assert.equal(ask(20, '第二题的加点字'), undefined);
assert.equal(ask(20, '绿色和蓝色两排'), undefined);
const compare = all.get('22-4')!;
const duplicate = compare.teacher!.prep!.map(p => ({ ...p, topicCues: ['同一组'] }));
assert.match(prepProblems(duplicate, compare.explanation).join(''), /不同组/);
assert.match(prepProblems([{ ...duplicate[0], method: 'rows' }], all.get('19-4')!.explanation).join(''), /缺少对应的组/);

// 圈在一只鸟身上时没有字可认，位置仍能指向所在的一组。横跨两组不猜。
const at = course(20);
const pages: BookPage[] = at.map(p => ({ n: p.page, printed: p.page - 5, w: 1000, h: 1400, lines: [] }));
const sheets = bookSheets(pages, undefined, 40);
const y = (n: number) => sheets.at(-1)!.top + n * 1.4;
function circle(top: number, bottom: number, words = '这一组呢') {
  const ring = bookRingAt([[190, y(top)], [288, y(top)], [288, y(bottom)], [190, y(bottom)], [190, y(top)]], pages, sheets, at)!;
  assert.ok('cont' in ring.result);
  return gardenOffer(words, at, new Set([at.at(-1)!.page]), undefined, new Set([ring.result.cont.id]), ring.topics);
}
assert.equal(circle(634, 708)?.options[0].target.method, 'short');
assert.equal(circle(800, 864)?.options[0].target.method, 'bird');
assert.equal(circle(630, 858), undefined);
assert.equal(circle(634, 708, '我问下排'), undefined);
