/**
 * 一年级原页动景的观察题。同时约束正放、倒拖时的空间关系，和屏幕比例、画笔帧率无关。
 * 端点取自本册讲稿，孩子反复来回滑到同一位置时应能看到同一件事。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { waterInJar } from '../src/ui/stage/pebbles-background.ts';
import { minnow } from '../src/ui/stage/lotusfish-background.ts';
import { shadowOnPath } from '../src/ui/stage/sunshadow-background.ts';
import { flockShape } from '../src/ui/stage/gooseline-background.ts';

const jar = { width: 322 as const, height: 498 as const, find: .107, reach: .215, short: .345, think: .421, choose: .493, lift: .541,
  first: .626, second: .718, third: .81, high: .869, drink: .956 };
assert.deepEqual([0, jar.lift, jar.first, jar.second, jar.third, 1].map(d => waterInJar(jar,d).level),
  [337,337,306,275,244,244]);
let last = 337;
for (let i = 0; i <= 1000; i++) {
  const { level, drops } = waterInJar(jar,i/1000);
  assert.ok(level <= last && level >= 244, '石子投入，水面只能升高');
  last = level;
  for (const [j, q] of drops.entries()) {
    if (q.y < 337 - j*31 - 14 || !q.fall) assert.equal(q.wet, 0, '甩到空中时不能提前涨水');
    if (q.wet > 0) assert.ok(Math.abs(q.x-111) <= 10);
  }
}

const pond = { width: 746 as const, height: 1001 as const, inlet: .111, cluster: .216, under: .338, east: .442, west: .606, south: .743, north: .904, rest: .978 };
const [e,w,s,n] = [pond.east,pond.west,pond.south,pond.north].map(d => minnow(pond,d));
assert.ok(e.x > 180 && w.x < -180 && s.y > 145 && n.y < -145);
assert.ok(Math.abs(e.y-w.y) < 1 && Math.abs(s.x-n.x) < 1);
assert.deepEqual(minnow(pond,pond.east),e);

const court = { width: 336 as const, height: 691 as const, sun: .077, front: .154, back: .332, follow: .429, left: .613, right: .775, walk: .878, rest: .962 };
const [front, back, left, right] = [court.front,court.back,court.left,court.right].map(d => shadowOnPath(court,d));
assert.ok(front.dx < 0 && front.dy < 0 && back.dx > 0 && back.dy > 0);
assert.ok(left.dx < 0 && left.dy > 0 && right.dx > 0 && right.dy < 0);
assert.equal(front.across, 0);
assert.equal(left.across, 1);

const sky = { width: 747 as const, height: 842 as const, chill: .095, yellow: .169, fall: .251, look: .363, sky: .446, south: .55, wedge: .647, row: .808, far: .949 };
const flight = (d:number) => Array.from({length:9}, (_,i) => flockShape(sky,d,i));
const wedge = flight(sky.wedge), row = flight(sky.row);
for (let i = 0; i < 9; i++) {
  assert.equal(wedge[i].y, wedge[8-i].y);
  assert.ok(i === 4 || wedge[i].y > wedge[4].y);
  assert.equal(row[i].y, row[4].y);
  assert.equal(row[i].x, wedge[i].x);
  assert.ok(flight(sky.far)[i].size < row[i].size);
}
