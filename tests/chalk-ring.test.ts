/**
 * 课本页上孩子指的是哪一块、哪几个字、哪处图。数学、科学用两本测试书的文字层和规则出的分块;
 * 几道并排的题和作答区用手写的分块。每笔同时走孩子端和老师端,对照描线的框与给老师的原话。
 */
import { bookRegions, bookRing, bookRingLine, bookRingPage, bookSheets, bookZoneInk, type BookRingResult } from '../src/chalk/index.ts';
import { ruleZones } from '../src/memory/textbook-zones-rules.ts';
import { zonesKidPage, type BookIndex, type ZonePage } from '../src/schema/index.ts';
import { check, done } from './_check.ts';
import { mathIndexOf } from './_math-book.ts';
import { scienceIndexOf } from './_science-book.ts';

type Point = [number, number];
type Box = [number, number, number, number];
const math = mathIndexOf(), science = scienceIndexOf();
function fixture(index: BookIndex, n: number, zones = ruleZones(index).find((p) => p.page === n)!) {
  const page = index.pages.find((p) => p.n === n)!;
  const sh = bookSheets(index.pages).find((s) => s.n === n)!;
  const kid = bookRingPage(page, sh, zonesKidPage(zones)), teacher = bookRingPage(page, sh, zones);
  // 输入笔画按原纸上的位置写,所测的页前面还有别页。
  const point = ([x, y]: Point): Point => [x * sh.s, sh.top + y * sh.s];
  const scene = (pts: Point[]): Point[] => pts.map(point);
  function expect(name: string, pts: Point[], kind: BookRingResult['kind'], line = ''): BookRingResult {
    const stroke = scene(pts), result = bookRing(stroke, kid), other = bookRing(stroke, teacher);
    check(name + ' 两端认的一样', JSON.stringify(result) === JSON.stringify(other));
    check(name, result.kind === kind && bookRingLine(result) === line, JSON.stringify([result.kind, bookRingLine(result)]));
    console.log(`${name} → ${bookRingLine(result) || result.kind}`);
    return result;
  }
  return { expect, point, scene, regions: bookRegions([page], [sh], [zones]) };
}

function oval(x: number, y: number, rx: number, ry: number): Point[] {
  return Array.from({ length: 65 }, (_, i) => {
    const angle = 2 * Math.PI * i / 64;
    return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
  });
}
const rect = ([l, t, r, b]: Box): Point[] => [[l, t], [r, t], [r, b], [l, b], [l, t]];
// 起笔从左边进,末段向上穿过第一段。两头相隔超过 40 场景点,交点正好是框的左上角。
const crossed = ([l, t, r, b]: Box): Point[] => [[l - 45, t], [l + 20, t], [r, t], [r, b], [(r + l) / 2, b], [l, b], [l, t - 40]];

const m = fixture(math, 6), s = fixture(science, 3);
m.expect('整道题', oval(171, 514, 116, 13), 'blocks', '圈了「练一练第 2 题」(整块)');
m.expect('外层连同两道小题', rect([60, 381, 283, 524]), 'blocks', '圈了「练一练」(整块)');
const formula = m.expect('例题里的算式', oval(201, 279, 31, 15), 'words', '在「例 2」里圈了「5×1=5」');
check('算式的描线只包住它的五个字', formula.kind === 'words' && formula.segs.length === 1 &&
  formula.segs[0].box.every((v, i) => Math.abs(v - [...m.point([179, 270.92]), ...m.point([223, 286.92])][i]) < 0.06));
m.expect('一个数字', oval(183.4, 279, 7, 11), 'words', '在「例 2」里圈了「5」');
s.expect('科学插图', oval(382, 586, 34, 28), 'figure', '在「探索与实践 1」里圈了一块图,圈里没有字(看图)');
const twoLines = s.expect('同一段里的两行字', rect([100, 507, 129, 566]), 'words', '在「第 3 段」里圈了「准备 / 有东」');
check('跨行的字各描一个框', twoLines.kind === 'words' && twoLines.segs.length === 2 && twoLines.segs[0].box[3] < twoLines.segs[1].box[1]);
s.expect('页边', oval(20, 390, 14, 30), 'margin');
m.expect('没合拢的半圈', oval(201, 279, 31, 15).slice(0, 33), 'open');
m.expect('太小的一圈', oval(183.4, 279, 5, 5), 'tiny');
const cross = m.expect('收笔交叉', crossed([60, 503, 283, 524]), 'blocks', '圈了「练一练第 2 题」(整块)');
check('截掉交点外的两截笔迹', cross.kind === 'blocks' && cross.poly.length === 6 &&
  cross.box.every((v, i) => Math.abs(v - [...m.point([60, 503]), ...m.point([283, 524])][i]) < 0.001));

