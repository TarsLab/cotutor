/**
 * 另编带小标题、末尾提问和连续读数的练习。计算在段内换格，身高放在第二个物体，
 * 用不同的材料顺序和原笔顺序检查题稿、答卷、跟学与家庭端。
 */
import type { PracticePlan } from '../src/schema/book-activity.ts';

function sheet(page: number, groups: string[][], fields: number[][]) {
  const starts = fields.map((_, i) => i);
  return { page, layout: 'practice' as const, kind: 'problem' as const, method: '读题', badge: '三',
    groups, fields, starts, sequence: starts };
}

export const life = {
  ...sheet(141, [['甲', '乙', '丙'], ['丁', '戊'], ['提问', '答数']], [[1], [2], [0], [4], [3], [5, 6]]),
  heading: '算一算，再编一道题。', task: 'factsLife', extra: true, pencil: 328,
  material: {
    expressions: ['18÷3', '20÷5', '3×5+4', '2×7', '5×6'],
    models: ['each', 'parts', 'chain', 'rows', 'countRows'],
    instructions: ['先做除法，再算乘加。', '选一道乘法说说怎样算的。', '编一道乘法或除法的生活题并解答。'],
    example: [4, 3], words: { item: '花', unit: '朵', group: '束', icon: 'dots' },
  },
} satisfies PracticePlan;

export const story = {
  ...sheet(142, [['第一步'], ['身高甲', '身高乙'], ['小树'], ['手掌'], ['花盆']], [[3], [2], [1], [4], [5], [0]]),
  heading: '给小宁选合适的单位。', task: 'lengthUnits',
  material: {
    student: '小宁', scenes: [['一步长', 40], ['身高', 1], ['身高还多', 28], ['小树高', 2], ['手掌宽', 8], ['花盆高', 25]],
    words: { lines: ['一步长_，身高__。', '小树高_，她的手掌宽_，花盆高_。'], icons: ['step', 'child', 'pole', 'palm', 'line'] },
  },
} satisfies PracticePlan;
