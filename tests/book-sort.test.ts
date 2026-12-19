/** 分类盘同一件可在不同标准下重分，老师只读到孩子实际做过的事。用合成图卡验每种手势，免依赖家庭教材。 */
import assert from 'node:assert/strict';
import { SortToolSchema, type SortTool } from '../src/schema/book-sort.ts';
import { sortMove, sortStart, sortTrial, sortValid, sortView, sortWords } from '../src/schema/book-sort-moves.ts';
import { check, done } from './_check.ts';

const tokens = ['红方扣', '蓝圆扣', '蓝方扣', '红圆扣'].map((name, i) =>
  ({ name, box: [i * 100, 0, (i + 1) * 100, 90] }));
const tool = SortToolSchema.parse({
  mode: 'sort', style: 'trays', instruction: '分一分，转一转',
  tokens, lineSizes: [2, 2], rotate: true,
  rules: [{ name: '形状', bins: ['方', '圆'] }, { name: '颜色', bins: ['红', '蓝'] }, { name: '挑两粒', bins: ['放一起'] }],
});
function run(t: SortTool, v: number[], ...inputs: number[][]): number[] {
  for (const a of inputs) {
    const next = sortMove(t, v, a);
    assert.ok(next && sortValid(t, next), a.join(','));
    assert.notDeepEqual(next, v);
    v = next;
  }
  return v;
}
const start = sortStart(tool);
const shape = run(tool, start, sortTrial(tool), [0, 1, 1], [0, 2, 0]);
assert.deepEqual(sortView(tool, start).positions, [-1, -1, -1, -1]);
assert.deepEqual(sortView(tool, shape).groups, [[0, 2], [1]]);
const red = run(tool, shape, [1, 1], [4, 0, 0], [0, 0, 0], [0, 2, 1]);
assert.deepEqual(sortView(tool, red).visible, [true, false, true, false]);
assert.deepEqual(sortView(tool, red).groups, [[0], [2]]);
assert.match(sortWords(tool, red), /只看方.*红 1.*蓝 1/);
assert.match(sortWords(tool, red, [0, 2, 1]), /蓝方扣.*放入「蓝」/);
assert.equal(sortMove(tool, red, [0, 1, 1]), undefined);
assert.equal(sortMove(tool, red, [2, 1]), undefined);
const pair = run(tool, red, [1, 2], [4, 1, 1]);
assert.deepEqual(sortView(tool, pair).visible, [false, false, true, false]);
const again = run(tool, pair, [4, 1, -1], [1, 0]);
assert.deepEqual(sortView(tool, again).groups, [[0, 2], [1]]);
const turn = run(tool, again, [2, 1]);
assert.deepEqual(sortView(tool, turn).angles, [0, 1, 0, 0]);
assert.deepEqual(run(tool, turn, ...Array(7).fill([2, 1])), again);
check('分类和旋转不互相覆盖，切换标准能回看分组，交叉筛选后只能移动看得见的卡', true);

const single = { ...tool, rules: [tool.rules[0]], rotate: undefined, lineSizes: undefined };
const dots = SortToolSchema.parse({ ...single, style: 'dots' });
const moved = run(dots, sortStart(dots), [0, 0, 1], [0, 0, 0]);
assert.deepEqual(sortView(dots, moved).groups, [[0], []]);
assert.deepEqual(run(dots, moved, [0, 0, -1]), sortStart(dots));
const circle = SortToolSchema.parse({ ...single, style: 'circle', rules: [{ name: '圈图', bins: ['选中'] }] });
const circled = run(circle, sortStart(circle), [0, 3, 0]);
assert.equal(sortWords(circle, circled, [0, 3, 0]), '圈选第4张「红圆扣」');
assert.deepEqual(run(circle, circled, [0, 3, -1]), sortStart(circle));
const chart = SortToolSchema.parse({ ...single, style: 'chart' });
const counted = run(chart, sortStart(chart), [0, 2, 0], [0, 1, 1]);
assert.deepEqual(sortView(chart, counted).groups, [[2], [1]]);
assert.equal(sortMove(chart, counted, [0, 3, 0]), undefined);
assert.equal(sortWords(chart, counted, [0, 2, 0]), '圈选方列从上第2个圈');
check('一件只记一次，换列不多记，实物可取消圈选，按列数时不能记到别列', true);

const boxes = SortToolSchema.parse({ ...single, style: 'boxes', rules: [{ name: '装盒', bins: ['一', '二', '三', '四'] }] });
const packed = run(boxes, sortStart(boxes), [0, 0, 0], [3, 2], [0, 1, 1]);
assert.deepEqual(sortView(boxes, packed).groups, [[0], [1]]);
assert.equal(sortMove(boxes, packed, [3, 1]), undefined);
assert.equal(sortMove(boxes, packed, [3, 5]), undefined);
assert.equal(sortMove(boxes, packed, [0, 2, 2]), undefined);
const one = run(boxes, packed, [0, 1, 0], [3, 1]);
assert.deepEqual(sortView(boxes, one).groups, [[0, 1]]);
check('可边装边加盒，未摆的盒不能装，带物品的盒不能直接撤掉', true);

for (const invalid of [
  { solution: [0] }, { tokens: [{ ...tokens[0], bin: 1 }, tokens[1]] }, { tokens: [tokens[0], tokens[0]] },
  { lineSizes: [2] }, { rules: [tool.rules[0], tool.rules[0]] }, { style: 'chart' },
  { ...chart, tokens: tokens.slice(1) }, { ...boxes, tokens: tokens.slice(1) },
]) assert.equal(SortToolSchema.safeParse({ ...tool, ...invalid }).success, false);
for (const input of [[], [1], [1, 0], [1, 1, 0], [1, 3], [2, 4], [3, 2], [4, 0, 0], [4, 1, 0], [4, 1, -2],
  [0, 0], [0, 4, 0], [0, -1, 1], [0, .5, 0], [0, 0, -1], [0, 0, 2], [0, 0, 1, 2], [5, 0]]) {
  assert.equal(sortMove(tool, start, input), undefined, input.join(','));
}
assert.equal(sortMove(tool, shape, [0, 1, 1]), undefined);
assert.equal(sortMove(tool, start.slice(1), sortTrial(tool)), undefined);
assert.equal(sortValid(tool, [...shape.slice(0, -1), 8]), false);
assert.equal(sortValid(tool, [1, 0, 0, ...start.slice(3)]), false);
check('拒绝夹带答案、重复图框、行列不齐、无效前态、隐藏选项和伪造动作', true);
done();
