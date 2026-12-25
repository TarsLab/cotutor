/** 验人教数学二上的随书讲解。直接读可导入的资源包，核对覆盖范围、示范格、原图分组和给老师的备课。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { oralPractice } from '../src/runtime/context/book-explanation.ts';
import { BookExplanationSchema, explanationProblems, guideEnd, guideLinks, guidePracticeRows, teachingProblems, zonesKidPage, type PackedZone, type Zone } from '../src/schema/index.ts';
import { bookReadParts, bookSheets, zoneBlocks } from '../src/chalk/kit/book.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const page = content.pages.find(p => p.page === 81 && p.printed === 76)!;
const questions = page.zones[0].children!;
const scripts = questions.map(q => q.explanation!);
assert.equal(questions.length, 5);
for (const [i, q] of questions.entries()) {
  assert.deepEqual(explanationProblems(scripts[i], q.regions ?? []), []);
}
const [formulas, piano, shapes, groups, sequence] = scripts.map(s => s.methods[0].steps);
const answers = (steps: typeof formulas) => steps.flatMap(s => s.write?.map(w => w.text) ?? []);
assert.deepEqual(answers(formulas), ['14', '35', '42', '40', '28', '49', '24', '64', '21', '42', '40', '32']);
assert.equal(formulas.filter(s => s.hit).length, 12);
assert.deepEqual(piano.flatMap(s => s.paper ?? []), ['白键　7 × 7 = 49（个）', '黑键　5 × 7 = 35（个）']);
assert.equal(scripts[1].targets!.黑键.length, 7 * 5);
assert.deepEqual(answers(shapes), ['32', '32', '25']);
assert.deepEqual(answers(groups), ['3', '5', '6', '7', '6']);
assert.deepEqual(answers(sequence), ['28', '35', '42', '49', '56', '48', '40', '32', '24', '16', '8']);
check('原件中的五道题逐题可播，示范各写进自己的位置', true);

{
  const script = BookExplanationSchema.parse({
    targets: { 题干: [[100, 120, 800, 230]], 追问: [[130, 650, 760, 680]] },
    practiceBottom: 250, practiceRows: { 追问: [646, 693] },
    methods: [
      { id: 'a', name: '按份分', steps: [{ say: '分一分。', hit: '题干' }, { say: '再想一想。', hit: '追问' }] },
      { id: 'b', name: '画图', forHit: '追问', steps: [{ say: '画个圈。' }] },
      { id: 'c', name: '想口诀', startsByHit: true, steps: [{ say: '换成乘法。', hit: '追问' }] },
    ],
  });
  const [main, alternate, linked] = script.methods;
  assert.equal(guidePracticeRows(script, main, 0), undefined);
  for (const [m, i] of [[main, 1], [alternate, 0], [linked, 0]] as const)
    assert.deepEqual(guidePracticeRows(script, m, i), [646, 693]);
  const problems = (practiceRows: typeof script.practiceRows) =>
    explanationProblems({ ...script, practiceRows }, [], [60, 100, 950, 700]);
  assert.deepEqual(problems(script.practiceRows), []);
  assert.match(problems({ 别题: [600, 680] }).join(), /主讲法触点/);
  for (const rows of [[90, 300], [650, 650], [680, 610], [650, 701]] as [number, number][])
    assert.match(problems({ 追问: rows }).join(), /露出范围/);
  check('印刷解答下方的追问单独取题面，换法沿用，错触点与越界拒绝', true);
}

const stairs = scripts[2].grids!.右图, cut = stairs.cut!;
const cells = stairs.rows.flatMap(([start, n], y) => Array.from({ length: n }, (_, i) => [start + i, y]));
const cutAt = shapes.findIndex(s => s.hit === '右图');
assert.deepEqual(shapes.slice(cutAt).map(s => s.grid?.cut), ['line', 'move', 'joined', 'joined']);
assert.deepEqual(cut.line, [[4, 1], [4, 5]]);
assert.deepEqual(cut.cells, cells.flatMap(([x], i) => x < 4 ? [i] : []));
assert.equal(cut.cells.length, 10);
assert.equal(cut.quarters, -1);
const joined = cells.map(([x, y], i) => cut.cells.includes(i)
  ? [cut.to[0] + (y + .5 - cut.pivot[1]) - .5, cut.to[1] - (x + .5 - cut.pivot[0]) - .5] : [x, y]);
const square = Array.from({ length: 25 }, (_, i) => [4 + i % 5, Math.floor(i / 5)]);
assert.deepEqual(new Set(joined.map(p => p.join())), new Set(square.map(p => p.join())));
assert.deepEqual(answers(scripts[2].methods[1].steps), ['25']);
check('第三幅图切下整块，转四分之一圈后 25 格正好铺满 5×5', true);

const bad = structuredClone(scripts[2]);
bad.grids!.右图.cut!.to = [6, 2];
assert.ok(explanationProblems(bad, questions[2].regions!).some(s => s.includes('重叠')));
bad.methods[0].steps[0].hit = '没有这幅图';
assert.ok(explanationProblems(bad, questions[2].regions!).some(s => s.includes('位置')));

const q = questions[2];
const teaching = q.teacher!.teaching!;
assert.deepEqual(teachingProblems(teaching, scripts[2]), []);
assert.deepEqual(teaching.parts.map(p => p.hit), ['左图', '中图', '右图']);
const [rowsPrep, slidePrep, stairsPrep] = teaching.parts;
assert.match(rowsPrep.focus, /乘法意义/u);
assert.match(rowsPrep.facts.join(''), /8、16、24、32.*8×4＝32/u);
assert.match(slidePrep.focus, /数量守恒/u);
assert.match(slidePrep.facts.join(''), /向右移1格.*原图也能直接按排乘/u);
assert.match(stairsPrep.focus, /转化思想/u);
assert.deepEqual(stairsPrep.approaches.map(a => [a.name, a.method]), [['切拼', '切拼'], ['逐排相加', undefined], ['配十', '配十']]);
assert.match(stairsPrep.facts.join(''), /1、3、5、7、9.*5×5＝25.*1＋9.*3＋7.*5＋7＝12/u);
check('三幅图各有重点和数学依据，右图可沿用孩子的逐排加法', true);

const privateExercise: Zone = {
  id: q.id, kind: q.kind, label: '第 3 题', box: q.box, explanation: scripts[2], regions: q.regions,
  teacher: { goal: '观察小正方形', answers: [{ at: [q.regions![0].id], ok: ['老师私用答案'] }] },
};
const projected = zonesKidPage({ page: 81, zones: [privateExercise] }).zones[0];
assert.deepEqual(projected.explanation, scripts[2]);
assert.deepEqual(zonesKidPage({ page: 81, zones: [{ ...privateExercise, teacher: q.teacher }] }).zones[0], projected);
assert.ok(!JSON.stringify(projected).includes('老师私用答案'));
check('重叠和失效触点会报出，给老师的答案保留在服务端', true);

const pages = [{ n: 81, printed: 76, w: 1000, h: 1400, lines: [] }];
assert.equal(guideEnd(shapes, cutAt, 'hint'), cutAt + 2);
assert.equal(guideEnd(shapes, cutAt, 'part'), shapes.length);
assert.equal(guideEnd(shapes, cutAt + 1, 'hint'), undefined);
const invalid = structuredClone(scripts[0]);
invalid.methods[0].steps[0].hintSteps = 2;
invalid.methods[0].steps[22].partSteps = 3;
const errors = explanationProblems(invalid, questions[0].regions!);
for (const why of ['提示后要留一步', '提示不能写入示范答案', '小问超过讲稿末尾']) assert.ok(errors.some(s => s.includes(why)));
check('提示和小问按起点截断', true);

for (const words of ['刚看过书上那道，这道口头题，给点提示吧。', '口头那道题，讲一讲。', '换道口头题，我卡住了。']) assert.ok(oralPractice(words), words);
for (const words of ['口头题我想通了，回到书上，给点提示吧。', '口算题，给点提示。']) assert.equal(oralPractice(words), undefined, words);
// 只整理口头题里报得清楚的几排。
const oralRows = (text: string) => oralPractice('口头题。' + text)!.notes[1];
assert.match(oralRows('五排从上到下分别有4、2、8、6、7朵花。'), /第3排（中间）有8.*第5排（最后）有7/u);
assert.match(oralRows('三排书，从上到下有十、十二、十八本'), /第2排（中间）有十二/u);
assert.doesNotMatch(oralRows('４排小树从上到下有２，２，５，６棵。'), /中间/u);
for (const text of [
  '五排小旗从上到下有一、二、三面', '三排从下到上有1、2、3个', '十三排从上到下有1、2、3个', '第三排从上到下有一、二、三',
  '三排从上到下有1、2、3个。三排从上到下有4、5、6个。', '三排从上到下有1、2、3.5米', '三排从上到下有一、二、三百本',
]) {
  assert.equal(oralRows(text), undefined, text);
}
check('口头题按最后点名的认，排数、方向或列表对不上时不猜', true);
const guided = new Map<string, NonNullable<PackedZone['explanation']>>();
const counts = content.pages.map(p => {
  let count = 0;
  function visit(z: PackedZone) {
    if (z.explanation) {
      assert.deepEqual(explanationProblems(z.explanation, z.regions ?? []), [], z.id);
      count++; guided.set(z.id, z.explanation);
    }
    z.children?.forEach(visit);
  }
  p.zones.forEach(visit);
  assert.equal(p.printed, p.page - 5);
  assert.equal(Boolean(p.fallback), p.printed! > 83);
  return count;
});
assert.deepEqual(counts, [1,4,2,5,1,3,4,5,4,4,1,0,0,0,0,0,0,0]);
const links = guided.get('74-1.3')!.methods[0].steps.at(-1)!.links!;
assert.equal(links.length, 5);
assert.equal(new Set(links.flat()).size, 10);
const lotus = guided.get('74-1.3')!.methods[0].steps;
for (let i = 0; i < lotus.length; i += 2) {
  assert.deepEqual(guideLinks(lotus, i, i, 'hint'), [], '从荷叶点入，提示不带旧连线');
  assert.deepEqual(guideLinks(lotus, i, i + 1, 'part'), [links[i / 2]]);
}
const reverse = [...lotus, { hit: links[0][1], say: '从花往回找。', links: [links[0]] }];
assert.deepEqual(guideLinks(reverse, lotus.length, lotus.length, 'part'), [links[0]]);
const divided = [
  { hit: '左图', say: '分两份。', links: [['甲', '乙'] as [string, string]] },
  { hit: '右图', say: '连两边的点。', links: [['甲', '乙'], ['上', '下'], ['左', '右']] as [string, string][] },
];
assert.deepEqual(guideLinks(divided, 1, 1, 'part'), [['上', '下'], ['左', '右']]);
assert.equal(guideLinks(divided, 1, 1)?.length, 3, '连续讲解保留累积连线');
const plum = guided.get('77-1')!;
const mixed = structuredClone(plum);
mixed.methods[1].steps[0].hit = '第一朵的九瓣';
delete mixed.methods[1].steps[0].partSteps;
assert.ok(explanationProblems(mixed, []).some(s => s.includes('串到下一小问')));
delete mixed.methods[1].startsByHit;
assert.ok(!explanationProblems(mixed, []).some(s => s.includes('串到下一小问')), '旧稿多讲法各有自己的触点');
const tooLong = structuredClone(scripts[2]);
tooLong.methods[0].steps[cutAt].peekSteps = 2;
assert.ok(explanationProblems(tooLong, []).some(s => s.includes('观察段须比提示短')));
assert.equal(plum.methods[0].steps.filter(s => s.tint).at(-1)?.tint!.flatMap(k => plum.targets![k]).length, 81);
const tree = guided.get('80-1.1')!.methods[0].steps.at(-1)!;
assert.equal(tree.light?.length, 9);
assert.deepEqual(answers([tree]), ['5','9','45','米']);
check('连线、染色和整题的示范各按小问取，讲法不串到下一问', true);
const wheel = guided.get('83-1')!;
const poses = wheel.methods[0].steps.map(s => s.light ?? []);
assert.ok(poses.some(l => l.filter(k => k.startsWith('轿厢')).length === 3));
assert.ok(poses.some(l => l.filter(k => k.startsWith('碰碰车')).length === 6));
assert.ok(wheel.methods[0].steps.some(s => s.say.includes('十二人里有几组两人')));
const onlyFigure: Zone = { id: '游戏', label: '数学游戏', kind: 'column', box: [100,200,900,800], explanation: wheel };
const figureZones = [{page: 81, zones: [onlyFigure]}];
const figureParts = bookReadParts(pages, bookSheets(pages), zoneBlocks(pages, figureZones, 'math'), 'math');
assert.equal(figureParts.length, 1);
assert.deepEqual(figureParts[0].info.box, [100, 280, 900, 1120]);
assert.ok(explanationProblems(wheel, [], [100, 400, 900, 800]).some(s => s.includes('下沿')));
assert.equal(scripts[2].methods[1].forHit, '右图');
const methods = [...guided.values()].flatMap(g => g.methods);
assert.equal(methods.length, 39);
let entrances = 0;
for (const m of methods) for (const [i, s] of m.steps.entries()) {
  if (i && !s.hit) continue;
  entrances++;
  const end = guideEnd(m.steps, i, 'hint'), example = guideEnd(m.steps, i, 'part');
  assert.ok(end && example && end < example, m.id + ' ' + i);
  assert.ok(!m.steps.slice(i, end).some(step => step.write || step.paper), '提示不能显示题下答案');
}
assert.equal(entrances, 181);
check('十一页共三十四处可点，原页连线、花瓣、树间距、两种坐法与纯图游戏都有对应讲稿', true);
done();
