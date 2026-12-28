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
import { lotusView } from '../src/ui/stage/lotusleaf-background.ts';
import { signsBeforeRain } from '../src/ui/stage/stormsigns-background.ts';
import { boatPath, lilyGap } from '../src/ui/stage/duckweed-background.ts';
import { neighbor } from '../src/ui/stage/magpies-background.ts';
import { tipView } from '../src/ui/stage/budtip-background.ts';
import { seaTrips } from '../src/ui/stage/sandfoam-background.ts';
import { yardView } from '../src/ui/stage/insectyard-background.ts';
import { nightWalk } from '../src/ui/stage/fireflywalk-background.ts';
import { lookUp } from '../src/ui/stage/moonlight-background.ts';
import { hands } from '../src/ui/stage/monkeytrail-background.ts';
import { twoSplashes } from '../src/ui/stage/papaya-background.ts';
import { tailsInUse } from '../src/ui/stage/gecko-background.ts';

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

// 一下第一批。
const pads = { width: 715, height: 1436,
  pond: .047, green: .103, cradle: .194, pearl: .269, landing: .39, wings: .493,
  stage: .626, song: .692, umbrella: .8, dive: .894, splash: .965 } as const;
const storm = { width: 1364, height: 1486,
  dark: .055, bend: .102, skim: .155, low: .207, wet: .281, catch: .346,
  pool: .386, surface: .446, air: .538, leave: .6, ant: .655, carry: .748, run: .829, thunder: .884, rain: .949, downpour: .982 } as const;
const path = { width: 726, height: 643,
  bank: .089, pole: .25, white: .443, turn: .58, reveal: .729, parted: .911,
  wake: .984 } as const;
const birds = { width: 609, height: 571,
  tree: .093, nest: .153, solo: .203, lone: .276, grow: .38, branch: .462,
  answer: .536, day: .642, fly: .731, dusk: .788, home: .874, sleep: .934, happy: .975 } as const;
assert.equal(lotusView(pads,pads.cradle).perched,0);
assert.equal(lotusView(pads,pads.landing).perched,1);
assert.equal(lotusView(pads,pads.wings).open,1);
assert.equal(lotusView(pads,pads.wings).frog,0);
assert.equal(lotusView(pads,pads.stage).frog,1);
assert.ok(lotusView(pads,pads.song).song > .9);
assert.ok(lotusView(pads,pads.song).face > 0 && lotusView(pads,pads.dive).under);
assert.equal(signsBeforeRain(storm,storm.low).first,1);
assert.equal(signsBeforeRain(storm,storm.low).second,0);
assert.equal(signsBeforeRain(storm,storm.air).second,1);
assert.equal(signsBeforeRain(storm,storm.air).third,0);
assert.equal(signsBeforeRain(storm,storm.carry).third,1);
assert.equal(signsBeforeRain(storm,storm.thunder).rain,0);
assert.equal(signsBeforeRain(storm,storm.downpour).rain,1);
assert.equal(boatPath(path,path.pole).pick,0);
assert.equal(boatPath(path,path.white).pick,1);
const groupAt = (d:number) => [0,1,2,3,4].map(j=>neighbor(birds,d,j));
assert.deepEqual(groupAt(birds.lone).map(q=>q.tree),[1,0,0,0,0]);
assert.deepEqual(groupAt(birds.lone).map(q=>q.nest),[1,0,0,0,0]);
assert.deepEqual(groupAt(birds.lone).map(q=>q.bird),[1,0,0,0,0]);
assert.ok(groupAt(birds.day).every(q=>q.nest===1&&q.bird===1&&q.air===0));
assert.ok(groupAt(birds.fly+.025).every(q=>q.air===1));
assert.ok(groupAt(birds.sleep).every(q=>q.home===1&&q.air===0&&q.eye===0));
for(let i=0;i<=1000;i++) {
  const d=i/1000, {push}=boatPath(path,d);
  assert.ok(push >= boatPath(path,d-.001).push);
  assert.equal(lilyGap(push+.2,push),0,'船头尚未到达');
  if(push>.26)assert.ok(lilyGap(push-.25,push)>.8,'船后应留着水路');
  if(d<=storm.thunder)assert.equal(signsBeforeRain(storm,d).rain,0);
  assert.ok(groupAt(d).every(q=>q.tree>=q.nest&&q.nest>=q.bird&&q.out>=q.home));
}

// 一下第二批。
const bud = { width: 718, height: 672,
  pool: .086, spring: .234, ripple: .312, shade: .451, tube: .587, tip: .703,
  hover: .773, feet: .871, rest: .946 } as const;
const shore = { width: 1434, height: 1017,
  shore: .044, tiptoe: .179, tickle: .265, laugh: .348, retreat: .424, again: .552,
  shell: .659, shrimp: .722, basket: .808, out: .879, back: .968 } as const;
