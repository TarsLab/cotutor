/** 复习题的材料契约。按任务核对原图、印刷量和格序，单位答案只留在教师稿。 */
import { exerciseLimit, inlineGroups } from './book-exercise-slots.ts';
import { z } from 'zod';
import { hasWords, words, type Described } from './book-exercise-words.ts';
import { box, picture } from './book-exercise-material.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { factModels, parsePracticeFact, validFactModel } from './book-practice-lines.ts';
import { multiplicationFact } from './book-lesson-story.ts';
import { cardGroups, cardNumber, homeRooms, residentName } from './book-practice-tables.ts';
import { practiceSymbol, type PracticeTask } from './book-practice.ts';

const digit = z.int().min(2).max(9);
const label = z.string().trim().min(1).max(12).regex(/^\p{Script=Han}+$/u);
const amount = z.int().min(1).max(99);
const pair = z.tuple([digit, digit]);
const fact = z.string().regex(/^[1-9]\d?[×÷][1-9]$/).refine(s => !!parseArithmetic(s));
const mixed = z.string().refine(s => !!parsePracticeFact(s)?.extra);
const paint = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const card = z.strictObject({ number: z.int().min(0).max(99).optional(), shape: z.enum(['三角形', '圆形', '正方形', '长方形']),
  color: label.max(4), fill: paint.optional(), angle: z.int().min(-90).max(90) })
  .refine(c => !!c.fill || ['红', '蓝', '绿', '黄', '粉'].includes(c.color));
const percent = z.number().min(0).max(100);
const grid = (min: number, max = min) => z.array(z.number().min(0).max(1000)).min(min).max(max)
  .refine(ns => ns.every((x, i) => !i || ns[i - 1] < x));
