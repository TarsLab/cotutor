/**
 * 三张另编的综合练习。印刷号、表格列、房位和存档格故意采用不同顺序，
 * 给制稿、答卷、识图与批改测试共用。没有使用原题的题号或页码。
 */
import type { PracticePlan } from '../src/schema/book-activity.ts';

function sheet(page: number, sizes: number[], fields: number[][]) {
  const starts = fields.map((_, i) => i);
  return {
    layout: 'practice' as const, kind: 'problem' as const, page, method: '看图', starts, sequence: starts,
    groups: sizes.map((n, r) => Array.from({ length: n }, (_, i) => '练习' + page + '-' + r + '-' + i)),
    fields, badge: '一',
  };
}

export const cards = {
  ...sheet(121, [8], [[], [2, 6, 1, 4], [3, 0, 7, 5], []]), task: 'classify', heading: '给贴纸分类。',
  material: {
    picture: ['贴纸', 10, 15, 380, 270],
    cards: [37, 4, 12, 19, 62, 7].map((number, i) => ({
      number, color: ['紫', '蓝', '紫', '紫', '蓝', '红'][i], shape: '圆形' as const, angle: 0,
      ...([0, 2, 3].includes(i) && { fill: '#a377dd' }),
    })),
    words: {
      item: '贴纸', units: ['枚'], category: '颜色', quantity: '枚数',
      first: { by: 'color', bins: ['蓝', '紫', '红'].map(label => ({ label, values: [label] })) },
      again: { column: 1, by: 'parity', bins: [{ label: '偶数', values: ['0'] }, { label: '奇数', values: ['1'] }] },
    },
  },
} satisfies PracticePlan;

export const rooms = {
  ...sheet(122, [3, 3], [[], [], [2, 4], [0, 5], [1, 3]]), task: 'homes', heading: '给同学安排座位。',
  material: {
    center: '班长', origin: [30, 62], box: [62, 110, 907, 671],
    rooms: [{ name: '小满', at: [30, 82] }, { name: '小宇', at: [30, 15] }, { name: '小巧', at: [51, 62] }],
    words: { room: '座位', place: '座位', unit: '个', resident: '同学', each: '位', action: '坐', suffix: '', shortNames: false, icon: 'labels' },
  },
} satisfies PracticePlan;

export const items = {
  ...sheet(123, [4, 7], [[], [2], [0], [3], [1], [], [], [8], [10], [4], [6], [7], [5], [9]]),
  task: 'cars', heading: '给文具分类。',
  material: {
    picture: ['文具', 110, 25, 910, 270], rows: [[1, 0, 2], [3, 0, 1], [0, 2]],
    headings: ['颜色', '红色', '黄色', '蓝色'],
    kinds: ['红笔', '黄笔', '蓝笔', '红尺'].map((label, i) => ({
      label, tag: label[0] + '色', aliases: [label[0] + '色' + label[1]], shape: 'label' as const,
      color: ['#ef6347', '#ecc044', '#69afce', '#ef6347'][i],
      box: [100 + i * 200, 300, 290 + i * 200, 350] as [number, number, number, number],
    })),
    words: { item: '文具', unit: '件', kind: '种类', category: '文具种类', quantity: '件数', markers: [] },
  },
} satisfies PracticePlan;
