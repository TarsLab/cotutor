/**
 * 另编的综合练习。左右列、备选区和手写格各有自己的顺序，给制稿、画面和交卷测试共用。
 * 每一题都用新格名，避免测试意外读到旧版教材里的参数。
 */
import type { PracticePlan } from '../src/schema/book-activity.ts';

function sheet(page: number, sizes: number[], fields: number[][]) {
  const starts = fields.map((_, i) => i);
  return {
    layout: 'practice' as const, kind: 'problem' as const, page, method: '练习', starts, sequence: starts,
    groups: sizes.map((n, r) => Array.from({ length: n }, (_, i) => '另编' + page + '-' + r + '-' + i)),
    fields, badge: '二',
  };
}

export const links = {
  ...sheet(124, [2, 2, 2, 2], [[4, 5], [0, 1], [6, 7], [2, 3]]), task: 'matchFacts', heading: '算好再找口诀。',
  material: {
    expressions: ['12÷3', '6×4', '2×6', '24÷6'],
    rhymes: ['一一得一', '二三得六', '二六十二', '九九八十一', '五七三十五', '四六二十四', '三四十二'],
    links: { x: [170, 320, 680, 880], y: [120, 220, 320, 420, 520, 620, 720], columns: [[160, 410, 780], [515]] },
  },
} satisfies PracticePlan;

export const circles = {
  ...sheet(125, [1, 3, 1], [[2], [3], [4], [0], [1]]), task: 'symbols', heading: '填符号。',
  material: {
    pairs: [['12', '6=2'], ['5×3', '13'], ['6', '3=18'], ['20÷4', '6'], ['2×4', '8']],
    options: { operations: ['÷', '×'], comparisons: ['<', '=', '>'] },
  },
} satisfies PracticePlan;

export const sums = {
  ...sheet(126, [3, 1, 3], [[1], [4], [2], [6], [0], [3], [5]]), task: 'mixed', heading: '算一算。',
  material: { expressions: ['6×7-18', '3×6+5', '5×4-20', '3×8+16', '5×1+9', '6×4-2', '5×8+1'] },
} satisfies PracticePlan;

export const lengths = {
  ...sheet(127, [1, 1, 1], [[2], [0], [1]]), task: 'measure', heading: '量一量。',
  material: {
    segments: [1, 10, 6],
    guides: [{ label: '甲', reference: 'unit' }, { label: '乙', reference: 0 }, { label: '丙', reference: 1 }],
  },
} satisfies PracticePlan;
