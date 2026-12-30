/** 同类练习共用的公开已知数和取图范围。示范与批改结果不能进入材料。 */
import { z } from 'zod';
import { hasWords, words, type Described } from './book-exercise-words.ts';

const digit = z.int().min(2).max(9);
const coord = z.number().min(0).max(1000);
export const box = z.tuple([coord, coord, coord, coord]).refine(([l, t, r, b]) => l < r && t < b);
export const picture = z.tuple([z.string().trim().min(1).max(36), coord, coord, coord, coord])
  .refine(([, l, t, r, b]) => l < r && t < b);
const distance = z.int().min(2).max(20);
const row = z.int().min(0).max(2);
const runner = z.strictObject({
  name: z.string().regex(/^\p{Script=Han}{1,3}$/u), stride: digit, box, exclude: box.optional(),
});
export const trackMaterial = z.strictObject({
  finish: distance, scale: distance, printedFirst: z.boolean(),
  runners: z.array(runner).length(3),
  comparisons: z.array(z.strictObject({ first: row, row, end: distance })).min(1).max(4),
  measures: z.array(z.strictObject({ row, end: distance })).min(1).max(4),
}).refine(({ finish, scale, runners, comparisons, measures }) => {
  const onMark = (r: number, end: number) => end <= finish && end % runners[r].stride === 0;
  return scale >= finish && new Set(runners.map(r => r.name)).size === runners.length &&
    runners.every((r, i) => onMark(i, finish) && finish / r.stride >= 2 && finish / r.stride <= 9) &&
    comparisons.every(c => c.first !== c.row && onMark(c.first, c.end) && onMark(c.row, c.end)) &&
    measures.every(c => onMark(c.row, c.end));
});
export type TrackMaterial = z.infer<typeof trackMaterial>;

const short = z.string().trim().min(1).max(12).regex(/^[^\r\n]+$/);
const balls = { footballs: digit, football: digit.max(6), basket: digit.max(6) };
function canExchange({ footballs, football, basket }: { footballs: number; football: number; basket: number }) {
  const count = footballs * football / basket;
  return Number.isInteger(count) && count >= 2 && count <= 9;
}
const materials = {
  facts: z.strictObject({ rows: digit, cols: digit, picture }).refine(m => m.rows !== m.cols),
  discs: z.strictObject({ layers: z.array(z.int().min(1).max(2)).length(3), sets: digit.min(3), extra: z.int().min(1).max(2), picture, words: words.discs.optional() }),
  books: z.strictObject({ total: z.int().positive().max(81), teams: digit, people: digit, words: words.books.optional() })
    .refine(m => m.total / m.teams <= 9 && m.total % (m.teams * m.people) === 0),
  frame: z.strictObject({ connectors: z.int().min(16).max(72).multipleOf(8), picture, words: words.frame.optional() }),
  cube: z.strictObject({ faces: z.literal(6), side: digit.max(4), price: z.int().min(1).max(9), buy: digit.max(4), picture, words: words.cube.optional() }),
  reverse: z.strictObject({ divisor: digit, misread: digit, student: short.max(4) }).refine(m => {
    const n = m.divisor * m.misread, original = n % 10 * 10 + Math.floor(n / 10);
    return n >= 10 && original >= 10 && original !== n && original % m.divisor === 0 && original / m.divisor <= 9;
  }),
  balls: z.strictObject({ ...balls, picture, words: words.balls.optional() }).refine(canExchange),
  reflection: z.strictObject({ ...balls, prompts: z.tuple([short, short]), words: words.reflection.optional() }).refine(canExchange),
  pairs: z.strictObject({ factor: digit, factors: z.array(digit).length(8) })
    .refine(m => m.factors.every(n => n * m.factor >= 10)),
  intervals: z.strictObject({ trees: z.int().min(4).max(10), gap: digit, picture, words: words.intervals.optional() }),
  compare: z.strictObject({ students: digit.max(8), each: digit, more: digit, words: words.compare.optional() }),
  price: z.strictObject({ cups: z.int().min(4).max(10), price: digit, words: words.price.optional() }),
  patterns: z.strictObject({ sides: z.array(digit).length(7), pictures: z.array(picture).length(7), words: words.patterns.optional() }),
  transfer: z.strictObject({ cabins: digit.max(6), seats: digit.max(6), perCar: digit.max(4), words: words.transfer.optional() })
    .refine(m => Number.isInteger(m.cabins * m.seats / m.perCar) &&
      m.cabins * m.seats / m.perCar >= 3 && m.cabins * m.seats / m.perCar <= 9),
};
export type Material = { [K in keyof typeof materials]: Described<z.infer<typeof materials[K]>> };
export const reviewMaterial = z.union([materials.facts, materials.discs, materials.books, materials.frame,
  materials.cube, materials.reverse, materials.balls, materials.reflection]);
export const reasoningMaterial = z.union([materials.pairs, materials.intervals, materials.compare,
  materials.price, materials.patterns, materials.transfer]);

// 源稿允许同类任务共用一个字段。经对应的严格契约验证后，画面和判题按 task 取具体参数。
export type TaskMaterial<K extends keyof Material> = { [T in K]: { task: T; material: Material[T] } }[K];
export function withMaterial<A extends { material?: unknown }, K extends keyof Material>(a: A, task: K) {
  if (materials[task].safeParse(a.material).success && hasWords(task, a.material)) return a as A & TaskMaterial<K>;
}

// 示范板书核对完整算式，答句只对照数字和题目需要的量词、物品或形状，措辞由讲稿决定。
export type Demonstration = (string | number[] | { numbers: number[]; terms: string[] } | null)[];
