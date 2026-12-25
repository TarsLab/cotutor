/**
 * 单元练习、独立练习和总复习的题面用词。题稿、教具、答卷和家庭端批改共用。
 * 每组只接受本题型的名词、量词与图例，避免把示范答案或任意表达式带到孩子端。
 * 源稿兼容没有整组用词的旧版，补齐后才可编成课堂使用的材料。
 */
import { z } from 'zod';
import { exerciseLimit, inlineGroups } from './book-exercise-slots.ts';

const name = z.string().min(1).max(5).regex(/^\p{Script=Han}+$/u);
const unit = name.max(1);
const names = z.tuple([name, name]).refine(([a, b]) => a !== b);
const units = z.array(unit).min(1).max(5).refine(a => new Set(a).size === a.length);
const icon = <I extends string>(shape: I) => z.enum([shape, 'dots']);
const counted = z.strictObject({ item: name.max(3), units });
const exchange = z.strictObject({ source: counted, common: counted, target: counted, icon: z.enum(['balls', 'labels']) })
  .refine(w => new Set([w.source.item, w.common.item, w.target.item]).size === 3);
const grouped = { item: name, unit, group: unit };
const line = z.string().min(1).max(36).regex(/^[\p{Script=Han}，。、《》_]+$/u)
  .refine(s => s.includes('_') && !s.includes('米'));

// 用首个量词印题，其余写法只供核对。同一字不能同时指件数和排数。
// 分两次时，第二次只处理第一张表的一列。值只描述可见属性，不能写一串答案编号。
const cardBins = z.array(z.strictObject({ label: name, values: z.array(z.string().regex(/^(?:[012]|\p{Script=Han}{1,5})$/u)).min(1).max(12) }))
  .min(2).max(4).refine(bins => {
    const values = bins.flatMap(b => b.values);
    return new Set(values).size === values.length && new Set(bins.map(b => b.label)).size === bins.length;
  });
const cardBy = z.enum(['digits', 'parity', 'shape', 'color']);

export const words = {
  discs: z.strictObject({ item: name, units }),
  books: z.strictObject({ item: name, units, team: name, teamUnit: unit, group: unit, member: unit, icon: icon('books') })
    .refine(w => w.group !== w.member),
  frame: z.strictObject({ joint: name, jointUnit: unit, rod: name, rodUnit: unit, item: name, units })
    .refine(w => w.joint !== w.rod),
  cube: z.strictObject({ item: name, itemUnit: unit, tile: name, tileUnit: unit, money: z.array(name.max(3)).min(1).max(4) })
    .refine(w => w.item !== w.tile && new Set([w.itemUnit, w.tileUnit, '面', ...w.money]).size ===
      new Set([w.itemUnit, w.tileUnit]).size + 1 + w.money.length),
  balls: exchange,
  reflection: exchange,
  intervals: z.strictObject({ unit: z.enum(['米', '厘米']), icon: icon('trees') }),
  pose: z.strictObject({ item: name, action: unit, mark: unit, units, rows: units })
    .refine(w => !w.rows.some(u => w.units.includes(u))),
  compare: z.strictObject({ teams: names, item: name, unit, action: name.max(2), icon: icon('trees') }),
  price: z.strictObject({ item: name.max(3), unit, icon: icon('cups') }),
  patterns: z.strictObject({ units, icon: icon('chess') }),
  transfer: z.strictObject({ from: name, cabin: name, cabinUnit: unit, to: name, vehicleUnit: unit,
    passengers: name, unit, icon: icon('rides') }).refine(w => w.unit !== w.vehicleUnit),
  classify: z.strictObject({
    item: name, units, category: name.max(4), quantity: name.max(4),
    first: z.strictObject({ by: cardBy, bins: cardBins.max(3) }),
    again: z.strictObject({ column: z.int().min(0).max(2), by: cardBy, bins: cardBins }),
  }),
  homes: z.strictObject({
    room: name.max(2), place: name, unit, resident: name, each: unit, action: name.max(2),
    suffix: name.max(2).or(z.literal('')), shortNames: z.boolean(), icon: z.enum(['houses', 'labels']),
  }),
  cars: z.strictObject({
    item: name.max(3), unit, kind: name.max(3), category: name, quantity: name.max(3),
    marked: z.int().min(0).max(1).optional(), markers: z.array(name).max(12).refine(a => new Set(a).size === a.length),
  }),
  factsLife: z.strictObject({ ...grouped, icon: icon('apples') }),
  sachets: z.strictObject({ ...grouped, action: unit, icon: icon('sachets') }).refine(w => w.unit !== w.group),
  compareLengths: z.strictObject({ items: names, icon: z.enum(['stationery', 'bars']) }),
  // 首行从姓名之后接起。下划线依次放入五个量和写字格，不能在文案中另写数字或预填单位。
  lengthUnits: z.strictObject({
    lines: z.array(line).min(1).max(exerciseLimit),
    icons: z.array(z.enum(['child', 'palm', 'step', 'pole', 'line'])).min(1).max(exerciseLimit),
  }).refine(({ lines, icons }) => {
    const sizes = inlineGroups(lines);
    return sizes.length === icons.length && sizes.every((n, i) => n === 1 ||
      n === 2 && (icons[i] === 'child' || icons[i] === 'line'));
  }),
  poultry: z.strictObject({ animals: names, unit, icon: z.enum(['birds', 'labels']),
    groups: z.array(unit).max(6) }).refine(({ animals: [a, b], unit, groups }) =>
    !a.includes(b) && !b.includes(a) && new Set([unit, '种', '倍', ...groups]).size === groups.length + 3),
};

export type Described<T> = T extends { words?: infer W } ? T & { words: NonNullable<W> } : T;

export function hasWords(task: string, material: unknown) {
  return !Object.hasOwn(words, task) || !!(material && typeof material === 'object' && 'words' in material && material.words);
}
