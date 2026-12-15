/** 统编语文二上第三单元。用回归样包核对按句点播、跨页续读和留给孩子的空。用题号替代原件文字。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCoverage, parseZonePack } from '../src/memory/textbook-pack.ts';
import { gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { guideEnd, prepProblems, walkZones, zonesKidPage, type PackedZone, type Zone } from '../src/schema/index.ts';

const { content } = parseZonePack(readFileSync(new URL('../grades/grade-2/textbooks/统编语文二上-第三单元.zones.json', import.meta.url), 'utf8'));
checkCoverage(content);
assert.deepEqual(content.pages.map(p => p.printed), Array.from({ length: 11 }, (_, i) => 28 + i));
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
assert.deepEqual(guided.map(z => z.id), ['29-5', '34-2', '34-3', '35-3.1', '36-1.2']);
assert.equal(oral.length, 33);
assert.equal(oral.filter(z => z.kind === 'para').length, 15);
assert.equal(oral.filter(z => z.role === 'characters' || z.role === 'models').length, 8);
for (const z of guided) assert.deepEqual(prepProblems(z.teacher!.prep!, z.explanation!), []);
const methods = guided.flatMap(z => z.explanation!.methods);
assert.equal(methods.length, 11);
for (const { steps } of methods) {
  assert.equal(steps.length, 5);
  assert.equal(guideEnd(steps, 0, 'peek'), 1);
  assert.equal(guideEnd(steps, 0, 'hint'), 2);
  assert.equal(guideEnd(steps, 0, 'part'), 5);
  assert.ok(steps.slice(0, 2).every(s => !s.paper && !s.sounds));
  assert.ok(steps.every(s => !s.write));
}
const speech = (id: string) => methods.find(m => m.id === id)!.steps.map(s => s.say + (s.paper ?? '')).join('');
assert.doesNotMatch(speech('actions') + speech('feeling'), /镜子|秋千|裙子/);
assert.doesNotMatch(speech('check'), /几次起来/);
assert.doesNotMatch(speech('garden') + speech('measure'), /花园|圆桌|一只鸭|一支笔|进出|远近|坐车|座位/);
assert.doesNotMatch(speech('tone') + speech('pause'), /下雪了[！!]|是什么树呢[？?]|一阵秋风吹过，/);

function ask(printed: number, words: string, marks: string[] = []) {
  const visible = content.pages.find(p => p.printed === printed)!.page;
  const [a, b] = content.lessons.find(l => l.pages[0] <= visible && l.pages[1] >= visible)!.pages;
  return gardenOffer(words, pages.filter(p => p.page >= a && p.page <= b), new Set([visible]), undefined, new Set(marks));
}
for (const [printed, words, id] of [
  [28, '挑水的挑怎么读', '29-3'], [29, '我只记得东西', '29-5'], [30, '小山雀', '30-5'],
  [31, '香气扑鼻', '30-6'], [31, '第二题我没去过', '31-6'], [33, '一夜没睡好', '32-5'],
  [34, '数星星的数', '34-1'], [34, '第二题', '34-3'], [34, '第三题', '34-4'],
  [35, '弹钢琴', '35-2.1'], [36, '进和近', '36-1.1'], [36, '坐和座', '36-1.1'],
  [36, '标点', '36-1.2'], [36, '积累好词', '36-1.3'], [37, '小儿垂钓', '37-1.1'],
  [37, '做手工', '37-2.1'], [38, '听到鸡叫', '38-1.1'],
] as const) assert.equal(ask(printed, words)?.zone, id, words);
assert.equal(ask(31, '第二题，想听完整示范')?.options.length, 0);
assert.match(ask(35, '识字加油站我自己试')!.notes.join(''), /等你/);

const targets = (page: number, text: string) => ask(page, text)?.options.map(o => o.target.method);
assert.deepEqual(targets(29, '第二题'), ['actions', 'feeling']);
assert.deepEqual(targets(34, '第一句'), ['turn']);
assert.deepEqual(targets(34, '第一题第２句'), ['space']);
assert.deepEqual(targets(34, '第三句'), ['sure']);
assert.deepEqual(targets(34, '第二题'), ['voices', 'check']);
assert.equal(targets(34, '第一题'), undefined);
assert.equal(targets(34, '第一句和第二句'), undefined);
assert.equal(ask(34, '第二句，我先自己读')?.options.length, 0);
assert.equal(ask(34, '第二句，只看一眼')?.options[0].shortOnly, 'peek');
assert.equal(ask(34, '第一句，给点提示就停')?.options[0].shortOnly, 'hint');
for (const words of ['课文的第一句怎么读', '最后一句怎么读', '第三行']) assert.equal(targets(32, words), undefined);
assert.deepEqual(targets(32, '第一题第二句'), ['space']);
assert.deepEqual(targets(33, '果然那句'), ['sure']);

// 同一题跨页只读一次。正文续行回指段首，园地续行有自己的备课，不能落回上一页的示范。
assert.equal(ask(31, '这儿', ['31-1'])?.zone, '30-6');
assert.equal(ask(33, '这儿', ['33-1'])?.zone, '32-5');
assert.equal(all.get('36-1.1')?.cont, '35-3.1');
assert.deepEqual(targets(35, '左边那组'), ['garden']);
assert.deepEqual(targets(35, '笔和鸭'), ['measure']);
assert.equal(targets(36, '左边那组'), undefined);
for (const mark of ['36-1.1', '36-1.1.1']) {
  const local = ask(36, '这儿怎么跟花园比', [mark]);
  assert.equal(local?.zone, '36-1.1');
  assert.deepEqual(local.options, []);
}
assert.deepEqual(targets(36, '标点题'), ['pause', 'tone']);
