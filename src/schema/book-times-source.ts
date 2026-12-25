/**
 * 表内乘法题稿的材料契约。每种答卷有固定的格序，材料可变，校验时既看单个数的范围，
 * 也看整题是否能按既定格序走完。单位填空的参考值只供家庭服务编译批改规则。
 */
import { shopMaterial } from './book-shop-source.ts';
import { exerciseLimit } from './book-exercise-slots.ts';
import { z } from 'zod';
import { uniqueOperator } from './book-arithmetic.ts';
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, picture } from './book-exercise-material.ts';
import { multiplicationFact } from './book-lesson-story.ts';
import { bySize, printedProduct, riverRoutes, timesExpression } from './book-times-material.ts';
import { timesCounts, timesDemos } from './book-times-demos.ts';
import { timesLayouts, type TimesTask } from './book-times-tasks.ts';

const label = z.string().regex(/^\p{Script=Han}{1,8}$/u);
const unit = label.max(3);
const digit = z.int().min(1).max(9);
const small = digit.max(6);
const count = digit.min(2);
const amount = z.int().min(1).max(99);
const pair = z.tuple([digit, digit]);
const row = z.tuple([count, count]);
const distinct = (ns: unknown[]) => new Set(ns).size === ns.length;
const reversible = pair.refine(distinct);
const rows = (n: number) => z.array(row).length(n);
const sameTotal = ({ rows }: { rows: number[][] }) =>
  rows.length >= 2 && rows[0][0] * rows[0][1] === rows[1][0] * rows[1][1];
const pictures = (n = 1) => z.array(picture).length(n);
const unitRows = z.array(z.array(unit).min(1).max(5));
const units = unitRows.length(1);
const grid = { pair: row.refine(distinct) };
const partial = { each: count, full: count.max(8), extra: digit };
const expression = z.string().regex(/^[1-9]×[1-9][+−-][1-9]\d?$/).refine(s => {
  const value = timesExpression(s).result;
  return value >= 0 && value < 100;
});
const item = z.tuple([label.max(4), digit, unit]);
const items = (n: number) => z.array(item).length(n).refine(xs => distinct(xs.map(x => x[1])));
const buy = (n: number) => z.tuple([z.int().min(0).max(n - 1), count]);
const shop = (n: number) => ({ items: items(n), buy: buy(n), example: buy(n) });
const fresh = ({ buy, example }: { buy: number[]; example: number[] }) => buy.join() !== example.join();
const word = z.tuple([label.length(1), z.array(z.tuple([z.int().min(65).max(735), z.int().min(65).max(275)])).min(1).max(4)]);
const coord = z.tuple([small, small]);
const square = z.strictObject({ factor: small.max(3) });
function primer(n: number, blanks: number, intro = false) {
  return z.strictObject({
    factor: small, factors: z.array(small).length(n),
    counts: z.array(small).length(blanks + Number(intro)),
    pictures: pictures().optional(),
  }).refine(({ factor, factors, counts, pictures }) => {
    const pending = counts.slice(Number(intro));
    return !!pictures === !!blanks && (!intro || counts[0] === 1) &&
      pending.every((k, i) => k >= 2 && k === (n === 6 ? 3 : pending[0]) + i) &&
      distinct(factors) && factors.at(-1) === factor && factors.every(k => k <= factor);
  });
}

