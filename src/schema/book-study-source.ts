/**
 * 复习与关联两组题的题面契约。主讲、跟学、独立答卷按同一份印刷条件定位。
 * 小表只存印好的角，示范选中的填法不进入课页索引。
 */
import { z } from 'zod';
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { divisionPositions, divisionPrinted, neighbors, offset, overview, symbolValues, type StudyTask } from './book-study.ts';
import { productWindows, type ConnectionTask } from './book-connections.ts';
import { checkStudyScript } from './book-study-check.ts';

const size = (min: number, max: number) => z.int().min(min).max(max);
const word = (max: number) => z.string().min(1).max(max).regex(/^\S(?:[^\r\n]*\S)?$/u);
const pair = <T extends z.ZodType>(v: T) => z.tuple([v, v]);
const unique = (vs: unknown[]) => new Set(vs).size === vs.length;
const digit = size(1, 9), small = size(1, 99), cell = pair(digit);
const fact = cell.refine(([a, b]) => a < b);
const printed = z.array(cell).min(1).max(72).refine(v => unique(v.map(offset)) &&
  v.every(([r]) => v.filter(([row]) => row === r).length < 9));
const patch = pair(size(1, 8));
const block = z.array(size(1, 81).nullable()).length(4).refine(v => !!productWindows(v).length);
const studies = {
  bands: z.strictObject({ total: small, sizes: z.array(small).length(4) }).refine(({ total, sizes }) =>
    unique(sizes) && sizes.every(n => total % n === 0 && total / n <= 9)),
  symbols: z.strictObject({ factor: digit, products: pair(small), sums: pair(small) })
    .refine(m => symbolValues(m).every((n, i) => Number.isInteger(n) && n > 0 && (i >= 2 || n <= 9))),
  history: z.strictObject({ slips: z.array(cell).length(3), era: word(8), last: cell, material: word(10), name: word(8) })
    .refine(m => unique(m.slips.map(offset))),
  recall: z.strictObject({ fact, groups: size(2, 8) }),
  triangle: z.strictObject({ gaps: z.array(cell).length(4), focus: size(2, 8), swap: cell.refine(([r, c]) => r > c) })
    .refine(({ gaps }) => unique(gaps.map(offset)) && gaps.every(([r, c], i) =>
      c > (i === 0 ? 2 : 1) && c <= r && (i !== 0 && i !== 2 || r * c >= 10) &&
      !gaps.slice(i).some(([row, col]) => r === row && col === c - 1))),
  divisionTable: z.strictObject({ printed, fact, lead: size(2, 8), scan: fact, cross: pair(size(2, 8)) })
    .refine(m => divisionPrinted(m, ...m.cross) && neighbors(m.cross).every(rc => !divisionPrinted(m, ...rc)) &&
      Array.from({ length: m.lead }, (_, i) => i + 1).every(n => divisionPrinted(m, 1, n) && divisionPrinted(m, n, 1))),
  hideCell: z.strictObject({ printed, cover: cell, cell }).refine(m => divisionPrinted(m, ...m.cover)),
} satisfies Record<StudyTask, z.ZodType>;

