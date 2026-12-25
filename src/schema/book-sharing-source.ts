/**
 * 平均分与求商的题面。制稿、装包和单题编译都先验证整除关系、画面容量和选项完备性。
 * 表内题保留原有格序与入口数。示范选用的一种分法不限制孩子自行列式。
 */
import { exerciseLimit } from './book-exercise-slots.ts';
import { z } from 'zod';
import type { GuideActivity } from './book-activity-source.ts';
import { parseArithmetic, uniqueOperator } from './book-arithmetic.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, picture } from './book-exercise-material.ts';
import { coveredNumber, fruitExpressions, isEqualShare } from './book-sharing-material.ts';
import { sameSharingBoard, sharingCounts, sharingDemos } from './book-sharing-demos.ts';
import type { SharingTask } from './book-sharing-tasks.ts';

const digit = z.int().min(1).max(9);
const count = digit.min(2);
const total = z.int().min(4).max(81);
const distinct = (xs: unknown[]) => new Set(xs).size === xs.length;
const divides = (a: number, b: number) => a % b === 0 && a / b >= 2 && a / b <= 9;
const bySize = ({ total, each }: { total: number; each: number }) => divides(total, each);
const byParts = ({ total, parts }: { total: number; parts: number }) => divides(total, parts);
const pair = z.tuple([count, count]);
const division = z.tuple([total, count]).refine(([a, b]) => divides(a, b));
const rows = z.array(division).length(4);
const name = z.string().regex(/^\p{Script=Han}{1,5}$/u);
const unit = name.max(4);
const units = (n = 1) => z.array(z.array(unit).min(1).max(5).refine(distinct)).length(n);
const pictures = (n = 1) => z.array(picture).length(n);
const pictured = { pictures: pictures(), units: units() };
const sizes = (n: number) => z.array(count).length(n).refine(distinct);
const pack = (n: number) => z.strictObject({ total, sizes: sizes(n) })
  .refine(m => m.sizes.every(d => divides(m.total, d)));
const pile = digit.max(4);
const candy = z.tuple([digit.max(6), digit.max(6), digit.max(6)]);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const grid = z.strictObject({ rows: count.max(4), cols: count, by: z.enum(['rows', 'cols']) });
const index = z.union([z.literal(0), z.literal(2), z.literal(4)]);
const expression = z.string().regex(/^([1-9]\d?|□)[×÷]([1-9]\d?|□)=([1-9]\d?|□)$/)
  .refine(s => {
    if (s.split('□').length !== 2) return false;
    const [left, right] = s.replace('□', String(coveredNumber(s))).split('=');
    return parseArithmetic(left)?.result === Number(right);
  });
const number = z.int().min(1).max(99);
const operator = z.tuple([number, number, number]).refine(row => {
  const op = uniqueOperator(row);
  return !!op && !!parseArithmetic(row[0] + op + row[1]);
});
const fruit = division.refine(([n, d]) => d <= 4 && n / d <= 5 && n / d !== d);
const share = z.strictObject({ total, parts: count, ...pictured }).refine(byParts);

