/** 随书讲稿只声明入口，试做跟随同一问的原图和示范。制作样例与旧包都走装包时的校验和课堂取图逻辑。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutTiles, gridStart } from '../src/chalk/kit/book-cut.ts';
import { stepChange, stepWords } from '../src/chalk/kit/guide-script.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext } from '../src/runtime/context/book-explanation.ts';
import { legacyGrid } from '../src/schema/book-grid-legacy.ts';
import {
  BookExplanationSchema, BookGridToolSchema, explanationProblems, gridCells, gridTarget, practiceGrid, type BookExplanation,
} from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const sample = BookExplanationSchema.parse(JSON.parse(readFileSync(new URL('fixtures/book-grid.json', import.meta.url), 'utf8')));
function modes(e: BookExplanation) {
  return e.methods[0].steps.map((_, i) => practiceGrid(e, i)?.mode);
}
assert.deepEqual(explanationProblems(sample, []), []);
assert.deepEqual(modes(sample), ['rows', undefined, 'slide', undefined, 'stair', undefined, undefined]);
const plain = structuredClone(sample);
for (const s of plain.methods[0].steps) if (s.grid) delete s.grid.tool;
assert.deepEqual(explanationProblems(plain, []), []);
assert.ok(modes(plain).every(m => !m));
assert.deepEqual(plain.grids, sample.grids);
assert.equal(practiceGrid(undefined, 0), undefined);
assert.equal(practiceGrid(sample, -1), undefined);
assert.deepEqual(practiceGrid(sample, 0), { mode: 'rows', rows: sample.grids!.花坛.rows });
assert.deepEqual(practiceGrid(sample, 2), { mode: 'slide', rows: [[2, 5], [0, 5], [0, 5]], moving: [0] });
assert.ok(!BookGridToolSchema.safeParse({ mode: 'slide', rows: [[0, 2]], moving: [] }).success);
check('制作样例在三个小问各开一次教具。去掉声明仍能讲解，普通图不自动变成练习', true);

const strip = practiceGrid(sample, 4)!;
assert.deepEqual(strip, { mode: 'stair', shape: 'rectangle', rows: [[0, 6], [2, 4]], cells: [0, 1], line: [[2, 0], [2, 1]] });
assert.ok(strip.mode === 'stair');
const g = sample.grids!.地砖;
assert.deepEqual(gridTarget(sample, 4), { x: 1, y: 0, width: 5, height: 2 });
assert.deepEqual(gridStart(strip), { x: 0, y: 0, turns: 0 });
const joined = cutTiles({ x: 1, y: 0, turns: 1 }, strip);
assert.deepEqual(joined.overlap, []);
assert.deepEqual([...joined.moving, ...joined.fixed], gridCells(g, g.cut));
check('切拼只下发起始图和形状名称。横条竖放后，活动格逐个对应示范落点', true);

for (const [i, name] of ['数一数', '移一移', '拼一拼'].entries()) {
  const step = sample.methods[0].steps[i * 2];
  assert.ok(stepWords(step, sample.grids).includes('动手「' + name + '」'));
  assert.equal(stepChange(plain.methods[0].steps[i * 2], step).action, true);
}
const shift = structuredClone(sample);
shift.grids!.地砖 = { box: g.box, rows: [[0, 2], [1, 2]],
  cut: { line: [[1, 1], [2, 1]], cells: [2, 3], pivot: [1, 1], to: [0, 1], quarters: 0 } };
const steps = shift.methods[0].steps;
steps[4].say = '沿虚线分成两排。';
steps[4].grid!.lit = [2, 3];
steps[5].say = '把下面一排往左挪。';
assert.deepEqual(explanationProblems(shift, []), []);
assert.deepEqual(stepWords(steps[5], shift.grids), ['移动地砖切下的一块']);
const pages = [{ n: 2, printed: 1, w: 1000, h: 1400, lines: [] }];
const zones = [{ page: 2, zones: [{ id: '题', label: '题', kind: 'problem' as const,
  box: [30, 100, 960, 400] as [number, number, number, number], explanation: shift }] }];
const { revision } = kidBookLines('sha', pages, zones);
const progress = bookGuideContext({ base: '书', page: 2, revision, id: '题', method: '整理', from: 4, step: 5,
  fraction: .5, done: false, audio: false }, '书', 'sha', pages, zones)?.progress.join('');
assert.match(progress ?? '', /切下的整块正在移动/u);
check('审稿人能看见每个入口的变化，切下后只平移的示范，老师和预览都说移动', true);

function reject(start: number, why: RegExp, change: (e: BookExplanation, steps: BookExplanation['methods'][number]['steps']) => void) {
  const script = structuredClone(sample);
  change(script, script.methods[0].steps);
  const parsed = BookExplanationSchema.parse(script);
  assert.match(explanationProblems(parsed, []).join(' '), why);
  assert.equal(practiceGrid(parsed, start), undefined);
}
reject(1, /小问起点/u, (_, s) => { s[1].grid!.tool = 'rows'; });
reject(0, /触点不能重复/u, (_, s) => { s[2].hit = s[0].hit; });
reject(0, /不能跨到另一问/u, (_, s) => { s[0].partSteps = 3; });
reject(0, /宽度/u, e => { e.grids!.花坛.rows[0] = [21, 12]; });
const other = structuredClone(sample);
other.methods.push({ ...structuredClone(other.methods[0]), id: '另一个讲法' });
assert.match(explanationProblems(other, []).join(' '), /只能放在主讲法/u);
const typo = structuredClone(sample);
Object.assign(typo.methods[0].steps[0].grid!, { tool: 'count' });
assert.ok(!BookExplanationSchema.safeParse(typo).success);
check('拒绝乱填教具名、非起点、备选讲法、重复触点、跨问和超宽原图', true);

reject(2, /示范整排平移/u, (_, s) => { s[2].partSteps = 1; });
reject(2, /水平移到/u, (_, s) => { s[3].grid!.moves!.pop(); });
reject(2, /水平移到/u, (_, s) => { s[3].grid!.moves![1][1] = -1; });
reject(2, /水平移到/u, (_, s) => { s[3].grid!.moves![1][2] = 1; });
reject(2, /等长/u, e => { e.grids!.书架.rows[2][1] = 4; });
reject(2, /不能同时移格/u, (_, s) => { s[2].grid!.tool = 'rows'; });
reject(2, /连续的活动排/u, (e, s) => {
  e.grids!.书架.rows[2][0] = 2;
  const moves = s[3].grid!.moves!;
  moves.push(...moves.map(([i, x, y]): [number, number, number] => [i + 10, x, y]));
});
check('平移不能只取半排、分散成两组、改成上下挪或抄到下一问的动作', true);

reject(4, /从切线开始/u, (_, s) => { s[4].grid!.cut = 'joined'; });
reject(4, /示范整块移动/u, (_, s) => { s[5].grid!.cut = 'joined'; });
reject(4, /完整的长方形/u, e => { e.grids!.地砖.cut!.to[0] = 0; });
reject(4, /切线应沿格边/u, e => { e.grids!.地砖.cut!.line[1][0] = 3; });
reject(4, /切线应沿格边/u, e => { e.grids!.地砖.cut!.line[1][1] = 2; });
reject(4, /活动格/u, e => { e.grids!.地砖.cut!.line = [[1, 0], [1, 1]]; });
reject(4, /切下的方格与图不符/u, e => { e.grids!.地砖.cut!.cells[0] = 100; });
check('切线、活动格、实际拼成的形状与本问示范互相核对', true);

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const q = content.pages.find(p => p.printed === 76)!.zones[0].children![2];
const real = q.explanation!;
assert.deepEqual(real.methods[0].steps.flatMap(s => s.grid?.tool ?? []), ['rows', 'slide', 'cut']);
assert.deepEqual(explanationProblems(real, q.regions ?? []), []);
const old = structuredClone(real);
for (const s of old.methods[0].steps) if (s.grid) delete s.grid.tool;
assert.deepEqual(modes(old), ['rows', undefined, 'slide', undefined, undefined, 'stair', undefined, undefined, undefined]);
for (const start of [0, 2, 5]) {
  const tool = practiceGrid(real, start)!;
  assert.deepEqual(tool, legacyGrid(tool.mode));
  assert.deepEqual(practiceGrid(old, start), tool);
}
const missing = structuredClone(real);
delete missing.methods[0].steps[0].grid!.tool;
assert.equal(practiceGrid(missing, 0), undefined);
const shortened = structuredClone(old);
shortened.methods[0].steps[0].partSteps = 1;
assert.equal(practiceGrid(shortened, 0), undefined);
old.methods[0].steps[1].grid!.lit!.pop();
old.methods[0].steps[3].grid!.moves!.pop();
old.grids!.右图.cut!.to[0]++;
assert.ok(modes(old).every(m => !m));
check('人教二上第 76 页新旧讲稿开出相同三幅原图。新稿没声明的小问不借用旧规则', true);
done();
