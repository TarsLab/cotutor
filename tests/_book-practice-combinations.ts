/**
 * 跨页试编分物、比长短和两类动物。小问顺序、讲解入口、原笔位置各自打乱，
 * 用不同物品和数值验证同一份题稿可以给答卷、跟学和批改共用。
 */
import type { PracticePlan } from '../src/schema/book-activity.ts';
import type { PracticeMaterial } from '../src/schema/book-practice-source.ts';

function sheet(page: number, groups: string[][], fields: number[][]) {
  const starts = fields.map((_, i) => i);
  return { page, layout: 'practice' as const, kind: 'problem' as const, method: '看图', badge: '一',
    groups, fields, starts, sequence: starts };
}

export const gifts = {
  ...sheet(143, [['积', '右', '总数', '左', '符号'], ['袋数', '除法'], ['每袋'], ['再分']],
    [[6, 5], [7], [2, 3, 4, 1, 0], [8]]),
  task: 'sachets', heading: '把礼物装入袋里。',
  material: {
    rows: 4, cols: 6, picture: ['礼物', 35, 50, 730, 280],
    words: { item: '礼物', unit: '件', group: '袋', action: '装', icon: 'dots' },
    questions: [
      { kind: 'parts', each: 6, form: 'equation' }, { kind: 'each', parts: 8, form: 'answer' },
      { kind: 'total', form: 'split' }, { kind: 'each', parts: 4, form: 'answer' },
    ],
  },
} satisfies PracticePlan;

export const strips = {
  ...sheet(144, [['短'], ['长', '求差']], [[2, 1], [0]]),
  task: 'compareLengths', heading: '两根纸条相差多少厘米？',
  material: {
    pencilCm: 8, knifeCm: 3, picture: ['纸条', 25, 40, 620, 240],
    words: { items: ['红纸条', '绿纸条'], icon: 'bars' },
    questions: [{ kind: 'longer', form: 'equation', measure: false }, { kind: 'shorter', form: 'answer', measure: true }],
  },
} satisfies PracticePlan;

function fish(page: number, groups: string[][], fields: number[][], questions: PracticeMaterial['poultry']['questions']) {
  return {
    ...sheet(page, groups, fields), heading: '想一想，算一算。', task: 'poultry', extra: true, pencil: 400,
    material: { owner: '金伯伯', chickens: [5, 3], duckKinds: 3, each: 4,
      words: { animals: ['金鱼', '鲤鱼'], unit: '条', icon: 'labels', groups: ['缸'] }, questions },
  } satisfies PracticePlan;
}

const product = { kind: 'product', form: 'equation', observe: false } as const;
const pose = { kind: 'pose', prompt: '你还想知道什么？请解答。', example: 'difference' } as const;
export const pond = fish(145, [['条数', '乘法'], ['问', '答']], [[1, 0], [2, 3]], [product, pose]);
export const closed = fish(146, [['金鱼'], ['算式', '鲤鱼']], [[1, 2], [], [0]],
  [product, { kind: 'sum', form: 'answer', observe: true }]);
export const open = fish(147, [['问题', '答案']], [[0, 1]], [{ ...pose, prompt: '提出一个问题并解答。', example: 'total' }]);
