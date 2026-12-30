/**
 * 随书示范只在本问的起手板上引用位置。家庭核对讲稿范围和签发后的动作绑定，
 * 每次操作如何改变局面由制稿仓的例题回放测试覆盖。
 */
import assert from 'node:assert/strict';
import { workProblem, WorkInputSchema, WorkToolSchema, type WorkTool } from '../src/schema/book-work.ts';
import { BookExplanationSchema, explanationProblems, type BookExplanation } from '../src/schema/book-explanation.ts';
import { guidanceFor } from '../src/schema/book-guidance.ts';

function sample(board: WorkTool, move: number[]): BookExplanation {
  return { methods: [{ id: '演示', name: '动手', steps: [
    { say: '先看。', hintSteps: 1, partSteps: 2, tool: { kind: 'work', board } },
    { say: '试一试。', workMoves: [move] },
  ] }] };
}
function check(board: WorkTool, move: number[], ...bad: number[][]) {
  assert.ok(WorkToolSchema.safeParse(board).success);
  const script = BookExplanationSchema.parse(sample(board, move));
  assert.deepEqual(explanationProblems(script, []), []);
  const steps = script.methods[0].steps;
  assert.match(workProblem(board, steps.slice(0, 1))!, /提示之后/);
  for (const input of bad) {
    const invalid = sample(board, input);
    assert.match(explanationProblems(invalid, []).join(), /越界/);
  }
  steps.push({ say: '下一问。', workMoves: [move] });
  assert.match(explanationProblems(script, []).join(), /示范动作须在对应教具的小问里/);
}
const instruction = '动手试一试。';
const connect = WorkToolSchema.parse({ mode: 'cards', instruction, layout: {
  kind: 'connect', left: ['6÷2', '6÷3'], right: ['二三得六', '三三得九'], fill: true,
} });
check(connect, [1, 0, 3], [0, 0, 2], [0, 2, 1], [1, 1, 100], [1, 2], [3, 0, 0]);
check({ mode: 'cards', instruction, layout: { kind: 'table', form: 'divide', fixed: [[0, 11]], size: 2 } },
  [0, 1, 62], [0, 0, 12], [3, 1, 0], [3, 2, 4]);
check({ mode: 'sort', instruction, tokens: [{ name: '甲' }, { name: '乙' }], style: 'trays',
  rules: [{ name: '颜色', bins: ['红', '绿'] }] }, [0, 1, 0], [1, 1], [0, 0, 2], [2, 0], [4, 1, 0]);
check({ mode: 'route', instruction, map: { kind: 'split', parts: 4, grid: { rows: 2, cols: 4 } } },
  [1], [4], [7, 1, 2], [8, 1, 1], [7, 4, 1]);
check({ mode: 'ruler', instruction, scene: { kind: 'scale', use: 'read', ticks: [2, 3, 4] } },
  [2], [3], [-3, 1], [-1], [0, 2, 3]);
for (const value of [[], [-4], [10000], [0, 0.5], [0, 0, 1, 1], [0, '1']])
  assert.ok(!WorkInputSchema.safeParse(value).success);

// 更换示范与移动提示边界都要重新签发，单纯修改讲词不改变动作凭据。
const script = sample(connect, [0, 0, 1]);
const hash = () => guidanceFor({ id: '1-1', explanation: script }).sha256;
const initial = hash();
const [first, second] = script.methods[0].steps;
second.say = '换一种说法。';
assert.equal(hash(), initial);
second.workMoves = [[0, 0, 0]];
assert.notEqual(hash(), initial);
second.workMoves = [[0, 0, 1]];
first.hintSteps = undefined;
assert.notEqual(hash(), initial);
first.hintSteps = 1;
first.tool = { kind: 'work', board: { ...connect, instruction: '先看右边。' } };
assert.notEqual(hash(), initial);
