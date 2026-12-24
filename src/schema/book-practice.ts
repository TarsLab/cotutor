/**
 * 复习练习共用的原题和作答位置，供讲稿校验、跟学、答卷和家庭服务使用。
 * 多个单元的连线共用端点编号，能有多条线连到同一句，也能有多余选项。屏幕坐标不进答卷。
 */
export const practiceTasks = ['factsLife', 'classify', 'sachets', 'matchFacts',
  'symbols', 'mixed', 'compareLengths', 'measure', 'lengthUnits', 'homes', 'cars', 'poultry'] as const;
export type PracticeTask = typeof practiceTasks[number];

export const practiceExpressions = ['9×3', '4×7', '7×6', '8×8', '18÷6', '12÷3', '24÷4', '5×9+8', '4×2+17', '3×7-6'];
export const matchExpressions = ['27÷9', '32÷8', '36÷6', '4×8', '5×7', '2×8', '27÷3', '32÷4', '35÷7', '16÷2'];
export const matchRhymes = ['四八三十二', '五七三十五', '六六三十六', '三九二十七', '二八十六'];
// 圆圈左右分别是印刷的两段。按行读，与原书给格子编号的顺序不同。
export const symbolPairs: [string, string][] = [
  ['6', '6=36'], ['2×6', '12'], ['4×9', '34'], ['8÷2', '8'],
  ['30', '6=5'], ['5×7', '32'], ['8×9', '73'], ['9÷3', '3'],
];
export const mixedExpressions = ['5×7+20', '7×9+17', '6×8+30', '7×9-9', '6×7-34', '9×6-38'];
// 线段和配套尺共用图内厘米。缩放时两者同变，不用屏幕的物理长度换算读数。
export const pencilCm = 7, knifeCm = 5, segmentCm = [4, 9];
export const lengthScenes: [string, number][] = [
  ['身高', 1], ['身高还多', 30], ['手掌宽', 7], ['一步长', 35], ['旗杆高', 13],
];
// 按原图从上到下逐排编号，车的类型按第一张表的表头顺序索引。跟学和批改共用同一张图。
export const carRows = [
  [0, 2, 2, 1, 2, 4], [3, 4, 3, 2, 1, 4], [2, 1, 2, 2, 3, 1], [4, 4, 4],
];
export const practiceGroups: Record<PracticeTask, number[]> = {
  factsLife: [4, 3, 3, 2], classify: [6], sachets: [5, 5, 5], matchFacts: matchExpressions.map(() => 2),
  symbols: [4, 4], mixed: [3, 3], compareLengths: [1, 1], measure: [1, 1], lengthUnits: [2, 1, 1, 1],
  homes: [4, 4], cars: [5, 5], poultry: [2, 2, 2],
};
const oneAtATime = (items: unknown[]) => items.map((_, i) => [i]);
export const practiceFields: Record<PracticeTask, number[][]> = {
  factsLife: [...practiceExpressions.map((_, i) => [i]), [10, 11]],
  classify: [[], [0, 1, 2], [3, 4, 5], []],
  sachets: [0, 5, 10].map(i => [i, i + 1, i + 2, i + 3, i + 4]),
  matchFacts: matchExpressions.map((_, i) => [2 * i, 2 * i + 1]),
  symbols: oneAtATime(symbolPairs), mixed: oneAtATime(mixedExpressions),
  compareLengths: [[0], [1]], measure: oneAtATime(segmentCm), lengthUnits: oneAtATime(lengthScenes),
  homes: [[], [], [0, 4], [1, 5], [2, 6], [3, 7]],
  cars: [[], [0], [1], [2], [3], [4], [], [], [5], [6], [7], [8], [9]],
  poultry: [[], [0, 1], [], [2, 3], [4, 5]],
};

type SortCard = {
  shape: '三角形' | '正方形' | '长方形' | '圆形';
  color: '红' | '蓝' | '绿' | '黄' | '粉';
  angle: number;
};
function card(shape: SortCard['shape'], color: SortCard['color'], angle = 0): SortCard {
  return { shape, color, angle };
}
// 卡片按印刷编号 1 至 20 排列。倾斜角度只用于摆放，不改变图形的类别。
export const sortCards = [
  card('三角形', '红'), card('正方形', '蓝'), card('长方形', '绿', 6), card('正方形', '红', -15),
  card('圆形', '蓝'), card('长方形', '蓝', -12), card('三角形', '黄', 15), card('圆形', '红'),
  card('三角形', '蓝'), card('正方形', '粉', -27), card('长方形', '红', 23), card('圆形', '绿'),
  card('三角形', '粉'), card('长方形', '红', -7), card('长方形', '蓝', 32), card('三角形', '绿'),
  card('长方形', '蓝', -19), card('三角形', '粉'), card('正方形', '粉', -14), card('长方形', '黄', 14),
];

/** 每行依次给出起点和对应项。备选区按所列行号排版，额外的文字项只供辨别，不画线。 */
export function matchBoard(rows: [string, string][], order: (number | string)[]) {
  const sources = rows.map(([source]) => source);
  const targets = order.map(item => typeof item === 'number' ? rows[item]?.[1] : item);
  if (targets.some(item => !item) || new Set(targets).size !== targets.length || rows.some(([, item]) => !targets.includes(item)))
    throw new Error('连线的备选项应完整且不重复');
  return { sources, targets, column: (row: number) => targets.indexOf(rows[row][1]) };
}

export function encodeMatch(index: number, choices = matchRhymes.length): [number, number][][] {
  return Number.isInteger(index) && index >= 0 && index < choices ? [[[998, index]]] : [];
}
export function decodeMatch(ink?: [number, number][][], choices = matchRhymes.length): number {
  if (ink?.length !== 1 || ink[0].length !== 1 || ink[0][0][0] !== 998) return -1;
  const index = ink[0][0][1];
  return Number.isInteger(index) && index >= 0 && index < choices ? index : -1;
}
