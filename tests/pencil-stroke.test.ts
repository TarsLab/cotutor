/**
 * 原书和答卷的橡皮按屏幕半径判定。检查缩放、长线、快速横划和点按，
 * 以及未命中的原笔仍能和课堂保存的笔迹逐一对应。
 */
import assert from 'node:assert/strict';
import { ERASER_RADIUS, eraseStrokes } from '../src/ui/stage/pencil-stroke.ts';

const r = ERASER_RADIUS;
for (const [sx, sy] of [[1, 1], [2, 2], [.5, .25], [.25, 1.5]]) {
  const tip = (x: number, y: number) => ({ x: x / sx, y: y / sy, sx, sy });
  const point = (x: number, y: number): [number, number] => [x / sx, y / sy];
  const line = [point(100, 0), point(100, 200)];
  const parallel = [point(150, 0), point(150, 200)];
  const dot = [point(120, 300)];
  const ink = [line, parallel, dot];
  assert.equal(eraseStrokes(ink, tip(100 - r - 1, 50)), ink, '半径以外没有命中，不产生保存');
  assert.deepEqual(eraseStrokes(ink, tip(100 - r + 1, 50)), [parallel, dot]);
  assert.deepEqual(eraseStrokes(ink, tip(120, 300)), [line, parallel]);
  assert.deepEqual(eraseStrokes(ink, tip(180, 120), tip(10, 120)), [dot], '快速横扫同时擦两笔');
  assert.deepEqual(eraseStrokes(ink, tip(100, 260), tip(100, -60)), [parallel, dot], '重合的线段');
  assert.equal(eraseStrokes(ink, tip(140, 200 + r + 1), tip(5, 200 + r + 1)), ink);
  const kept = eraseStrokes(ink, tip(110, 130), tip(-10, 50));
  assert.equal(kept[0], parallel);
  assert.equal(kept[1], dot);
  assert.deepEqual(ink, [line, parallel, dot], '手势取消时能恢复整份原笔');
}