const schemas = {
  park: z.strictObject({ rows: z.array(pair).length(4) }),
  rides: z.strictObject({ rows: rows(3), names: z.array(label.max(4)).length(3), example: row,
    challenge: z.tuple([count, amount.min(2)]), pictures: pictures(2) }),
  twenty: z.strictObject({ example: z.tuple([digit, count.max(6)]), pair: z.tuple([digit, amount.min(2)]) }),
  // 小棒前两行每个加数各占一格，末行整式占一格。
  rods: z.strictObject({ rows: z.tuple([z.tuple([count.max(5), z.literal(4)]), z.tuple([count, z.literal(3)]), row]) }),
  cherries: z.strictObject({ pair: row, pictures: pictures(), units }),
  array: z.strictObject(grid),
  cake: z.strictObject({ pair: row, pictures: pictures(), units }),
  circles: z.strictObject({ rows: rows(2), units }),
  houses: z.strictObject({
    cards: z.array(z.string().regex(/^(?:[1-9](?:\+[1-9]){1,3}|乘数是[1-9]和[1-9]|[1-9]乘[1-9])$/)).length(8),
    labels: z.tuple([z.string(), z.string(), z.string(), z.literal('不连')]),
  }).refine(m => m.labels.slice(0, -1).every(s => /^[1-9]×[1-9]$/.test(s)) &&
    distinct(m.labels.map(s => s.split('×').sort().join()))),
  sumProduct: z.strictObject({ pair: row }),
  opinions: z.strictObject({ rows: rows(2) }).refine(sameTotal),
  purple: z.strictObject({ ...grid, pictures: pictures() }),
  split20: z.strictObject({ total: amount, sizes: z.array(amount.min(2)).length(3) })
    .refine(m => distinct(m.sizes) && m.sizes.every(a => m.total % a === 0 && m.total / a >= 2 && m.total / a <= 9)),
  triangles: z.strictObject({ cols: small.min(3), rows: small.min(2).max(4), move: count.max(4), pictures: pictures(), units })
    .refine(m => m.move < m.cols),
  repeated: z.strictObject({ rows: z.array(z.tuple([amount.min(2), amount.min(2)])).min(1).max(exerciseLimit) })
    .refine(m => m.rows.every(p => p[0] * p[1] <= 99 && bySize(p)[1] <= 9)),
  change: z.strictObject({ rows: z.array(z.tuple([count, count.min(3).max(8)])).length(2), pictures: pictures(2) }),
  sign: z.strictObject({ example: row }),
  fives: primer(5, 4, true), fours: primer(4, 3), threes: primer(3, 0), twos: primer(2, 0), one: square,
  relay: z.strictObject({ pair }),
  bananas: z.strictObject({ pair: row, pictures: pictures(), units }),
  facts: z.strictObject({ rows: z.array(pair).length(2) }),
  objects: z.strictObject({ rows: rows(2), pictures: pictures(2) }),
  apples: z.strictObject({ sides: z.array(small).length(5), pictures: pictures(4) }),
  jumps: z.strictObject({ runners: z.array(z.tuple([label.max(3), small.min(2)])).length(3) }),
  reverse: z.strictObject({ rows: z.array(reversible).length(3) }),
  pencils: z.strictObject({ rows: rows(2), pictures: pictures(2), units }),
  river: z.strictObject({ animals: z.array(label.max(3)).length(4), totals: z.array(amount).length(4),
    stones: z.array(z.string().min(3).max(6)).length(12) })
    .refine(m => distinct(m.animals) && distinct(m.totals) && distinct(m.stones) && riverRoutes(m).every(r => r.length === 3)),
  triples: z.strictObject({ each: count.max(4), dots: z.int().min(10).max(21) })
    .refine(m => m.each * timesLayouts.triples.rows.length <= m.dots),
  shapes: z.strictObject({ addends: count.max(6), sum: amount, product: amount, squares: count.max(6), triangles: count.max(6) })
    .refine(m => m.sum % m.addends === 0 && m.sum / m.addends <= 9 && m.product % (m.sum / m.addends) === 0 && m.product / (m.sum / m.addends) <= 9),
  horses: z.strictObject(partial).refine(m => m.extra < m.each),
  peaches: z.strictObject({ ...partial, pictures: pictures() }).refine(m => m.extra < m.each),
  columns: z.strictObject({ pair: z.tuple([count, count.max(8)]), pictures: pictures() }),
  sixes: primer(6, 4, true),
  sixFacts: z.strictObject({ rows: z.array(reversible).length(3), parts: z.array(z.tuple([amount, amount])).length(2) })
    .refine(m => m.rows.length === 3 && m.parts.every(([a, b]) => a + b === m.rows[0][0] * m.rows[0][1])),
  ants: z.strictObject({ legs: z.literal(6), counts: z.array(count).length(2), units }),
  mixed: z.strictObject({ expressions: z.array(z.union([z.string().regex(/^[1-9]×[1-9]$/), expression])).min(1).max(exerciseLimit) }),
  trays: z.strictObject({ rows: rows(3), missing: digit, pictures: pictures(3) }).refine(m => m.rows.length === 3 && m.missing < m.rows[2][0]),
  families: z.strictObject({ each: count, counts: z.array(count.max(8)).length(3) }),
  compare: z.strictObject({ rows: z.array(z.tuple([count, count, digit])).length(2), pictures: pictures(2), units })
    .refine(m => m.rows.every(([a, , b]) => b < a)),
  table: z.strictObject({ printed: z.array(coord).length(3), example: coord })
    .refine(m => distinct(m.printed.map(String)) && printedProduct(m.printed, ...m.example) &&
      m.printed.filter(([r]) => r === 1).length === 2 && m.printed.some(([r]) => r === 2)),
  signs: z.strictObject({ rows: z.array(z.tuple([digit, digit, amount])).min(1).max(exerciseLimit) })
    .refine(m => m.rows.every(row => {
      const op = uniqueOperator(row);
      return op && op !== '÷';
    })),
  factors: z.strictObject({ rows: rows(3) }).refine(sameTotal),
  life: z.strictObject({ pair: row }),
  frogs: z.strictObject({ counts: z.array(small.min(2)).length(2), end: small, parts: z.array(z.tuple([unit, digit])).length(3) })
    .refine(m => distinct(m.parts.map(([name]) => name)) && m.counts[0] < m.counts[1] && m.counts[1] < m.end),
  desks: z.strictObject({ pair: row }),
  pouch: z.strictObject({ items: items(4), buy: buy(4) }),
  stationery: z.union([shopMaterial, z.strictObject({ ...shop(4), pictures: pictures() }).refine(m => fresh(m) && distinct(m.items.map(x => x[0])))]),
  paint: z.union([shopMaterial, z.strictObject({ ...shop(3), pictures: pictures(), student: label, units }).refine(fresh)]),
  tiles: z.strictObject({ pair: row, student: label, units }),
  forest: z.strictObject({ base: label.length(1), strokes: digit, words: z.array(word).length(2), units }),
  bouquets: z.strictObject({ flowers: z.array(z.tuple([label.max(4), count])).length(2), each: count, units: unitRows.length(2) }),
  food: z.union([shopMaterial, z.strictObject({ ...shop(3), aliases: z.array(z.array(label).max(5)).length(3),
    mix: z.tuple([z.int().min(0).max(2), z.int().min(0).max(2)]).refine(distinct), student: label, units })
    .refine(m => fresh(m) && distinct(m.items.map(x => x[0])) && distinct(m.items.map(x => x[2])))]),
  sticks: z.strictObject({ first: digit.min(4).max(7), last: digit, pictures: pictures(), units }).refine(m => m.first + 2 === m.last),
  review: z.strictObject({ ...grid, example: reversible }),
  rhymes: z.strictObject({ masks: z.array(z.array(z.string().max(3)).max(6)).length(6), example: small.min(2) })
    .refine(m => m.masks.every((line, i) => line.length === i + 1 && line.every((s, j) => {
      const fact = multiplicationFact(i + 1, j + 1);
      const gaps = timesLayouts.rhymes.rows[i * (i + 1) / 2 + j]?.length;
      return gaps === 2 ? s === '_' + fact[1] + '_' : s === fact.slice(0, 2) + '_' || s === '_';
    }))),
  chains: z.strictObject({ expressions: z.array(expression).min(1).max(exerciseLimit) }),
  cars: z.strictObject({ perSet: count, price: digit, sets: count, units }).refine(m => m.price * m.perSet * m.sets <= 99),
  batteries: z.strictObject({ packs: row, boards: count, units }),
  cats: z.strictObject({ each: count, count, more: count, compare: amount }).refine(m => m.more > m.count && m.each * m.more !== m.compare),
  journal: z.strictObject({ pair: z.tuple([count, count.max(4)]), last: digit, example: pair }).refine(m => m.last !== m.pair[0]),
} satisfies Record<TimesTask, z.ZodType>;