// 绕过起笔方向时,线段从起点外侧擦过。圈口在两个笔点之间,抬笔处远在圈外。
const around: Point[] = [[0, -17], [-20, -13], [-24, 4], [-18, 18], [0, 22], [18, 18], [24, 4], [21, -9]];
const overrun: Point[] = [...around, [9, -20], [-10, -24], [-25, -28]];
const inFigure = (pts: Point[], direction = 1): Point[] => pts.map(([x, y]) => [382 + x * direction, 586 + y]);
for (const direction of [1, -1]) {
  const stroke = inFigure(overrun, direction);
  const swept = s.expect((direction === 1 ? '逆时针' : '顺时针') + '扫满且圈口靠近', stroke, 'figure', '在「探索与实践 1」里圈了一块图,圈里没有字(看图)');
  const end = swept.kind === 'figure' && swept.poly.at(-1);
  const [before, after] = s.scene(stroke.slice(-3, -1));
  check('满一圈时截在线段中间,去掉圈外的笔尾', swept.kind === 'figure' && swept.poly.length === overrun.length - 1 &&
    !!end && end[1] < before[1] && end[1] > after[1] && swept.box[1] === end[1]);
}
s.expect('扫满但圈口隔得远的螺旋', inFigure([...around, [9, -37], [-10, -42], [-25, -46]]), 'open');
const retraced: Point[] = Array.from({ length: 49 }, (_, i) => {
  const half = i / 16, angle = Math.PI * (1 - Math.abs(half % 2 - 1)), r = 14 + i / 4;
  return [r * Math.cos(angle), r * Math.sin(angle)];
});
s.expect('半圈来回描三趟', inFigure(retraced), 'open');

// 给样书中的算式单独分个小块。大圈顺便圈住它时,这小块只占一角。
const exampleZones = ruleZones(math).find((zp) => zp.page === 6)!;
exampleZones.zones.find((z) => z.label === '例 2')!.children = [
  { id: '5-2.1', kind: 'sub', label: '5×1=5', box: [342, 367, 428, 390] },
];
fixture(math, 6, exampleZones).expect('图里带一点字', rect([145, 198, 239, 289]), 'figure', '在「例 2」里圈了一块图,圈里有「5×1=5」(看图)');

// 并排四道独立的小题,圈过几块就按页上先后说。
const four: ZonePage = { page: 6, zones: Array.from({ length: 4 }, (_, i) => ({
  id: String(i + 1), kind: 'problem', label: `第 ${i + 1} 题`, box: [100 + i * 200, 200, 296 + i * 200, 320],
})), regions: [
  { id: 'c', label: '圈积木', kind: 'circle', box: [10, 400, 480, 800] },
  { id: 'd', label: '画图', kind: 'draw', box: [500, 400, 990, 800] },
  { id: 'w', label: '填空', kind: 'write', box: [100, 200, 295, 320] },
] };
const f = fixture(math, 6, four);
f.expect('两道题', rect([52, 147, 259, 236]), 'blocks', '圈了「第 1 题」「第 2 题」(整块)');
f.expect('一大片', rect([52, 147, 468, 236]), 'many', '圈了一大片:「第 1 题」「第 2 题」「第 3 题」等 4 块');
f.expect('填空处指整题', rect([53, 148, 152, 234]), 'blocks', '圈了「第 1 题」(整块)');
const answer = crossed([100, 410, 154, 455]);
f.expect('圈选作答区', answer, 'answer');
f.expect('画图作答区', oval(340, 400, 24, 16), 'answer');
const objects = [[120, 432], [87, 400]].map(([x, y]) => ({
  label: '积木', c: f.point([x, y]), box: [...f.point([x - 2, y - 2]), ...f.point([x + 2, y + 2])] as Box,
}));
const ink = bookZoneInk([{ ...f.regions[0], objects }], [f.scene(answer)]);
check('数答题的圈:收过头仍算一圈,只数截出的圈里的积木', ink[0] === '在「圈积木」圈了 1 圈,各围住 1 个积木(写成什么样看图)', ink.join());
console.log('作答区收笔交叉 → ' + ink[0]);
const sweptAnswer: Point[] = overrun.map(([x, y]) => [120 + x, 432 + y]);
f.expect('作答区里扫满且圈口靠近', sweptAnswer, 'answer');
const sweptInk = bookZoneInk([{ ...f.regions[0], objects }], [f.scene(sweptAnswer)]);
check('作答区同样按截出的一圈数积木', sweptInk[0] === ink[0], sweptInk.join());
// 英语册「Listen and circle」:一排名字只圈一个,说圈住的是谁,不拿第一个物件的名字当「几个什么」
const names = objects.map((o, i) => ({ ...o, label: i === 0 ? 'Suzy' : 'Stella' }));
const nameInk = bookZoneInk([{ ...f.regions[0], objects: names }], [f.scene(answer)]);
check('物件不同名:说圈住了哪个', nameInk[0] === '在「圈积木」圈了 1 圈,围住 Suzy(写成什么样看图)', nameInk.join());
const twoInk = bookZoneInk([{ ...f.regions[0], objects: names }], [f.scene(answer), f.scene(sweptAnswer)]);
check('物件不同名、圈了两圈:一圈一句', twoInk[0] === '在「圈积木」圈了 2 圈:第 1 圈围住 Suzy,第 2 圈围住 Suzy(写成什么样看图)', twoInk.join());
done();
