/**
 * 整册练习材料的制稿契约。核对题目给出的原图、数量和跟学示范，
 * 未知材料、非整除的分组、不能唯一确定的符号都在装包前拦截。单位答案只留在服务端。
 */
import { z } from 'zod';
import { hasWords, words, type Described } from './book-exercise-words.ts';
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { box, picture, checkDemos, type Demonstration } from './book-exercise-material.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { multiplicationFact, product, quotient } from './book-lesson-story.ts';
import { animalName, cardGroups, carTotals, demoUnits, homeRooms, poultryCounts, practiceSymbol, type PracticeTask } from './book-practice.ts';

const digit = z.int().min(2).max(9);
const label = z.string().trim().min(1).max(12).regex(/^\p{Script=Han}+$/u);
const amount = z.int().min(1).max(99);
const pair = z.tuple([digit, digit]);
const fact = z.string().regex(/^[1-9]\d?[×÷][1-9]$/).refine(s => !!parseArithmetic(s));
const mixed = z.string().regex(/^[1-9]×[1-9][+-][1-9]\d?$/).refine(s => {
  const n = Number(s[0]) * Number(s[2]) + Number(s.slice(3));
  return n >= 0 && n <= 99;
});
const card = z.strictObject({ shape: z.enum(['三角形', '圆形', '正方形', '长方形']),
  color: z.enum(['红', '蓝', '绿', '黄', '粉']), angle: z.int().min(-90).max(90) });
const percent = z.number().min(0).max(100);
const grid = (size: number) => z.array(z.number().min(0).max(1000)).length(size)
  .refine(ns => ns.every((x, i) => !i || ns[i - 1] < x));