const connections = {
  network: z.strictObject({ add: pair(small), parts: pair(small), compare: pair(small),
    each: size(2, 4), groups: size(2, 4), stock: small, used: small, fact })
    .refine(m => m.stock > m.used && [m.add, m.parts, m.compare].every(([a, b]) => a + b <= 100) &&
      m.compare[0] <= 50 && m.compare[0] !== m.compare[1]),
  dots: z.strictObject({ rows: size(2, 3), cols: size(2, 4), extend: size(3, 5) }).refine(m => m.extend > m.cols),
  priceMap: z.strictObject({ price: digit, quantity: size(2, 6) }).refine(m => m.price * m.quantity <= 36),
  desks: z.strictObject({ rows: size(2, 5), cols: size(2, 6) }),
  compass: z.strictObject({ start: z.enum(['北', '东', '南', '西']), turn: z.union([z.literal(1), z.literal(-1)]),
    length: size(1, 4), steps: size(2, 8), examples: pair(word(3)) }),
  route: z.strictObject({ rooms: z.array(word(4)).length(3), exits: pair(word(2)), places: pair(word(4)).refine(unique),
    origin: size(0, 1), span: pair(size(0, 4)).refine(([a, b]) => b - a >= 2), room: word(5) }),
  buttons: z.strictObject({ lines: z.array(pair(size(0, 4))).length(4).refine(v => v.every(([x, y]) => x + y > 0)),
    colors: pair(z.enum(['红', '蓝'])).refine(unique), shapes: pair(z.enum(['方', '圆'])).refine(unique) }),
  products: z.strictObject({
    columns: z.array(digit).length(9), leftFirst: z.array(digit).max(9).refine(unique),
    intro: patch, example: patch, pattern: patch, windows: z.tuple([
      block.refine(v => v.filter(n => n !== null).length === 2 && (v[0] === null) === (v[2] === null)),
      block.refine(v => v.filter(n => n !== null).length === 1),
    ]),
    divisions: z.tuple([fact, cell.refine(([a, b]) => a === b)]), prompts: z.array(word(42)).length(4),
  }).refine(m => m.columns[m.intro[0] - 1] === m.intro[1]),
} satisfies Record<ConnectionTask, z.ZodType>;

export type StudyMaterial = { [K in StudyTask]: z.infer<typeof studies[K]> };
export type ConnectionMaterial = { [K in ConnectionTask]: z.infer<typeof connections[K]> };
type WithMaterial<T> = { [K in keyof T]: { task: K; material: T[K] } }[keyof T];
export type StudyData = WithMaterial<StudyMaterial>;
export type ConnectionData = WithMaterial<ConnectionMaterial>;
export const validStudy = (task: StudyTask, value: unknown) => studies[task].safeParse(value).success;
export const validConnection = (task: ConnectionTask, value: unknown) => connections[task].safeParse(value).success;
type Source<L> = Extract<GuideActivity, { layout: L }>;

// 按行核对格序。除法表每格可单独求助，串讲只经过第一空，再观察整表和十字。
export function studyMapping(a: Source<'study'>) {
  function all(groups: number[], fields: number[][]) {
    return { groups, fields, sequence: fields.map((_, i) => i) };
  }
  switch (a.task) {
    case 'bands': {
      const groups = [3, 3, 3, 3];
      return all(groups, groups.flatMap((_, i) => [[3 * i, 3 * i + 1], [3 * i + 2]]));
    }
    case 'symbols': return all([2, 2], [[0], [1], [2], [3]]);
    case 'triangle': return all([2, 1, 1, 1], [[], [0, 1], [2], [3], [4], [], [], [], []]);
    case 'recall': case 'history': return all([], [[], [], [], []]);
    case 'hideCell': return all([], [[], []]);
    case 'divisionTable': {
      // 第 48 版及以前在编译原题时补齐预印位置，再走同一份核对。
      const result = studies.divisionTable.safeParse(a.material);
      if (!result.success) return;
      const m = result.data, table = divisionPositions(m), last = overview(m);
      const groups = Array<number>(9).fill(0);
      for (const [r] of table) groups[r - 1]++;
      const [left, right, up, down] = neighbors(m.cross).map(rc => table.findIndex(cell => offset(cell) === offset(rc)));
      const fields = [[], [], ...table.map((_, i) => [i]), [], [], [left, right], [up, down]];
      return { groups, fields, sequence: [0, 1, 2, last, last + 1, last + 2, last + 3] };
    }
  }
}

export function publicStudy(a: Source<'study'>, script: BookExplanation) {
  if (!validStudy(a.task, a.material)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & StudyData;
  if (checkStudyScript(p, script)) return p;
}
export function publicConnection(a: Source<'connections'>, script: BookExplanation) {
  if (!validConnection(a.task, a.material)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & ConnectionData;
  if (checkStudyScript(p, script)) return p;
}
