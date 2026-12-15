/** 第六单元用样包核对跨页阅读、按表现换讲法、原页字形和例文边界。测试不依赖家庭原件或配音。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookRingAt, bookSheets } from '../src/chalk/kit/book.ts';
import { checkCoverage, parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { guideEnd, prepProblems, walkZones, zonesKidPage, type PackedZone, type Zone } from '../src/schema/index.ts';

const pack = (name: string) => parseZonePack(readFileSync(new URL('../grades/grade-2/textbooks/统编语文二上-' + name + '.zones.json', import.meta.url), 'utf8')).content;
const content = pack('第六单元');
checkCoverage(content);
assert.deepEqual(content.pages.map(p => p.printed), Array.from({ length: 14 }, (_, i) => i + 67));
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
assert.deepEqual(guided.map(z => z.id), ['68-5', '71-5', '74-6', '78-2.1', '78-3.1', '79-2.1']);
assert.equal(oral.length, 39);
assert.equal(oral.filter(z => z.kind === 'para').length, 18);
assert.equal(oral.filter(z => z.teacher?.goal?.startsWith('自主读练')).length, 27);
for (const z of all.values()) {
  if ((z.kind === 'para' && !z.cont) || z.kind === 'problem' || (z.kind === 'bubble' && z.id.startsWith('77-')))
    assert.ok(z.teacher?.cues || z.teacher?.prep, z.id);
}
for (const id of ['68-3', '74-5']) {
  const say = content.pages.flatMap(p => p.zones).find(z => z.id === id)!.say;
  assert.ok(Array.isArray(say));
  assert.equal(say.filter(c => c === '、').length, 16, '换行处也要分隔');
}
assert.equal(all.has('79-2.1.3.1'), false, '已印好的例文不是让孩子填写的表格');
assert.equal(all.get('79-2.1.3')!.rows?.length, 6);
assert.ok([...all.values()].filter(z => z.id.startsWith('79-')).every(z => !z.regions?.length));

// 按原书右组的可见字序校正单字框。其余讲法、停点和组名与四题样包一致。
const old = pack('语文园地一五六八-四题').pages.find(p => p.printed === 78)!;
const previous = old.zones.flatMap(z => z.children ?? []).find(z => z.id === '78-2.1')!.explanation!;
const words = all.get('78-2.1')!.explanation!;
assert.deepEqual(words.methods, previous.methods);
assert.deepEqual(['幕', '墓', '慕'].map(c => words.targets![c][0][1]), [239, 287.4, 335.8]);
assert.equal(guided.flatMap(z => z.explanation!.methods).length, 14);
for (const z of guided) {
  assert.deepEqual(prepProblems(z.teacher!.prep!, z.explanation!), []);
  for (const { steps } of z.explanation!.methods) {
    assert.equal(guideEnd(steps, 0, 'peek'), 1);
    assert.equal(guideEnd(steps, 0, 'hint'), 2);
    assert.equal(guideEnd(steps, 0, 'part'), z.id === '78-2.1' ? 4 : 5);
    assert.equal(steps.length, guideEnd(steps, 0, 'part'));
    assert.ok(steps.every(s => !s.write && !s.paper), '讲解不代连线或替孩子写留言条');
  }
}
for (const m of all.get('74-6')!.explanation!.methods) {
  assert.doesNotMatch(m.steps.map(s => s.say).join(''), /银碗|柏树枝|健康长寿/, '泼水时双方的动作留给孩子说');
}
for (const m of all.get('79-2.1')!.explanation!.methods)
  assert.doesNotMatch(m.steps.map(s => s.say).join(''), /办公室|超市|爷爷/, '只借例文示范');

function course(printed: number) {
  const n = content.pages.find(p => p.printed === printed)!.page;
  const [a, b] = content.lessons.find(l => l.pages[0] <= n && l.pages[1] >= n)!.pages;
  return { n, zones: pages.filter(p => p.page >= a && p.page <= b) };
}
function ask(printed: number, words: string, marks: string[] = []) {
  const { n, zones } = course(printed);
  return gardenOffer(words, zones, new Set([n]), undefined, new Set(marks));
}
for (const [page, text, id] of [
  [67, '茅坪村', '67-2'], [67, '拨灯芯', '67-3'], [68, '写穿', '68-2'], [68, '斗怎么读', '68-3'],
  [68, '第一题，怎样工作', '68-4'], [69, '会师', '69-2'], [69, '来回', '69-3'], [70, '又找来', '69-4'],
  [70, '不好意思', '70-2'], [71, '写戴', '71-1'], [71, '扁担怎么读', '71-2'], [71, '朗读课文', '71-3'],
  [71, '为什么藏', '71-4'], [72, '一年一度', '72-2'], [72, '特别高兴', '72-3'], [72, '地毯', '72-4'],
  [73, '接过', '72-5'], [73, '健康长寿', '73-2'], [74, '泼啊', '74-1'], [74, '多么幸福', '74-2'],
  [74, '为什么难忘', '74-3'], [74, '写裤', '74-4'], [74, '盛怎么读', '74-5'], [74, '看插图', '74-7'],
  [75, '云周西村', '75-2'], [76, '一份地', '75-3'], [76, '我不想读了', '76-2'], [76, '题词', '76-3'],
  [77, '来之不易', '77-1'], [77, '找故事', '77-2'], [77, '写被', '77-3'], [77, '似怎么读', '77-4'],
  [77, '一点儿也不动摇', '77-5'], [77, '收买', '77-6'], [78, '炒怎么读', '78-2.1.8'], [78, '写抄', '78-2.1.9'],
  [79, '穷且益坚', '79-1.1'], [79, '我选去超市，小欣说晚饭前回来，照抄吗', '79-2.2'], [80, '装着顺从', '80-1.1'],
] as const) {
  const offer = ask(page, text);
  assert.equal(offer?.zone, id, text);
  assert.deepEqual(offer?.options, [], text);
}
for (const [page, from, to] of [[68, '68-1', '67-3'], [70, '70-1', '69-4'], [73, '73-1', '72-5'], [76, '76-1', '75-3']] as const)
  assert.equal(ask(page, '这一段', [from])?.zone, to);

const targets = (p: number, s: string) => ask(p, s)?.options.map(o => o.target.method);
assert.deepEqual(targets(68, '第一句'), ['dusk']);
assert.deepEqual(targets(68, '第二句的薄毯'), ['winter']);
assert.deepEqual(targets(68, '最后一句，沉思'), ['focus']);
assert.deepEqual(targets(68, '察觉是什么意思'), ['focus']);
assert.equal(ask(68, '察觉的觉怎么读')?.zone, '68-3');
assert.equal(targets(67, '第一句'), undefined);
assert.equal(targets(68, '第一句和第二句'), undefined);
assert.deepEqual(targets(71, '第三题'), ['lift', 'wear']);
assert.deepEqual(targets(71, '第三题我想自己连'), []);
assert.deepEqual(targets(71, '第三题我可以先自己连吗？'), []);
assert.deepEqual(targets(71, '第三题我自己连的对吗？'), ['lift', 'wear']);
assert.deepEqual(targets(71, '第三题我想自己连，还是不会，给点提示？'), ['lift', 'wear']);
assert.equal(ask(71, '朱德为什么要挑粮食')?.zone, '69-3');
assert.equal(ask(74, '凤凰花的花瓣像什么')?.zone, '72-4');
assert.deepEqual(targets(74, '复述'), ['order', 'roles']);
assert.deepEqual(targets(78, '慕、墓、幕'), ['curtain']);
assert.deepEqual(targets(78, '左边这一组怎么连'), ['ridge']);
assert.deepEqual(targets(78, '抄和炒怎么连'), ['copy']);
assert.equal(ask(78, '抄和炒读音一样吗')?.zone, '78-2.1.8');
assert.equal(ask(78, '第二题怎么做'), undefined, '只说题号不跨到下一页的写话');
assert.deepEqual(targets(78, '右边那组我想自己连，可以吗？'), []);
assert.deepEqual(targets(78, '字词句运用'), ['shape', 'sound']);
assert.deepEqual(targets(79, '学写留言条'), ['format', 'message']);
const sounds = all.get('78-3.1')!.explanation!;
const sound = sounds.methods.find(m => m.id === 'sound')!;
assert.deepEqual(sound.steps.flatMap(s => s.sounds ?? []), [['青', 'qīng'], ['清', 'qīng'], ['晴', 'qíng'], ['情', 'qíng']]);

function sheet(n: number) { return [{ n, printed: content.pages.find(p => p.page === n)!.printed, w: 1000, h: 1400, lines: [] }]; }
const { n, zones } = course(68), paper = sheet(n), layout = bookSheets(paper, undefined, 40);
function ring(left: number, top: number, bottom: number) {
  const a = layout[0].top + top * 1.4, b = layout[0].top + bottom * 1.4;
  return bookRingAt([[left, a], [left+80, a], [left+80, b], [left, b], [left, a]], paper, layout, zones)?.topics;
}
assert.deepEqual(ring(230, 710, 742), [{ zone: '68-5', topic: '夜幕降临' }]);
assert.deepEqual(ring(230, 756, 789), [{ zone: '68-5', topic: '寒冬腊月' }]);
assert.deepEqual(ring(230, 711, 795), []);

const garden = course(78), base = '语文.pdf#语文园地六', sha = content.source.sha256;
const { revision } = kidBookLines(sha, sheet(garden.n), garden.zones);
const frame = bookGuideContext({
  base, revision, page: garden.n, id: '78-2.1', method: 'curtain', from: 0, origin: 0, clip: 'part', done: true,
  step: 3, audio: false, fraction: 1, closed: true,
}, base, sha, sheet(garden.n), garden.zones);
assert.ok(frame);
assert.match(frame.progress.join(''), /从第 1 步.*已播完，最后一步是第 4 步.*收起前的字幕/u);
const fresh = gardenOffer('字词句运用，先看一眼。', garden.zones, new Set([garden.n]), frame);
assert.deepEqual(fresh?.options.map(o => [o.target.id, o.target.method, o.shortOnly]), [
  ['78-3.1', 'shape', 'peek'], ['78-3.1', 'sound', 'peek'],
]);