const vehicle = z.strictObject({
  label, aliases: z.array(label).max(10), sign: z.boolean(), box,
  shape: z.enum(['truck', 'compact', 'sedan', 'van']), color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
const room = z.strictObject({ name: label.max(3), icon: z.int().min(0).max(3).optional(), at: z.tuple([percent, percent]) });
const symbolPair = z.tuple([z.string().max(6), z.string().max(6)]).refine(pair => !!practiceSymbol(pair));
const schemas = {
  factsLife: z.strictObject({
    expressions: z.array(z.string().max(6)).length(10), example: pair,
    instructions: z.array(z.string().min(1).max(70)).length(4),
    words: words.factsLife.optional(),
  }).refine(({ expressions }) => expressions.every((s, i) => i >= 7 ? mixed.safeParse(s).success :
    fact.safeParse(s).success && (i < 4 ? /^[2-9]×[2-9]$/.test(s) : s.includes('÷') && Number(s.at(-1)) >= 2 && parseArithmetic(s)!.result >= 2))),
  classify: z.strictObject({ cards: z.array(card).min(10).max(20), picture })
    .refine(({ cards }) => cardGroups(cards).every(g => g.length > 0)),
  sachets: z.strictObject({ rows: digit, cols: digit, strings: digit, perString: digit, picture, strand: box, words: words.sachets.optional() })
    .refine(m => [m.strings, m.perString].every(n => {
      const per = m.rows * m.cols / n;
      return Number.isInteger(per) && per >= 2 && per <= 9;
    })),
  matchFacts: z.strictObject({ expressions: z.array(fact).length(10), rhymes: z.array(label).length(5),
    links: z.strictObject({ x: grid(4), y: grid(5) }) }).refine(m => new Set(m.rhymes).size === m.rhymes.length &&
    m.expressions.every(expr => {
      const f = parseArithmetic(expr);
      return !!f && m.rhymes.includes(multiplicationFact(f.op === '÷' ? f.result : f.a, f.b));
    })),
  symbols: z.strictObject({ pairs: z.array(symbolPair).length(8) }),
  mixed: z.strictObject({ expressions: z.array(mixed).length(6) }),
  compareLengths: z.strictObject({ pencilCm: digit.max(8), knifeCm: digit, picture, words: words.compareLengths.optional() }).refine(m => m.pencilCm > m.knifeCm),
  measure: z.strictObject({ segments: pair }),
  lengthUnits: z.strictObject({ scenes: z.array(z.tuple([label.max(5), amount])).length(5), student: label.max(4), words: words.lengthUnits.optional() }),
  homes: z.strictObject({ center: label.max(3), box, rooms: z.array(room).length(4) })
    .refine(m => new Set([animalName(m.center), ...m.rooms.map(r => animalName(r.name))]).size === 5 &&
      m.rooms.every(r => animalName(r.name) && Math.abs(r.at[0] - 50) !== Math.abs(r.at[1] - 50)) &&
      new Set(homeRooms(m).map(r => r.direction)).size === 4),
  cars: z.strictObject({ rows: z.array(z.array(z.int().min(0).max(4)).min(2).max(6)).min(2).max(4),
    kinds: z.array(vehicle).length(5), picture, headings: z.tuple([label, label, label]) })
    .refine(m => new Set(m.rows.flat()).size === 5 && new Set(m.kinds.map(k => k.sign)).size === 2 &&
      new Set(m.headings).size === 3 &&
      new Set(m.kinds.flatMap(k => [k.label, ...k.aliases])).size === m.kinds.reduce((n, k) => n + 1 + k.aliases.length, 0)),
  poultry: z.strictObject({ owner: label.max(5), chickens: pair, duckKinds: digit.max(4), each: digit, words: words.poultry.optional() }),
} satisfies Record<PracticeTask, z.ZodType>;

export const practiceMaterial = z.union([schemas.factsLife, schemas.classify, schemas.sachets, schemas.matchFacts,
  schemas.symbols, schemas.mixed, schemas.compareLengths, schemas.measure, schemas.lengthUnits, schemas.homes, schemas.cars, schemas.poultry]);
export type PracticeMaterial = { [K in PracticeTask]: Described<z.infer<typeof schemas[K]>> };
export type PracticeData = { [K in PracticeTask]: { task: K; material: PracticeMaterial[K] } }[PracticeTask];
type Source = Extract<GuideActivity, { layout: 'practice' }>;

export function publicPractice({ measureUnits, ...a }: Source, script: Pick<BookExplanation, 'follow'>) {
  if ((a.task === 'lengthUnits') !== !!measureUnits ||
      !schemas[a.task].safeParse(a.material).success || !hasWords(a.task, a.material)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & PracticeData;
  if (!script.follow) return p;
  const { task, material: m } = p;
  let rows: (Demonstration | null)[];
  const answer = (s: string) => s + '=' + parseArithmetic(s)!.result;
  const calculate = (s: string) => s + '=' + (Number(s[0]) * Number(s[2]) + Number(s.slice(3)));
  switch (task) {
    case 'factsLife': {
      const [each, plates] = m.example, { unit, item, group } = m.words;
      rows = [...m.expressions.map((s, i) => [i < 7 ? answer(s) : calculate(s)]),
        [{ numbers: [each, plates], terms: [item, unit, group] }, product(each, plates) + '（' + unit + '）',
          { numbers: [each * plates], terms: [unit, item] }]];
      break;
    }
    case 'classify':
      rows = [null, null, [[9, m.cards.length - 9]], [cardGroups(m.cards).map(g => g.length)]];
      break;
    case 'sachets': {
      const n = m.rows * m.cols, { unit, group } = m.words;
      rows = [[product(m.cols, m.rows) + '（' + unit + '）', { numbers: [n], terms: [unit] }],
        [quotient(n, m.strings) + '（' + unit + '）', { numbers: [n / m.strings], terms: [unit, group] }],
        [quotient(n, m.perString) + '（' + group + '）', { numbers: [n / m.perString], terms: [group] }]];
      break;
    }
    case 'matchFacts': rows = m.expressions.map(s => [answer(s)]); break;
    case 'symbols': rows = m.pairs.map(pair => [pair[0] + practiceSymbol(pair) + pair[1]]); break;
    case 'mixed': rows = m.expressions.map(s => [calculate(s)]); break;
    case 'compareLengths': {
      const n = m.pencilCm - m.knifeCm;
      rows = [0, 1].map(() => [m.pencilCm + '-' + m.knifeCm + '=' + n + '（厘米）', { numbers: [n], terms: m.words.items }]);
      break;
    }
    case 'measure': rows = m.segments.map(n => [[n]]); break;
    case 'lengthUnits':
      rows = m.scenes.map(([, amount], i) => [{
        numbers: i === 1 ? [m.scenes[0][1], amount] : [amount], terms: i < 2 ? [m.student] : [],
      }]);
      if (script.follow.entries.some((entry, i) => entry.kind !== 'lesson' ||
          demoUnits(entry.frames.at(-1)?.demo).join() !== (i === 1 ? measureUnits!.slice(0, 2).join() : measureUnits![i]))) return;
      break;
    case 'homes':
      rows = [null, null, ...homeRooms(m).map(r => [r.name + '家在' + m.center + '家的' + r.direction + '面。'])];
      break;
    case 'cars': {
      const { counts, total, signed } = carTotals(m);
      rows = [null, ...counts.map(n => [[n]]), [counts.join('+') + '=' + total], [m.headings.slice(1).join('')],
        ...m.headings.map(label => [label]), [[signed]], [total + '-' + signed + '=' + (total - signed) + '（辆）']];
      break;
    }
    case 'poultry': {
      const [a, b] = m.chickens, { chickens: n, ducks } = poultryCounts(m);
      const { animals, unit } = m.words, suffix = '（' + unit + '）';
      rows = [[{ numbers: [a, b], terms: [unit] }],
        [a + '+' + b + '=' + n + suffix, { numbers: [n], terms: [unit, animals[0]] }],
        [{ numbers: [m.duckKinds, m.each], terms: [unit] }],
        [product(m.duckKinds, m.each) + suffix, { numbers: [ducks], terms: [unit, animals[1]] }],
        [{ numbers: [], terms: animals }, n + '+' + ducks + '=' + (n + ducks) + suffix, { numbers: [n + ducks], terms: [unit] }]];
      break;
    }
  }
  return checkDemos(script, rows) ? p : undefined;
}
