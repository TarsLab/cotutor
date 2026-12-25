/**
 * 方位、车辆统计和养鸡鸭共用教具。这里只安排动作、图上坐标和当前进度。
 */
import { animalEntries } from './book-practice-combinations.ts';
import type { layout } from './book-lesson-layout.ts';
import type { PracticeMaterial } from './book-practice-source.ts';
import { carColumnOf, carSteps, homeRooms } from './book-practice-tables.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';

export const chickHome: Point = [465, 177];
const compass = swipe([732, 110], [732, 55]);
export const animalCard = (i: number): Point => [97, 55 + i * 77];
export function residents(m: PracticeMaterial['homes']) {
  const houses: Record<string, Point> = { 上: [465, 64], 下: [465, 290], 左: [279, 177], 右: [651, 177] };
  return homeRooms(m).map(r => ({ ...r, house: houses[r.side] }));
}

// 两种分法共用同一排布，点哪一辆和画哪一辆取同一个坐标。
export function carPositions(m: PracticeMaterial['cars']) {
  const cars = m.rows.flatMap((row, r) => row.map((kind, c) => ({
    kind, row: r, column: carColumnOf(m, kind), at: [
      366 + (c - (row.length - 1) / 2) * Math.min(150, 686 / row.length), 33 + 52 * r,
    ] as Point,
  })));
  const groups = m.headings.slice(1).map((_, k) => cars.filter(c => c.column === k));
  return { cars, groups, plain: groups[1][0], marked: groups[0] };
}
export const carColumn = (col: number, cols: number): Point => [34 + 732 * (col + .5) / cols, 246];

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
  const { cars, groups } = carPositions(m);
  const { total, compare, labels, amounts } = carSteps(m);
  const scan = swipe([749, 33], [749, cars.at(-1)!.at[1]]);
  const column = (k: number) => carColumn(k, m.headings.length);
  if (index === 0) {
    const n = m.rows[0].length;
    add('count', swipe(cars[0].at, cars[n - 1].at), n);
  } else if (index < total) {
    const group = cars.filter(c => c.kind === index - 1);
    for (const [i, car] of group.entries()) add('count', tap(...car.at), undefined, '，已经数了' + i + m.words.unit);
  } else if (index === total) {
    add('count', scan, m.rows.length);
  } else if (index === compare) {
    for (const group of groups) add('ready', tap(...group[0].at));
  } else if (index < amounts) {
    const k = index - labels, at = column(k);
    add('group', k === 0 ? tap(...at) : drag(groups[k - 1][0].at, at));
  } else if (index < amounts + groups.length - 1) add('count', scan);
  else add('group', swipe([column(1)[0], 303], [column(groups.length)[0], 303]));
  show();
}

function poultry(index: number, { add, show }: Board, m: PracticeMaterial['poultry']) {
  const { question, observe } = animalEntries(m)[index];
  if (question.kind === 'pose') {
    add('ready', tap(...pens[0]));
    add('group', swipe(...pens));
    show(3);
    return;
  }
  const product = question.kind === 'product';
  const { rows, point } = flock(m, product);
  const row = (r: number) => swipe(point(r, 0), point(r, rows[r] - 1));
  const down = swipe([102, point(0, 0)[1]], [102, point(rows.length - 1, 0)[1]]);
  if (observe) add('count', row(0), rows[0]);
  if (observe && !product) add('count', row(1));
  else add('group', down, product ? rows.length : undefined);
  show(observe ? 1 : 2);
}

export const situationActions = { homes, cars: vehicles, poultry };