const schemas = {
  outing: z.strictObject({ biscuits: z.tuple([count.max(4), count]), oranges: division, candy: pair })
    .refine(m => m.candy[0] < m.candy[1]),
  candy: z.strictObject({ piles: candy, middle: candy }).refine(({ piles, middle }) => {
    const each = sum(piles) / piles.length;
    return Number.isInteger(each) && each <= 4 && sum(middle) === sum(piles) &&
      [piles, middle].every(([a, b, c]) => a <= each && b <= each && c > each);
  }),
  biscuits: z.strictObject({ rows: z.tuple([division, division]), pictures: pictures(2), units: units() })
    .refine(({ rows: [[a, b], [c, d]] }) => a / b > 2 && c / d % 2 === 0),
  fairCandy: z.strictObject({ options: z.array(z.array(pile).min(2).max(3)).length(4) })
    .refine(m => m.options.some(xs => isEqualShare(xs))),
  leaves: z.strictObject({ total, each: count.multipleOf(2), pictures: pictures(), units: units(2) }).refine(bySize),
  packs: z.strictObject({ sticks: pack(2), cups: pack(3), pictures: pictures(2), units: units(2) })
    .refine(m => m.cups.sizes.slice(1).every(n => m.cups.total / n % 2 === 0)),
  // 总讲以外还有逐轮入口，每一轮单独回看。
  oranges: z.strictObject({ total, parts: count }).refine(m => m.total === 3 * m.parts),
  cucumbers: z.strictObject({ parts: count.max(4), options: z.array(z.array(pile).min(2).max(4)).length(3) })
    .refine(m => new Set(m.options.map(sum)).size === 1 && m.options.some(xs => isEqualShare(xs, m.parts))),
  corn: z.strictObject({ total, moreTotal: total, each: count, ...pictured })
    .refine(m => bySize(m) && m.moreTotal > m.total && divides(m.moreTotal, m.each)),
  wheels: share,
  cubes: z.strictObject({ total, each: count, parts: count, ...pictured }).refine(m => bySize(m) && byParts(m)),
  peaches: z.strictObject({ total, each: count, parts: count, example: division, pictures: pictures(2), units: units(2) })
    .refine(m => bySize(m) && byParts(m)),
  lanterns: z.strictObject({ total, cluster: count, each: count, pictures: pictures(), units: units(2) })
    .refine(m => bySize(m) && divides(m.total, m.cluster) && m.total / m.cluster % 2 === 0 && m.total / m.each % 2 === 0),
  counters: z.strictObject({ total, sizes: sizes(3), columns: z.array(digit).length(3) })
    .refine(m => m.sizes.every((n, i) => divides(m.total, n) && m.total / n % m.columns[i] === 0 && m.total / n / m.columns[i] <= 4)),
  shoots: z.strictObject({ total, each: count }).refine(bySize),
  dots: z.strictObject({ total: total.max(16), sizes: sizes(3), ...pictured })
    .refine(m => m.sizes.every(n => divides(m.total, n))),
  read: z.strictObject({ rows }),
  plates: z.strictObject({ total, parts: count }).refine(byParts),
  fish: share,
  terms: z.strictObject({ rows, order: z.array(z.array(index).length(3).refine(distinct)).length(4) }),
  stools: z.strictObject({ total, parts: count.max(4), pictures: pictures(), units: units(2) }).refine(byParts),
  carrots: z.strictObject({ each: count, bundles: count, pictures: pictures(), units: units(2) })
    .refine(m => m.each !== m.bundles && distinct(m.units.flat())),
  divideDots: z.strictObject({ grids: z.array(grid).length(2), pictures: pictures(2), units: units() }),
  draw: z.strictObject({ total, each: count, parts: count }).refine(m => bySize(m) && byParts(m) && m.total / m.each <= 4),
  sign: z.strictObject({ total, parts: count }).refine(byParts),
  monkeys: z.strictObject({ total, each: count, other: count, ...pictured })
    .refine(m => m.each !== m.other && m.each * m.other === m.total),
  balloons: share,
  recall: z.strictObject({ division, array: pair }),
  map: z.strictObject({ sum: pair, product: pair.refine(([, n]) => n <= 5), division: division.refine(([a, b]) => a / b <= 4),
    inverse: pair, example: pair }),
  fruit: z.strictObject({ pineapples: fruit, pomegranates: fruit, expressions: z.array(z.string().regex(/^[1-9]\d?÷[1-9]$/)).length(4) })
    .refine(m => distinct(m.expressions) && fruitExpressions(m).sort().join('|') === [...m.expressions].sort().join('|')),
  translate: z.strictObject({ rows: z.array(division).length(3), units: units(2) }),
  operators: z.strictObject({ rows: z.array(operator).min(1).max(exerciseLimit) }),
  covered: z.strictObject({ expressions: z.array(expression).min(1).max(exerciseLimit) }),
  rabbits: z.strictObject({ total, each: count, units: units() }).refine(bySize),
  flowers: z.strictObject({ name, each: count, vases: count, total, parts: z.literal(2), first: digit, units: units() })
    .refine(m => byParts(m) && m.first < m.total && m.first * 2 !== m.total && m.total - m.first <= 9),
  bones: z.strictObject({ total, dogs: count, eaten: total, questions: z.array(z.enum(['share', 'ate', 'left'])).length(3).refine(distinct) })
    .refine(m => m.eaten < m.total && divides(m.total, m.dogs) && divides(m.eaten, m.dogs)),
  stories: z.strictObject({ example: pair.refine(distinct), limit: count }).refine(m => Math.max(...m.example) <= m.limit),
  journal: z.strictObject({ total, parts: count, unit }).refine(byParts),
} satisfies Record<SharingTask, z.ZodType>;

export type SharingMaterial = { [K in SharingTask]: z.infer<typeof schemas[K]> };
export type SharingData = { [K in SharingTask]: { task: K; material: SharingMaterial[K] } }[SharingTask];
type Source = Extract<GuideActivity, { layout: 'sharingLesson' }>;
export const validSharingMaterial = (task: SharingTask, value: unknown) => schemas[task].safeParse(value).success;

export function publicSharing(a: Source, script: Partial<Pick<BookExplanation, 'follow' | 'methods'>>) {
  if (!validSharingMaterial(a.task, a.material)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & SharingData;
  const steps = script.methods?.[0]?.steps;
  const demos = sharingDemos(p);
  if (steps && !sameSharingBoard(p, steps, demos)) return;
  if (script.follow && (!checkDemos(script, demos) || !sharingCounts(p, script.follow))) return;
  return p;
}