export type TimesMaterial = { [K in TimesTask]: z.infer<typeof schemas[K]> };
export type TimesData = { [K in TimesTask]: { task: K; material: TimesMaterial[K] } }[TimesTask];
type Source = Extract<GuideActivity, { layout: 'timesLesson' }>;
export const validTimesMaterial = (task: TimesTask, value: unknown) => schemas[task].safeParse(value).success;

const compact = (s: string) => s.normalize('NFKC').replace(/\s/g, '').replaceAll('−', '-');

// 同一题可以在主讲里另开一张可操作的纸。原书石头按岸边位置排列，答卷按读序排列，核对内容时忽略顺序。
function sameBoard({ task, material: m }: TimesData, steps: BookExplanation['methods'][number]['steps']) {
  const labels = (xs: string[]) => xs.map(compact).sort().join('|');
  return steps.every(({ tool, groups }) => {
    if (task === 'triples' && groups && groups.each !== m.each) return false;
    if (tool?.kind !== 'work') return true;
    const b = tool.board;
    if (task === 'triples' && b.mode === 'cards' && b.layout.kind === 'dots')
      return b.layout.w === m.dots && b.layout.h >= timesLayouts.triples.rows.length;
    if (task === 'houses' && b.mode === 'cards' && b.layout.kind === 'connect')
      return labels(b.layout.left) === labels(m.cards) && labels(b.layout.right) === labels(m.labels.slice(0, -1));
    if (task === 'river' && b.mode === 'route' && b.map.kind === 'walk' && b.map.view === 'river')
      return labels(b.map.points.map(p => p[2])) === labels([...m.animals.map((name, i) => name + m.totals[i]), ...m.stones]);
    return true;
  });
}

export function publicTimes({ answerUnits, ...a }: Source, script: Partial<Pick<BookExplanation, 'follow' | 'methods'>>) {
  const needed = timesLayouts[a.task].rows.flat().filter(kind => kind === 'unit').length;
  if ((answerUnits?.length ?? 0) !== needed || !validTimesMaterial(a.task, a.material)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & TimesData;
  const steps = script.methods?.[0]?.steps;
  if (steps && !sameBoard(p, steps)) return;
  if (!script.follow) return p;
  const demos = timesDemos(p, answerUnits ?? []);
  if (!checkDemos(script, demos) || !timesCounts(p, script.follow)) return;
  // 附卷中主讲的示范式也要和跟学相符。每问可能列出两种交换乘数的写法，取第一式。
  const paper = steps?.flatMap(s => s.paper ?? []);
  if (p.extra && paper?.length) {
    const equations = demos.flatMap(row => row.filter((s): s is string => typeof s === 'string' && s.includes('=')).slice(0, 1));
    if (paper.length !== equations.length || paper.some((s, i) => compact(s) !== compact(equations[i]))) return;
  }
  return p;
}
