/** 随书尺子按讲稿演示。用自造尺面检查每一步怎么变、哪些动作不收。 */
import assert from 'node:assert/strict';
import { RulerToolSchema, type RulerTool } from '../src/schema/book-ruler.ts';
import { rulerMove, rulerStart, rulerValid } from '../src/schema/book-ruler-moves.ts';
import { check, done } from './_check.ts';

const trials: Partial<Record<RulerTool['scene']['kind'], number[]>> = { align: [0, 0], flags: [0, 1], rope: [1], wire: [1], body: [0, 0] };
function board(scene: RulerTool['scene']): RulerTool {
  const tool = RulerToolSchema.parse({mode: 'ruler', instruction: '试一试', scene});
  const init = Object.freeze(rulerStart(tool)) as number[];
  const trial = trials[scene.kind] ?? [0];
  const next = rulerMove(tool, init, trial);
  assert.ok(next && rulerValid(tool, next));
  assert.notDeepEqual(init, next);
  assert.deepEqual(init, rulerStart(tool));
  for (const input of [[], [1, 0, 1], [.1], [999]]) assert.equal(rulerMove(tool, init, input), undefined);
  assert.equal(rulerMove(tool, [999], trial), undefined);
  return tool;
}

function play(t: RulerTool, ...inputs: number[][]): number[] {
  return inputs.reduce((old, input) => {
    const v = rulerMove(t, old, input);
    assert.ok(v && rulerValid(t, v));
    return v;
  }, rulerStart(t));
}

const read = board({kind: 'scale', ticks: [2, 3, 4, 5], use: 'read', object: {name: '铅笔', span: [150, 890]}});
assert.deepEqual(play(read, [0], [3]), [0, 3, 0]);
assert.deepEqual(play(read, [1], [0], [2]), [2, -1, 0]);
assert.equal(rulerMove(read, [1, -1, 0], [1]), undefined);
assert.deepEqual(play(read, [-2], [1]), [-2, 1, 0]);
assert.equal(rulerMove(read, rulerStart(read), [-3, 1]), undefined);
const compare = board({ ...read.scene, kind: 'scale', use: 'compare', ticks: [0, 1, 2] });
assert.deepEqual(play(compare, [-3, 1], [0], [1], [-3, 2]), [0, 1, 2]);
const sparse = board({kind: 'scale', ticks: [0, 2, 3, 7], use: 'sparse'});
assert.equal(rulerMove(sparse, rulerStart(sparse), [-2]), undefined);
assert.equal(rulerMove(sparse, rulerStart(sparse), [7]), undefined);
assert.deepEqual(play(sparse, [3], [1]), [3, 1, 0]);
const draw = board({kind: 'scale', ticks: [0, 1, 2, 3], use: 'draw'});
assert.deepEqual(play(draw, [1], [3]), [1, 3, 0]);
for (const scene of [
  {...read.scene, ticks: [0, 1, 1]}, {...read.scene, ticks: [0, 2, 1]}, {...read.scene, ticks: [0, 13]},
  {...read.scene, object: {name: '橡皮', span: [900, 120]}}, {...read.scene, answer: 3},
  {...read.scene, use: 'draw'}, {...draw.scene, use: 'compare'},
]) assert.ok(!RulerToolSchema.safeParse({...read, scene}).success);
check('端点记刻度的下标，尺边、非零起点、近似选择和稀疏刻度各自可辨', true);

const align = board({kind: 'align', offset: -1, angle: 2});
assert.deepEqual(play(align, [2, 1], [0, 0], [1, 0]), [0, 0, 1]);
assert.equal(rulerMove(align, rulerStart(align), [0, 3]), undefined);
const pencil = board({kind: 'pencils', spans: [[200, 300], [400, 600], [0, 500]]});
assert.deepEqual(play(pencil, [13, 11], [12], [2, 4]), [13, 11, 2, 3, 4]);
assert.deepEqual(play(pencil, [0, 9], [9, 0]), []);
assert.equal(rulerMove(pencil, [], [9, 10]), undefined);
assert.equal(rulerValid(pencil, [1, 1]), false);
const flags = board({kind: 'flags'});
assert.deepEqual(play(flags, [0, 5], [1, 5], [0, 0]), [0, 5, -1]);
assert.equal(rulerMove(flags, rulerStart(flags), [1, 13]), undefined);
check('可独立挪尺和转尺，圈格不能跨行，标记可重叠和改放', true);

const rope = board({kind: 'rope'});
assert.deepEqual(play(rope, [4], [6]), [6]);
assert.equal(rulerMove(rope, [5], [11]), undefined);
const wire = board({kind: 'wire', piece: 3});
assert.deepEqual(play(wire, [1], [1], [1], [-1]), [4]);
assert.equal(rulerMove(wire, [1], [-1]), undefined);
assert.equal(rulerMove(wire, [8], [1]), undefined);
assert.equal(rulerValid(wire, [3]), false);
check('绳上换剪口，铁丝按等长的一半还原', true);

const estimate = board({kind: 'estimate', name: '火柴', span: [100, 400]});
assert.deepEqual(play(estimate, [3], [17]), [3, 17]);
assert.equal(rulerMove(estimate, Array(12).fill(0), [0]), undefined);
const body = board({kind: 'body'});
assert.equal(rulerMove(body, rulerStart(body), [2, 10]), undefined);
const two = play(body, [0, 0], [1, 8], [2, 12], [3, 2], [4, 1], [5, 102]);
assert.deepEqual(two, [0, 8, 12, 2, 1, 102]);
assert.deepEqual(rulerMove(body, two, [3, 1]), [0, 8, 12, 1, 0, 0]);
assert.equal(rulerMove(body, two, [5, 251]), undefined);
check('估长可以留空或重叠，换身体尺只清掉本次记录', true);
done();
