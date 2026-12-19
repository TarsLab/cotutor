/**
 * 方向和几何教具用合成图验证孩子操作、老师读图和回放使用同一套位置编号。
 * 特别检查转身、换房及转动框架后，原有标记和孩子刚才做的动作还能分清。
 */
import assert from 'node:assert/strict';
import { RouteToolSchema, type RouteTool } from '../src/schema/book-route.ts';
import { routeMove, routePiece, routeStart, routeTrial, routeTurnDelta, routeValid, routeWords } from '../src/schema/book-route-moves.ts';
import { check, done } from './_check.ts';

const board = (map: RouteTool['map']) => RouteToolSchema.parse({ mode: 'route', instruction: '在图上试一试', map });
const places = ['松树', '亭子', '池塘', '石桥'];
const points: [number, number, string][] = [[120, 110, '甲'], [460, 260, '乙'], [740, 140, '丙']];
const face = board({ kind: 'face', places }), compass = board({ kind: 'compass', top: 3 });
const plan = board({ kind: 'plan', places }), homes = board({ kind: 'homes', center: '树洞', places });
const walk = board({ kind: 'walk', view: 'floor', points, crop: [120, 390, 920, 884] });
const join = board({ kind: 'join', points }), edges = board({ kind: 'edges', points, segments: [[0, 1], [2, 1]] });
const split = board({ kind: 'split', parts: 4 }), cube = board({ kind: 'cube' });
function run(tool: RouteTool, ...inputs: number[][]) {
  let v = routeStart(tool);
  for (const input of inputs) {
    const previous = v.slice(), next = routeMove(tool, v, input);
    assert.deepEqual(v, previous);
    assert.ok(next && routeValid(tool, next) && routeWords(tool, next, input));
    v = next;
  }
  return v;
}
for (const t of [face, compass, plan, homes, walk, join, edges, split, cube]) {
  const start = routeStart(t);
  const trial = routeTrial(t);
  assert.notDeepEqual(run(t, trial), start);
  for (const input of [[], [0, 1, 2, 3], [0.1], [NaN], [-2], [50, 0], [0, 50]]) {
    assert.equal(routeMove(t, start, input), undefined);
  }
  assert.equal(routeMove(t, [934], trial), undefined);
  assert.equal(routeValid(t, [NaN]), false);
  assert.equal(routeWords(t, [934]), '');
  assert.equal(RouteToolSchema.safeParse({ ...t, map: { ...t.map, solution: [1] } }).success, false);
}
check('各图均可从空白尝试，拒绝非法状态、越界操作和下发解答', true);

for (const top of [0, 1, 2, 3]) {
  const card = board({ kind: 'compass', top });
  const left = [routeTurnDelta(card, -1)], right = [routeTurnDelta(card, 1)];
  assert.deepEqual(left, [1]);
  assert.deepEqual(right, [-1]);
  assert.equal(routeWords(card, run(card, left), left), '左转四分之一圈，上边是' + '东南西北'[top]);
  assert.equal(routeWords(card, run(card, right), right), '右转四分之一圈，上边是' + '西北东南'[top]);
  assert.deepEqual(run(card, left, right), routeStart(card));
}
const east = board({ kind: 'compass', top: 1 });
assert.equal(routeWords(east, run(east, [1], [0, 3])), '上边是南，指着左边的东');
assert.equal(routeWords(east, run(east, [1], [0, 3], [0, 1])), '上边是南，指着右边的西');
check('方向牌左右转时上边的字与老师读到的转向一致，东在上方的牌左转后东在左、西在右', true);

const faceLeft = [routeTurnDelta(face, -1)], faceRight = [routeTurnDelta(face, 1)];
assert.equal(routeWords(face, run(face, faceLeft), faceLeft), '左转四分之一圈，面朝石桥');
assert.equal(routeWords(face, run(face, faceRight), faceRight), '右转四分之一圈，面朝亭子');
assert.match(routeWords(face, run(face, [1], [0, 0])), /面朝亭子，伸出左手，指向松树/);
assert.match(routeWords(face, run(face, [-1], [0, 1])), /面朝石桥，伸出右手，指向松树/);
assert.deepEqual(run(face, [0, 1], [-1]), [3, -1]);
assert.match(routeWords(compass, run(compass, [1], [0, 2])), /上边是北，指着下边的南/);
assert.deepEqual(run(compass, [1], [-1]), [3, -1]);
assert.deepEqual(run(cube, [0, 6], [0, 0], [-1]), [3, 6, 0]);
assert.deepEqual(run(cube, [0, 6], [0, 0], [-1], [0, 6]), [3, 0]);
assert.equal(routeValid(cube, [1, 2, 2]), false);
check('转身按人的左右，方向牌按顺时针排列，框架转过后仍可取消同一个角', true);

const tour = run(plan, [0, 7], [1, 4], [7], [4], [7]);
assert.match(routeWords(plan, tour), /亭子在中央、松树在下中/);
assert.match(routeWords(plan, tour), /松树 → 亭子 → 松树/);
assert.equal(routeMove(plan, tour, [7]), undefined);
assert.deepEqual(run(homes, [1, 3], [2, 1], [1, 1]), [-1, 1, -1, 2]);
assert.deepEqual(run(homes, [1, 3], [1, 3]), [-1, -1, -1, -1]);
assert.equal(routeValid(homes, [-1, 2, -1, 2]), false);
assert.match(routeWords(walk, run(walk, [1], [2], [0])), /乙 → 丙 → 甲/);
assert.equal(routeValid(walk, [0, 1, 1]), false);
assert.equal(routeMove(walk, Array.from({ length: 48 }, (_, i) => i % 2), [0]), undefined);
check('地点可调换或取下，路线按实际点击顺序记，可原路返回', true);

assert.deepEqual(run(join, [2, 0], [1, 2], [0, 2]), [5]);
assert.equal(routeMove(join, [], [1, 1]), undefined);
assert.equal(routeValid(join, [6]), false);
assert.equal(routeValid(join, [2, 2]), false);
assert.deepEqual(run(edges, [1], [0], [1]), [0]);
assert.match(routeWords(edges, [0], [1]), /取消丙到乙，共1条（甲到乙）/);
assert.equal(routeMove(edges, [], [2]), undefined);
check('连线的两端不分先后，选边与取消保留次序，不能选不存在的边', true);

const cut = run(split, [1], [3], [5, 2, 0]);
assert.deepEqual(routePiece(cut.slice(3), 5), { x: 0, y: 1, w: 2, h: 1 });
assert.match(routeWords(split, cut), /2列1行小块叠到第3列第1行/);
assert.equal(routeMove(split, cut, [0, 3, 1]), undefined);
assert.deepEqual(routeMove(split, cut, [3]), [-1, 0, 0, 1]);
assert.deepEqual(routePiece([0, 1, 2, 3], 7), { x: 3, y: 1, w: 1, h: 1 });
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
