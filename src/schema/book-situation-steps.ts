/**
 * 方位、车辆统计和养鸡鸭共用教具。这里只安排动作、图上坐标和当前进度。
 */
import type { layout } from './book-lesson-layout.ts';
import type { PracticeMaterial } from './book-practice-source.ts';
import { homeRooms } from './book-practice.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';

export const chickHome: Point = [465, 177];
const compass = swipe([732, 110], [732, 55]);
export const animalCard = (i: number): Point => [97, 55 + i * 77];
export function residents(m: PracticeMaterial['homes']) {
  const houses: Record<string, Point> = { 上: [465, 64], 下: [465, 290], 左: [279, 177], 右: [651, 177] };
  return homeRooms(m).map(r => ({ ...r, house: houses[r.side] }));
}

// 两种分法共用同一排布，点哪一辆和画哪一辆取同一个坐标。
export function carPositions({ rows, kinds }: PracticeMaterial['cars']) {
  const cars = rows.flatMap((row, r) => row.map((kind, c) => ({
    kind, row: r, at: [row.length === 6 ? 64 + 115 * c + (r === 1 ? 28 : 0) :
      384 + (c - (row.length - 1) / 2) * 150, 33 + 52 * r] as Point,
  })));
  const hasSign = (k: number) => kinds[k].sign;
  return { cars, hasSign, plain: cars.find(c => !hasSign(c.kind))!, marked: cars.filter(c => hasSign(c.kind)) };
}
export const carColumn = (col: number): Point => [156 + 244 * col, 246];

export function flock(m: PracticeMaterial['poultry'], duck: boolean) {
  const rows: number[] = duck ? Array(m.duckKinds).fill(m.each) : m.chickens;
  const dx = Math.min(87, 448 / (Math.max(...rows) - 1));
  const point = (r: number, c: number): Point => [
    238 + dx * c, duck ? 63 + 212 * r / (rows.length - 1) : 97 + 144 * r,
  ];
  return { rows, point, scale: Math.min(1, dx / 74) };
}
export const pens: [Point, Point] = [[224, 167], [576, 167]];

type Board = ReturnType<typeof layout>;

function homes(index: number, { add, show }: Board, m: PracticeMaterial['homes']) {
  if (index === 0) add('ready', tap(...chickHome));
  else if (index === 1) add('ready', compass);
  else {
    const i = index - 2, { house } = residents(m)[i];
    add('move', drag(animalCard(i), house));
    add('swipe', swipe(chickHome, house));
  }
  show();
}

function vehicles(index: number, { add, show }: Board, m: PracticeMaterial['cars']) {
  const { cars, marked: [marked], plain } = carPositions(m);
  const { rows: carRows, kinds: carKinds } = m;
  const carScan = swipe([749, 33], [749, cars.at(-1)!.at[1]]);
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
    add('ready', tap(...plain.at));
  } else if (index <= 10) {
    const column = index - 8, at = carColumn(column);
    add('group', column === 0 ? tap(...at) : drag(column === 1 ? marked.at : plain.at, at));
  } else add('group', swipe([400, 303], [644, 303]));
  show();
}

function poultry(index: number, { add, show }: Board, m: PracticeMaterial['poultry']) {
  const { rows, point } = flock(m, index >= 2);
  const row = (r: number) => swipe(point(r, 0), point(r, rows[r] - 1));
  const down = swipe([102, point(0, 0)[1]], [102, point(rows.length - 1, 0)[1]]);
  if (index === 0) {
    add('count', row(0), rows[0]);
    add('count', row(1));
    show();
  } else if (index === 1) {
    add('group', down);
    show(2);
  } else if (index <= 3) {
    if (index === 2) add('count', row(0), rows[0]);
    add('group', down, rows.length);
    show(index === 2 ? 1 : 2);
  } else {
    add('ready', tap(...pens[0]));
    add('group', swipe(...pens));
    show(3);
  }
}

export const situationActions = { homes, cars: vehicles, poultry };
