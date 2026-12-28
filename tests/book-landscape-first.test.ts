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
import { starPass } from '../src/ui/stage/moonboat-background.ts';
import { animalPath } from '../src/ui/stage/snowprints-background.ts';
import { hillsAfterRain } from '../src/ui/stage/rainpair-background.ts';
import { seasons } from '../src/ui/stage/seasonwheel-background.ts';
import { answerTails } from '../src/ui/stage/tails-background.ts';
import { coupleView } from '../src/ui/stage/couplets-background.ts';
import { planting } from '../src/ui/stage/groves-background.ts';
import { skySteps } from '../src/ui/stage/dayarc-background.ts';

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

// 一上第二批。
const snow = { width: 746, height: 2120,
  flakes: .093, white: .169, arrive: .238, chick: .326, pup: .423, duck: .513,
  foal: .609, trail: .724, burrow: .848, sleep: .956 } as const;
const hills = { width: 745, height: 1059,
  cloud: .067, fall: .156, speak: .247, meadow: .382, dry: .53, land: .613,
  richer: .739, shoot: .827, bloom: .915, green: .976 } as const;
const four = { width: 981, height: 702,
  soil: .057, bud: .14, bird: .215, lily: .322, frog: .413, rice: .533,
  bow: .626, frost: .745, belly: .829, winter: .958 } as const;
const quiz = { width: 651, height: 568,
  first: .055, ask: .221, long: .319, short: .411, umbrella: .508, next: .604,
  choice: .711, curve: .783, flat: .861, fan: .961 } as const;
const pairs = { width: 746, height: 364,
  mist: .059, rain: .208, wind: .344, flower: .466, voice: .618, lake: .769,
  willow: .928 } as const;
const trees = { width: 747, height: 805,
  light: .083, field: .172, one: .281, two: .374, three: .462, pair: .552,
  grove: .642, alone: .778, together: .884, gold: .953 } as const;
const summit = { width: 746, height: 1060,
  sky: .091, count: .242, five: .373, earth: .558, sun: .707, moon: .932 } as const;
assert.ok(starPass(.6,1).scale > starPass(.6,5).scale);
assert.equal(starPass(1,.905).light, 0);
assert.equal(starPass(1,6).light, 1);
for (const [i,d] of [snow.chick,snow.pup,snow.duck,snow.foal].entries()) {
  const tracks = [0,1,2,3].map(j => animalPath(snow,d,j).count);
  assert.deepEqual(tracks, tracks.map((_,j) => j<=i?4:0));
}
assert.equal(hillsAfterRain(hills,hills.meadow).large,0);
assert.ok(hillsAfterRain(hills,hills.dry).small > hillsAfterRain(hills,hills.dry).large);
assert.equal(hillsAfterRain(hills,hills.richer).red,1);
assert.equal(hillsAfterRain(hills,hills.richer).sprout,0);
assert.equal(hillsAfterRain(hills,hills.shoot).flowers,0);
assert.equal(hillsAfterRain(hills,1).blades,1);
assert.equal(seasons(four,four.bud).tip,1);
assert.equal(seasons(four,four.lily).round,1);
assert.equal(seasons(four,four.bow).bow,1);
assert.equal(seasons(four,four.bow).belly,0);
assert.equal(seasons(four,four.belly).belly,1);
for (const d of [quiz.first,quiz.ask,quiz.next,quiz.choice])
  assert.ok(answerTails(quiz,d).every(k => k === 0), '三次猜问都不能提前揭晓');
for (const [i,d] of [quiz.long,quiz.short,quiz.umbrella,quiz.curve,quiz.flat,quiz.fan].entries())
  assert.deepEqual(answerTails(quiz,d),[0,0,0,0,0,0].map((_,j)=>Number(i===j)));
assert.equal(coupleView(pairs,pairs.rain).rain,1);
assert.equal(coupleView(pairs,pairs.wind).snow,1);
assert.equal(coupleView(pairs,pairs.wind).rain,0);
assert.equal(coupleView(pairs,pairs.flower).snow,0);
assert.deepEqual([trees.one,trees.pair,trees.grove,trees.alone,trees.together].map(d => {
  const {pair,third}=planting(trees,d);
  return 1+pair+third;
}),[1,2,3,1,3]);
assert.deepEqual(planting(trees,trees.two).friends,[1,1,0]);
assert.deepEqual(planting(trees,trees.three).friends,[1,1,1]);
assert.equal(skySteps(summit,summit.sun).sun,1);
assert.equal(skySteps(summit,summit.moon).moon,1);
assert.deepEqual(skySteps(summit,summit.five).terrain,[1,1,1,1,1]);
for(let i=0;i<=1000;i++){
  const {sun,moon,terrain}=skySteps(summit,i/1000);
  assert.ok(sun<.12||moon<.12);
  assert.ok(terrain.every((v,j)=>!j||v<=terrain[j-1]));
}
