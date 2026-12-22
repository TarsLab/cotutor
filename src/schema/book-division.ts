/**
 * 人教二上第 81、82 页的题面与讲稿绑定。原书入口、答卷排法和讲解共用一份题干，
 * 例题先看图再写多处空，游戏换卡后才独立作答。印刷格的标准写法仍从服务端讲稿取。
 */
import type { PracticeQuestion } from './book-squares.ts';

type Triple = [left: number, right: number, firstDivisor: number];
type Layout =
  | { layout: 'array'; rows: number; cols: number }
  | { layout: 'meaning' }
  | { layout: 'family'; facts: Triple[] }
  | { layout: 'missing' }
  | { layout: 'machine' }
  | { layout: 'game'; card: [number, number] };

export type DivisionPlan = PracticeQuestion & Layout & {
  kind: 'example' | 'column' | 'problem';
  method: string;
  badge: string;
  heading: string;
  // 口诀横线与整行算式用长格，同一行的其他空仍可独立选中。
  long?: string[];
};
const blanks = (page: number, first: number, n: number) => Array.from({ length: n }, (_, i) => page + '-格' + (i + first));
const pairs = (n: number) => Array.from({ length: n }, (_, i) => 2 * i);
const factsHeading = '算一算，看看每组算式有什么联系。';

export const DIVISION_INPUTS = [24, 48, 16, 40, 36, 18, 45, 27];
export const DIVISION_MISSING: readonly [number, number, boolean][] = [
  [35, 5, true], [42, 6, true], [49, 7, false],
  [40, 8, false], [24, 8, false], [64, 8, true],
];
export const divisionPlans: Record<string, DivisionPlan> = {
  '81-2': {
    page: 86, kind: 'example', method: '换方向', layout: 'array', rows: 8, cols: 7,
    anchor: [130, 158], badge: '4', heading: '看方格，填口诀，算一算。',
    groups: [['81-格18', '81-格0', '81-格1', '81-格2']], long: ['81-格18'],
    starts: [0, 2, 4], fields: [[0], [1], [2, 3]],
  },
  '81-3.1': {
    page: 86, kind: 'problem', method: '横竖看圆片', layout: 'meaning',
    anchor: [117, 459], badge: '1', heading: '看图说一说，每道算式表示什么意思？',
    pencil: 533, extra: true, groups: [[1, 2, 3, 4, 5, 6].map(i => '81-圆片' + i)],
    starts: [0, 2, 4], fields: [[0, 1], [2, 3], [4, 5]],
  },
  '81-3.2': {
    page: 86, kind: 'problem', method: '一家算式', layout: 'family', facts: [[7, 3, 7], [8, 6, 8], [4, 7, 7]],
    anchor: [117, 637], badge: '2', heading: factsHeading,
    groups: [blanks(81, 9, 9)], starts: pairs(9),
  },
  '81-3.3': {
    page: 86, kind: 'problem', method: '找缺数', layout: 'missing',
    anchor: [117, 839], badge: '3', heading: '方框里填几？',
    groups: [blanks(81, 3, 6)], starts: pairs(6),
  },
  '82-1': {
    page: 87, kind: 'example', method: '六九', layout: 'array', rows: 6, cols: 9,
    anchor: [122, 77], badge: '5', heading: '看方格，算一算，写出口诀。',
    groups: [['82-格0', '82-格10']], long: ['82-格10'],
    starts: [0, 1, 3], fields: [[0, 1], [1], [0, 1]],
  },
  '82-2.1': {
    page: 87, kind: 'problem', method: '口诀算式', layout: 'family', facts: [[7, 9, 7], [8, 9, 8], [9, 3, 3]],
    anchor: [108, 337], badge: '1', heading: factsHeading,
    groups: [blanks(82, 1, 9)], starts: pairs(9),
  },
  '82-2.2': {
    page: 87, kind: 'problem', method: '过机器', layout: 'machine',
    anchor: [108, 458], badge: '2', heading: '看箭头，填一填。',
    groups: [['八', '九'].flatMap(n => [...'一二三四'].map(i => '82-' + n + '的第' + i + '个商'))], starts: pairs(8),
  },
  '82-3': {
    page: 87, kind: 'column', method: '抽口诀', layout: 'game', card: [4, 7],
    anchor: [124, 641], badge: '★', heading: '看这张卡，写出两道乘法和两道除法。',
    pencil: 754, extra: true, whole: true, groups: [[1, 2, 3, 4].map(i => '82-口诀算式' + i)],
    starts: [0, 3], fields: [[0, 1], [2, 3]],
  },
};
export function divisionPlan(zone: string) {
  return Object.hasOwn(divisionPlans, zone) ? divisionPlans[zone] : undefined;
}

// 题面上的例号与数据里的分块编号无关。合并到单元长页后仍以书上的称呼为准。
export function questionName(zone: string) {
  const plan = divisionPlan(zone);
  return zone === '74-2' || plan?.kind === 'column' ? '数学游戏'
    : plan?.kind === 'example' ? '例' + plan.badge : '第' + (plan?.badge ?? zone.slice(-1)) + '题';
}