const insects = { width: 716, height: 1016,
  high: .066, skim: .183, flowers: .328, dig: .437, burrow: .492, row: .649,
  pond: .752, tail: .811, thread: .877, web: .966 } as const;
const walk = { width: 960, height: 738,
  room: .059, hush: .214, window: .386, path: .537, field: .666, smile: .723,
  night: .807, nest: .929, sleep: .972 } as const;
const light = { width: 469, height: 586,
  room: .074, light: .268, frost: .457, raise: .557, moon: .694, lower: .797,
  home: .961 } as const;
const trail = { width: 965, height: 668,
  path: .043, corn: .117, break: .184, shoulder: .234, peach: .304, toss: .396,
  pick: .453, melon: .556, drop: .61, hold: .688, hop: .751, smash: .789, chase: .838, gone: .9, empty: .967 } as const;
const fruit = { width: 1003, height: 928,
  ripe: .059, fall: .094, plop: .113, startle: .149, run: .185, monkey: .269,
  others: .393, herd: .464, elephant: .522, stop: .557, ask: .648, listen: .742, lake: .815, again: .876, splash: .889, smile: .97 } as const;
const gecko = { width: 1091, height: 1290,
  wall: .04, bite: .071, break: .108, lost: .147, bank: .216, fish: .264,
  paddle: .353, tree: .402, ox: .447, fly: .551, roof: .597, swallow: .645, steer: .742, sad: .791, mother: .855, turn: .914, tail: .966 } as const;
assert.equal(tipView(bud,bud.tip).touch,0);
assert.equal(tipView(bud,bud.feet).touch,1);
assert.equal(tipView(bud,bud.feet).near,1);
assert.equal(seaTrips(shore,shore.tickle).first,1);
assert.equal(seaTrips(shore,shore.retreat).tide,0);
assert.equal(seaTrips(shore,shore.again).second,1);
assert.equal(seaTrips(shore,shore.again).shell,0);
assert.equal(seaTrips(shore,shore.shell).shrimp,0);
assert.equal(seaTrips(shore,shore.basket).shrimp,1);
assert.equal(yardView(insects,insects.flowers).hide,1);
assert.equal(yardView(insects,insects.flowers).worm,0);
assert.equal(yardView(insects,insects.burrow).worm,1);
assert.equal(yardView(insects,insects.row).ants,1);
assert.equal(yardView(insects,insects.tail).swim,1);
assert.equal(yardView(insects,insects.tail).web,0);
assert.equal(yardView(insects,insects.web).web,1);
assert.equal(nightWalk(walk,walk.window).out,0);
assert.equal(nightWalk(walk,walk.path).out,1);
assert.equal(nightWalk(walk,walk.smile).turn,0);
assert.equal(nightWalk(walk,walk.sleep).rest,1);
assert.deepEqual([light.light,light.frost,light.moon,light.home].map(d=>lookUp(light,d).up),[0,0,1,0]);
assert.deepEqual(hands(trail,trail.shoulder).load,[1,0,0]);
assert.deepEqual(hands(trail,trail.pick).load,[0,1,0]);
assert.deepEqual(hands(trail,trail.hold).load,[0,0,1]);
for (const d of [trail.toss,trail.drop,trail.smash,trail.empty])
  assert.deepEqual(hands(trail,d).load,[0,0,0]);
assert.equal(twoSplashes(fruit,fruit.plop).first,1);
assert.equal(twoSplashes(fruit,fruit.stop).halt,1);
assert.equal(twoSplashes(fruit,fruit.lake).two,0);
assert.equal(twoSplashes(fruit,fruit.splash).second,1);
assert.equal(tailsInUse(gecko,gecko.bite).free,0);
assert.equal(tailsInUse(gecko,gecko.break).free,1);
assert.equal(tailsInUse(gecko,gecko.paddle).paddle,1);
assert.equal(tailsInUse(gecko,gecko.fly).flies,1);
assert.equal(tailsInUse(gecko,gecko.steer).turn,1);
assert.equal(tailsInUse(gecko,gecko.turn).look,1);
assert.equal(tailsInUse(gecko,gecko.tail).tail,1);
for(let j=0;j<=1000;j++){
  const d=j/1000;
  assert.ok(hands(trail,d).load.filter(v=>v>0).length<=1);
  const {enter,first,second,one,two}=twoSplashes(fruit,d);
  assert.ok(enter.every((k,j)=>!j||k<=enter[j-1]));
  assert.ok((first===0||one===1)&&(second===0||two===1));
  if(d<=gecko.turn)assert.equal(tailsInUse(gecko,d).tail,0);
}
