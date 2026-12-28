/**
 * 方向和几何教具用合成图验证示范动作和落点使用同一套位置编号。
 * 特别检查转身、换房及转动框架后，原有标记还在原来的位置上。
 */
import assert from 'node:assert/strict';
import { RouteToolSchema, type RouteTool } from '../src/schema/book-route.ts';
import { routeMove, routePiece, routeStart, routeValid } from '../src/schema/book-route-moves.ts';
import { check, done } from './_check.ts';

const board = (map: RouteTool['map']) => RouteToolSchema.parse({ mode: 'route', instruction: '在图上试一试', map });
const places = ['松树', '亭子', '池塘', '石桥'];
const points: [number, number, string][] = [[120, 110, '甲'], [460, 260, '乙'], [740, 140, '丙']];
const face = board({ kind: 'face', places }), compass = board({ kind: 'compass', top: 3 });
const plan = board({ kind: 'plan', places }), homes = board({ kind: 'homes', center: '树洞', places });
const walk = board({ kind: 'walk', view: 'floor', points, crop: [120, 390, 920, 884] });
const join = board({ kind: 'join', points }), edges = board({ kind: 'edges', points, segments: [[0, 1], [2, 1]] });
const grid = { cols: 4, rows: 2 };
assert.ok(!RouteToolSchema.safeParse({ mode: 'route', instruction: '试一试', map: { kind: 'split', parts: 4 } }).success);
const split = board({ kind: 'split', parts: 4, grid }), cube = board({ kind: 'cube' });
function run(tool: RouteTool, ...inputs: number[][]) {
  let v = routeStart(tool);
  for (const input of inputs) {
    const previous = v.slice(), next = routeMove(tool, v, input);
    assert.deepEqual(v, previous);
    assert.ok(next && routeValid(tool, next));
    v = next;
  }
  return v;
}
for (const [t, trial] of [[face, [1]], [compass, [1]], [plan, [0, 0]], [homes, [0, 0]], [walk, [0]], [join, [0, 1]],
  [edges, [0]], [split, [0]], [cube, [0, 0]]] as const) {
  const start = routeStart(t);
  assert.notDeepEqual(run(t, [...trial]), start);
  for (const input of [[], [0, 1, 2, 3], [0.1], [NaN], [-2], [50, 0], [0, 50]]) {
    assert.equal(routeMove(t, start, input), undefined);
  }
  assert.equal(routeMove(t, [934], [...trial]), undefined);
  assert.equal(routeValid(t, [NaN]), false);
  assert.equal(RouteToolSchema.safeParse({ ...t, map: { ...t.map, solution: [1] } }).success, false);
}
check('各图均可从空白尝试，拒绝非法状态、越界操作和下发解答', true);

assert.deepEqual(run(face, [0, 1], [-1]), [3, -1]);
assert.deepEqual(run(compass, [1], [0, 2]), [0, 2]);
assert.deepEqual(run(compass, [1], [-1]), [3, -1]);
assert.deepEqual(run(cube, [0, 6], [0, 0], [-1]), [3, 6, 0]);
assert.deepEqual(run(cube, [0, 6], [0, 0], [-1], [0, 6]), [3, 0]);
assert.equal(routeValid(cube, [1, 2, 2]), false);
check('转身后伸出的手收回，方向牌按顺时针排列，框架转过后仍可取消同一个角', true);

const tour = run(plan, [0, 7], [1, 4], [7], [4], [7]);
assert.deepEqual([tour[4], tour[7], tour.slice(9)], [1, 0, [7, 4, 7]]);
assert.equal(routeMove(plan, tour, [7]), undefined);
assert.deepEqual(run(homes, [1, 3], [2, 1], [1, 1]), [-1, 1, -1, 2]);
assert.deepEqual(run(homes, [1, 3], [1, 3]), [-1, -1, -1, -1]);
assert.equal(routeValid(homes, [-1, 2, -1, 2]), false);
assert.deepEqual(run(walk, [1], [2], [0]), [1, 2, 0]);
assert.equal(routeValid(walk, [0, 1, 1]), false);
assert.equal(routeMove(walk, Array.from({ length: 48 }, (_, i) => i % 2), [0]), undefined);
check('地点可调换或取下，路线按实际点击顺序记，可原路返回', true);

assert.deepEqual(run(join, [2, 0], [1, 2], [0, 2]), [5]);
assert.equal(routeMove(join, [], [1, 1]), undefined);
assert.equal(routeValid(join, [6]), false);
assert.equal(routeValid(join, [2, 2]), false);
assert.deepEqual(run(edges, [1], [0], [1]), [0]);
assert.equal(routeMove(edges, [], [2]), undefined);
check('连线的两端不分先后，选边与取消保留次序，不能选不存在的边', true);

const cut = run(split, [1], [3], [5, 2, 0]);
assert.deepEqual(routePiece(cut.slice(3), 5, grid), { x: 0, y: 1, w: 2, h: 1 });
assert.deepEqual(cut, [5, 2, 0, 1, 3]);
assert.equal(routeMove(split, cut, [0, 3, 1]), undefined);
assert.deepEqual(routeMove(split, cut, [3]), [-1, 0, 0, 1]);
assert.deepEqual(routePiece([0, 1, 2, 3], 7, grid), { x: 3, y: 1, w: 1, h: 1 });
check('只平移完整拼块，不能超出蓝点图，换分法后不留下旧副本', true);

for (const map of [
  { kind: 'join', points: [...points, [120, 111, '丁']] },
  { kind: 'edges', points, segments: [[0, 1], [1, 0]] },
  { kind: 'edges', points, segments: [[0, 1], [1, 3]] },
  { kind: 'homes', places, center: places[0] },
  { kind: 'walk', view: 'floor', points, crop: [100, 180, 50, 200] },
]) assert.equal(RouteToolSchema.safeParse({ ...walk, map }).success, false);
check('起手图限制重叠点、重复边、缺失端点、重名与越界裁图', true);
done();