const vehicle = z.strictObject({
  label, aliases: z.array(label).max(10), sign: z.boolean().optional(), tag: label.max(5).optional(), box,
  shape: z.enum(['truck', 'compact', 'sedan', 'van', 'label']), color: paint,
}).refine(k => k.shape !== 'label' || k.label.length <= 4);
const room = z.strictObject({ name: label.max(4), icon: z.int().min(0).max(3).optional(), at: z.tuple([percent, percent]) });
const distinct = (items: unknown[]) => new Set(items).size === items.length;
const symbolPair = z.tuple([z.string().max(6), z.string().max(6)]).refine(pair => !!practiceSymbol(pair));
const rhyme = label.refine(s => {
  const number = (c: string) => '零一二三四五六七八九'.indexOf(c);
  const a = number(s[0]), b = number(s[1]);
  return a > 0 && b > 0 && s === multiplicationFact(a, b);
});
const options = z.strictObject({
  operations: z.array(z.enum(['×', '÷'])).length(2).refine(distinct),
  comparisons: z.array(z.enum(['>', '=', '<'])).min(2).max(3).refine(distinct),
});
const guide = z.strictObject({ label: label.max(6), reference: z.union([z.literal('unit'), z.int().nonnegative()]) });
const form = z.enum(['answer', 'equation']);
const split = z.enum(['answer', 'equation', 'split']);
const sachet = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('total'), form: split }),
  z.strictObject({ kind: z.literal('each'), parts: digit, form: split }),
  z.strictObject({ kind: z.literal('parts'), each: digit, form: split }),
]);
const compare = z.strictObject({ kind: z.enum(['longer', 'shorter']), form, measure: z.boolean() });
const animal = z.union([
  z.strictObject({ kind: z.enum(['sum', 'product']), form, observe: z.boolean() }),
  z.strictObject({ kind: z.literal('pose'), prompt: z.string().trim().min(1).max(70).regex(/^[^\r\n]+$/),
    example: z.enum(['total', 'difference']) }),
]);
const divided = { rows: digit, cols: digit, picture, words: words.sachets.optional() };
const byKind = (qs: { kind: string }[]) => distinct(qs.map(q => q.kind));
const divisible = (n: number, by: number) => Number.isInteger(n / by) && n / by >= 2 && n / by <= 9;
const schemas = {
  factsLife: z.strictObject({
    expressions: z.array(z.string().max(6)).min(1).max(exerciseLimit - 2), example: pair,
    models: z.array(z.enum(factModels)).min(1).max(exerciseLimit - 2).optional(),
    instructions: z.array(z.string().min(1).max(70)).min(2).max(exerciseLimit - 1),
    words: words.factsLife.optional(),
  }).refine(({ expressions, instructions, models }) => instructions.length <= expressions.length + 1 &&
    (!models || models.length === expressions.length) && expressions.every((s, i) => validFactModel(s, models?.[i]))),
  classify: z.strictObject({ cards: z.array(card).min(3).max(20), picture, words: words.classify.optional() })
    .refine(({ cards, words }) => {
      if (!distinct(cards.map(cardNumber))) return false;
      if (!words) return true;
      const { first, again } = cardGroups({ cards, words });
      return [...first, ...again].every(b => b.ids.length) && first.flatMap(b => b.ids).length === cards.length &&
        again.flatMap(b => b.ids).length === first[words.again.column]?.ids.length;
    }),
  sachets: z.strictObject({ ...divided, strand: box.optional(), questions: z.array(sachet).min(1).max(exerciseLimit) })
    .refine(({ rows, cols, questions }) => {
      const keys = questions.map(q => q.kind === 'each' ? 'each' + q.parts : q.kind === 'parts' ? 'parts' + q.each : 'total');
      return distinct(keys) && questions.every(q => q.kind === 'total' || divisible(rows * cols, q.kind === 'each' ? q.parts : q.each));
    }),
  matchFacts: z.strictObject({
    expressions: z.array(fact).min(1).max(20), rhymes: z.array(rhyme).min(1).max(10),
    links: z.strictObject({ x: grid(4), y: grid(1, 10), columns: z.tuple([grid(0, 10), grid(0, 10)]) }),
  }).refine(({ expressions, rhymes, links }) => distinct(rhymes) && rhymes.length === links.y.length &&
    links.columns.flat().length === expressions.length && expressions.every(expr => rhymes.includes(parsePracticeFact(expr)?.fact ?? ''))),
  symbols: z.strictObject({ pairs: z.array(symbolPair).min(1).max(exerciseLimit), options }).refine(({ pairs, options }) => {
    const signs = [...options.operations, ...options.comparisons];
    return pairs.every(pair => signs.includes(practiceSymbol(pair)!));
  }),
  mixed: z.strictObject({ expressions: z.array(mixed).min(1).max(exerciseLimit) }),
  compareLengths: z.strictObject({ pencilCm: digit.max(8), knifeCm: digit, picture, words: words.compareLengths.optional(),
    questions: z.array(compare).min(1).max(2).refine(byKind) }).refine(m => m.pencilCm > m.knifeCm),
  measure: z.strictObject({ segments: z.array(z.int().min(1).max(10)).min(1).max(6), guides: z.array(guide).min(1).max(6) })
    .refine(({ segments, guides }) => segments.length === guides.length && distinct(guides.map(g => g.label)) &&
      guides.every((g, i) => g.reference === 'unit' || g.reference < i)),
  lengthUnits: z.strictObject({
    scenes: z.array(z.tuple([label.max(5).refine(s => !s.includes('米')), amount])).min(1).max(exerciseLimit),
    student: label.max(4), words: words.lengthUnits.optional(),
  }).refine(m => !m.words || m.scenes.length === inlineGroups(m.words.lines).reduce((n, size) => n + size, 0)),
  homes: z.strictObject({ center: label.max(4), box, rooms: z.array(room).min(2).max(4),
    origin: z.tuple([percent, percent]).optional(), words: words.homes.optional() })
    .refine(m => {
      const [x, y] = m.origin ?? [50, 50];
      const names = [m.center, ...m.rooms.map(r => r.name)].map(n => m.words ? residentName(n, m.words) : n);
      return distinct(names) && names.every(Boolean) && m.rooms.every(r => Math.abs(r.at[0] - x) !== Math.abs(r.at[1] - y)) &&
        distinct(homeRooms(m).map(r => r.direction));
    }),
  cars: z.strictObject({ rows: z.array(z.array(z.int().min(0).max(5)).min(1).max(6)).min(2).max(4),
    kinds: z.array(vehicle).min(2).max(6), picture, headings: z.array(label.max(6)).min(3).max(5), words: words.cars.optional() })
    .refine(m => {
      const items = m.rows.flat(), labels = m.headings.slice(1);
      if (m.rows[0]?.length < 2 || items.some(i => i >= m.kinds.length) || new Set(items).size !== m.kinds.length ||
          !distinct(m.headings) || !distinct(m.kinds.flatMap(k => [k.label, ...k.aliases]))) return false;
      if (m.kinds.some(k => k.tag !== undefined))
        return !m.words?.markers.length && m.words?.marked === undefined && m.kinds.every(k => k.tag && labels.includes(k.tag)) &&
          labels.every(t => m.kinds.some(k => k.tag === t));
      return labels.length === 2 && (!m.words || m.words.marked !== undefined) &&
        m.kinds.every(k => k.shape !== 'label' && k.sign !== undefined) && new Set(m.kinds.map(k => k.sign)).size === 2;
    }),
  poultry: z.strictObject({ owner: label.max(5), chickens: pair, duckKinds: digit.max(4), each: digit, words: words.poultry.optional(),
    questions: z.array(animal).min(1).max(3).refine(qs => byKind(qs) && qs.every((q, i) =>
      q.kind !== 'pose' || i === qs.length - 1)) }),
} satisfies Record<PracticeTask, z.ZodType>;

export const practiceMaterial = z.union([schemas.factsLife, schemas.classify, schemas.sachets, schemas.matchFacts,
  schemas.symbols, schemas.mixed, schemas.compareLengths, schemas.measure, schemas.lengthUnits, schemas.homes, schemas.cars, schemas.poultry]);
export type PracticeSourceMaterial = z.infer<typeof practiceMaterial>;
export type PracticeMaterial = { [K in PracticeTask]: Described<z.infer<typeof schemas[K]>> };
export type PracticeData = { [K in PracticeTask]: { task: K; material: PracticeMaterial[K] } }[PracticeTask];


export function validPracticeMaterial(task: PracticeTask, value: unknown) {
  return schemas[task].safeParse(value).success && hasWords(task, value);
}
