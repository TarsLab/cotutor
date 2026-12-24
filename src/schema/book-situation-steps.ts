/**
 * 方位、车辆统计和养鸡鸭共用教具。这里只安排动作、图上坐标和当前进度。
 * 第 36 版及更早的包没有逐题分句，冻结当时的文字以兼容回看。新讲词随题稿交付。
 */
import type { LessonFrame } from './book-lesson-steps.ts';
import { carRows } from './book-practice.ts';
import { drag, story, swipe, tap, type Action, type Point } from './book-lesson-story.ts';
import legacy from './book-situation-v36.json' with { type: 'json' };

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

type Move = [phase: 'ready' | 'move' | 'swipe' | 'count' | 'group', action: Action];

function homes(index: number): Move[] {
  if (index === 0) return [['ready', tap(...chickHome)]];
  if (index === 1) return [['ready', compass]];
  const i = index - 2, { house } = residents[i];
  return [['move', drag(animalCard(i), house)], ['swipe', swipe(chickHome, house)]];
}

function vehicles(index: number): Move[] {
  if (index === 0) return [['count', swipe(cars[0].at, cars[carRows[0].length - 1].at)]];
  if (index <= carKinds.length) return cars.filter(c => c.kind === index - 1).map(c => ['count', tap(...c.at)]);
  if (index === 6 || index === 11) return [['count', carScan]];
  const marked = cars.find(c => hasSign(c.kind))!;
  if (index === 7) return [['ready', tap(...marked.at)], ['ready', tap(...cars[0].at)]];
  if (index <= 10) {
    const column = index - 8, at = carColumn(column);
    return [['group', column === 0 ? tap(...at) : drag(column === 1 ? marked.at : cars[0].at, at)]];
  }
  return [['group', swipe([400, 303], [644, 303])]];
}

function poultry(index: number): Move[] {
  const row = (duck: boolean, r: number, n: number) => swipe(flockAt(duck, r, 0), flockAt(duck, r, n - 1));
  const ducks = swipe([102, 63], [102, 275]);
  switch (index) {
    case 0: return [['count', row(false, 0, 3)], ['count', row(false, 1, 6)]];
    case 1: return [['group', swipe([102, 97], [102, 241])]];
    case 2: return [['count', row(true, 0, 6)], ['group', ducks]];
    case 3: return [['group', ducks]];
    default: return [['ready', tap(...pens[0])], ['group', swipe(...pens)]];
  }
}

const moves = { homes, cars: vehicles, poultry };
type LegacyWords = { title: string; frames: Pick<LessonFrame, 'caption' | 'speech' | 'counts' | 'demo'>[] };

export function situationSteps(task: keyof typeof moves, index: number) {
  const actions = moves[task](index);
  const script: LegacyWords = legacy[task][index];
  const { frames, add } = story(script.title, { kind: 'practice', task, index });
  for (const [i, line] of script.frames.entries()) {
    const [phase, action] = actions[i] ?? ['fill', undefined];
    add(phase, line.caption, line.speech, action, line.demo?.slice());
    if (line.counts) frames[i].counts = line.counts.slice();
    if (task === 'cars' && index > 0 && index <= carKinds.length && action)
      frames[i].summary += '，已经数了' + i + '辆';
  }
  return frames;
}
