/**
 * 方位、车辆统计和养鸡鸭共用教具。这里只安排动作、图上坐标和当前进度。
 */
import type { layout } from './book-lesson-layout.ts';
import { carRows } from './book-practice.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';

export const chickHome: Point = [465, 177];
const compass = swipe([732, 110], [732, 55]);
export const animalCard = (i: number): Point => [97, 55 + i * 77];
export const residents = [
  { name: '小兔', side: '上', direction: '北', house: [465, 64] },
  { name: '小羊', side: '下', direction: '南', house: [465, 290] },
  { name: '小猫', side: '左', direction: '西', house: [279, 177] },
  { name: '小狗', side: '右', direction: '东', house: [651, 177] },
] satisfies { name: string; side: string; direction: string; house: Point }[];

// 同一辆车在两种分法中留在原位。车顶有牌的只有表头第三种。
export const cars = carRows.flatMap((row, r) => row.map((kind, c) => ({
  kind, row: r, at: [row.length === 3 ? 234 + c * 150 : 64 + 115 * c + (r === 1 ? 28 : 0), 33 + r * 52] as Point,
})));
export const carKinds = ['红色货车', '蓝紫色小车', '有小牌子的车', '青绿色小车', '浅蓝色客车'];
export const hasSign = (kind: number) => kind === 2;
export const carHeadings = ['车顶', '有小牌子', '没有小牌子'];
export const carColumn = (col: number): Point => [156 + 244 * col, 246];
export const carScan = swipe([749, 33], [749, 189]);

export const flockAt = (duck: boolean, row: number, col: number): Point => [
  238 + 87 * col, duck ? 63 + 106 * row : 97 + 144 * row,
];
export const pens: [Point, Point] = [[224, 167], [576, 167]];

type Board = ReturnType<typeof layout>;

function homes(index: number, { add, show }: Board) {
  if (index === 0) add('ready', tap(...chickHome));
  else if (index === 1) add('ready', compass);
  else {
    const i = index - 2, { house } = residents[i];
    add('move', drag(animalCard(i), house));
    add('swipe', swipe(chickHome, house));
  }
  show();
}

function vehicles(index: number, { add, show }: Board) {
  const marked = cars.find(c => hasSign(c.kind))!;
  if (index === 0) {
    const n = carRows[0].length;
    add('count', swipe(cars[0].at, cars[n - 1].at), n);
  } else if (index <= carKinds.length) {
    const group = cars.filter(c => c.kind === index - 1);
    for (const [i, car] of group.entries()) add('count', tap(...car.at), undefined, '，已经数了' + i + '辆');
  } else if (index === 6 || index === 11) {
    add('count', carScan, index === 6 ? carRows.length : undefined);
  } else if (index === 7) {
    add('ready', tap(...marked.at));
    add('ready', tap(...cars[0].at));
  } else if (index <= 10) {
    const column = index - 8, at = carColumn(column);
    add('group', column === 0 ? tap(...at) : drag(column === 1 ? marked.at : cars[0].at, at));
  } else add('group', swipe([400, 303], [644, 303]));
  show();
}

function poultry(index: number, { add, show }: Board) {
  const row = (duck: boolean, r: number, n: number) => swipe(flockAt(duck, r, 0), flockAt(duck, r, n - 1));
  if (index === 0) {
    add('count', row(false, 0, 3), 3);
    add('count', row(false, 1, 6));
    show();
  } else if (index === 1) {
    add('group', swipe([102, 97], [102, 241]));
    show(2);
  } else if (index <= 3) {
    if (index === 2) add('count', row(true, 0, 6), 6);
    add('group', swipe([102, 63], [102, 275]), 3);
    show(index === 2 ? 1 : 2);
  } else {
    add('ready', tap(...pens[0]));
    add('group', swipe(...pens));
    show(3);
  }
}

export const situationActions = { homes, cars: vehicles, poultry };
