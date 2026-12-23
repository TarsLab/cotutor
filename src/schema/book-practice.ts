/**
 * 复习练习共用的原题和作答位置，供讲稿校验、跟学、答卷和家庭服务使用。
 * 连线保存的是孩子选中的口诀序号，可以多条线连到同一句，不把屏幕坐标当成答案。
 */
export const practiceTasks = ['factsLife', 'classify', 'sachets', 'matchFacts'] as const;
export type PracticeTask = typeof practiceTasks[number];

export const practiceExpressions = ['9×3', '4×7', '7×6', '8×8', '18÷6', '12÷3', '24÷4', '5×9+8', '4×2+17', '3×7-6'];
export const matchExpressions = ['27÷9', '32÷8', '36÷6', '4×8', '5×7', '2×8', '27÷3', '32÷4', '35÷7', '16÷2'];
export const matchRhymes = ['四八三十二', '五七三十五', '六六三十六', '三九二十七', '二八十六'];
export const practiceGroups: Record<PracticeTask, number[]> = {
  factsLife: [4, 3, 3, 2], classify: [6], sachets: [5, 5, 5], matchFacts: matchExpressions.map(() => 2),
};
export const practiceFields: Record<PracticeTask, number[][]> = {
  factsLife: [...practiceExpressions.map((_, i) => [i]), [10, 11]],
  classify: [[], [0, 1, 2], [3, 4, 5], []],
  sachets: [0, 5, 10].map(i => [i, i + 1, i + 2, i + 3, i + 4]),
  matchFacts: matchExpressions.map((_, i) => [2 * i, 2 * i + 1]),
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

export function encodeMatch(index: number): [number, number][][] {
  return Number.isInteger(index) && index >= 0 && index < matchRhymes.length ? [[[998, index]]] : [];
}
export function decodeMatch(ink?: [number, number][][]): number {
  if (ink?.length !== 1 || ink[0].length !== 1 || ink[0][0][0] !== 998) return -1;
  const index = ink[0][0][1];
  return Number.isInteger(index) && index >= 0 && index < matchRhymes.length ? index : -1;
}
