/**
 * 分类题的题面契约。按画面能容纳的数目校验材料、列序和示范所指的物品。
 * 同一份稿件在制包、安装和单题重编时都要能独立重放。
 */
import { z } from 'zod';
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, picture } from './book-exercise-material.ts';
import { sameSortingBoard, sortingDemos, sortingFrames } from './book-sorting-demos.ts';
import { borrow, buttonBox, buttonName, counts, vegetableKind, winged } from './book-sorting-material.ts';
import type { SortingTask } from './book-sorting-tasks.ts';

const unique = (a: unknown[]) => new Set(a).size === a.length;
const covers = (keys: string[], names: string[]) =>
  names.every(name => keys.includes(name)) && keys.every(key => names.includes(key));
const name = z.string().regex(/^\p{Script=Han}{1,5}$/u);
const title = z.string().regex(/^[\p{Script=Han}\d]{1,6}$/u);
const unit = z.string().regex(/^\p{Script=Han}$/u);
const units = z.array(unit).min(1).max(3).refine(unique);
const extraUnits = z.array(z.strictObject({ unit, labels: z.array(name).min(1).max(6).refine(unique) })).max(3);
const angle = z.int().min(-180).max(180);
const slots = (n: number, max = 28) => z.array(z.int().min(0).lt(max)).length(n).refine(unique);
const inside = (ids: number[], items: unknown[]) => ids.every(i => i < items.length);
const shape = z.enum(['花形', '心形', '椭圆形']);
const color = z.enum(['红', '黄', '蓝']);
const balloons = z.array(z.strictObject({ color, shape })).min(3).max(16);
const shapes = z.array(shape).length(3).refine(unique);
const button = z.strictObject({ color: z.enum(['红', '蓝']), shape: z.enum(['方', '圆']), holes: z.literal([2, 4]) });
export type SortButton = z.infer<typeof button>;
const leaf = z.enum(['宽叶', '掌形叶', '扇形叶', '细长叶']);
const pencil = z.enum(['蓝铅笔', '红铅笔']);
const frame = z.enum(['三角形', '正方形', '圆形']);
const fruit = z.enum(['桃', '梨', '苹果']);
const stationery = z.enum(['书', '本子', '笔']);
const signShape = z.enum(['长方形', '三角形', '圆形']);
const background = z.enum(['蓝底', '黄底', '红圈']);
const flat = z.enum(['正方形', '长方形', '三角形', '圆']);
const solid = z.enum(['正方体', '长方体', '圆柱']);
const mode = z.enum(['陆', '水', '空']);
const vehicle = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('陆'), name: z.enum(['客车', '货车', '小汽车', '面包车']) }),
  z.strictObject({ mode: z.literal('水'), name: z.enum(['帆船', '轮船']) }),
  z.strictObject({ mode: z.literal('空'), name: z.enum(['直升机', '飞机']) }),
]);
const age = z.enum(['大人', '孩子']), gender = z.enum(['男', '女']);
const capacity = z.int().min(3).max(8);
const difference = z.tuple([z.int().min(10).max(99), z.int().min(1).max(99)]).refine(([a, b]) => a > b);
const both = (values: boolean[]) => values.includes(true) && values.includes(false);
const differentEnds = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[0] !== sorted[1] && sorted.at(-1) !== sorted.at(-2);
};

const schemas = {
  balloons: z.strictObject({ items: balloons, shapes, colors: z.array(color).length(3).refine(unique), units, picture })
    .refine(m => covers(m.items.map(b => b.shape), m.shapes) && covers(m.items.map(b => b.color), m.colors) &&
      differentEnds(counts(m.shapes, m.items.map(b => b.shape)))),
  life: z.strictObject({ title, items: z.array(z.union([pencil, z.literal('橡皮')])).min(3).max(12),
    pencils: z.array(pencil).length(2).refine(unique) }).refine(m => covers(m.items, [...m.pencils, '橡皮'])),
  leaves: z.strictObject({ items: z.array(z.strictObject({ name: leaf, angle })).min(4).max(16),
    names: z.array(leaf).length(4).refine(unique), capacity, units, picture })
    .refine(m => counts(m.names, m.items.map(i => i.name)).every(n => n > 0 && n <= m.capacity)),
  vegetables: z.strictObject({ items: z.array(z.strictObject({
    name: z.enum(['青椒', '红椒', '番茄', '黄瓜', '洋葱', '胡萝卜']), angle, group: name.optional() })).min(5).max(16),
    names: z.array(name).length(5).refine(unique), focus: slots(3), units, extraUnits, picture })
    .refine(m => inside(m.focus, m.items) && covers(m.items.map(vegetableKind), m.names) &&
      m.items.every(v => m.items.every(w => v.name !== w.name || vegetableKind(v) === vegetableKind(w))) &&
      differentEnds(counts(m.names, m.items.map(vegetableKind))) &&
      m.extraUnits.every(e => e.labels.every(label => m.names.includes(label)))),
  people: z.strictObject({ items: z.array(z.strictObject({ adult: z.boolean(), male: z.boolean(), ball: z.boolean() })).min(2).max(18),
    ages: z.array(age).length(2).refine(unique), genders: z.array(gender).length(2).refine(unique), units, picture })
    .refine(m => (['adult', 'male', 'ball'] as const).every(key => both(m.items.map(p => p[key])))),
  clothes: z.strictObject({ items: z.array(z.strictObject({ name: z.enum(['上衣', '短裤', '长裤']),
    color: z.string().regex(/^#[\da-f]{6}$/i) })).min(3).max(18), focus: slots(3), units, extraUnits, picture })
    .refine(m => inside(m.focus, m.items) && both(m.items.map(c => c.name === '上衣'))),
  animals: z.strictObject({ items: z.array(z.strictObject({ name, kind: z.enum(['鱼', '鸟', '蝶', '龟']) })).min(3).max(16),
    focus: slots(3), units, picture }).refine(m => inside(m.focus, m.items) && both(m.items.map(a => winged(a.kind)))),
  buttons: z.strictObject({ items: z.array(button).length(18), boxes: z.array(name).length(4).refine(unique),
    rows: z.array(z.int().min(1).max(6)).length(4), focus: slots(2, 18) })
    .refine(m => m.rows.reduce((a, b) => a + b, 0) === m.items.length && covers(m.items.map(buttonBox), m.boxes)),
  pairs: z.strictObject({ title, items: z.array(button.extend({ count: z.int().min(1).max(4) })).length(8),
    needed: z.literal([2, 3]), picks: z.tuple([slots(2, 8), slots(3, 8), slots(1, 8), slots(2, 8)]),
    notes: z.array(name).length(2) }).refine(m => unique(m.items.map(buttonName)) &&
      m.items[m.picks[2][0]]?.count < m.needed && m.items[m.picks[3][0]]?.count >= m.needed &&
      m.items[m.picks[3][1]]?.count < m.needed),
  cards: z.strictObject({ title, items: z.array(z.strictObject({ shape: frame, fruit, angle })).min(5).max(18),
    shapes: z.array(frame).length(3).refine(unique), fruits: z.array(fruit).length(3).refine(unique), units, picture })
    .refine(m => covers(m.items.map(c => c.shape), m.shapes) &&
      covers(m.items.filter(c => c.shape === m.shapes[0]).map(c => c.fruit), m.fruits)),
  vehicles: z.strictObject({ items: z.array(vehicle).length(8),
    target: mode, noun: name, units }).refine(m => both(m.items.map(v => v.mode === m.target))),
  bag: z.strictObject({ items: z.array(stationery).min(3).max(12), names: z.array(stationery).length(3).refine(unique) })
    .refine(m => covers(m.items, m.names)),
  votes: z.strictObject({ items: z.array(z.tuple([name, z.int().min(1).max(8)])).length(5), capacity, compare: slots(2, 5), units })
    .refine(m => unique(m.items.map(([n]) => n)) && m.items.every(([, n]) => n <= m.capacity) &&
      m.items[m.compare[0]]?.[1] === m.items[m.compare[1]]?.[1] &&
      m.items.filter(([, n]) => n === Math.max(...m.items.map(v => v[1]))).length === 1),
  signs: z.strictObject({ items: z.array(z.strictObject({ shape: signShape, color: background,
    symbol: z.enum(['左转', '货车', '右转', '信号灯', '行人', '客车', '掉头', '直行']) })).min(3).max(16),
    shapes: z.array(signShape).length(3).refine(unique), colors: z.array(background).length(3).refine(unique),
    compare: slots(2, 3), focus: slots(2), units, picture }).refine(m => inside(m.focus, m.items) &&
      covers(m.items.map(s => s.shape), m.shapes) && covers(m.items.map(s => s.color), m.colors) &&
      m.items.every(s => (s.color === '黄底') === (s.shape === '三角形') && (s.color !== '红圈' || s.shape === '圆形') &&
        (s.shape === '三角形') === (s.symbol === '行人' || s.symbol === '信号灯'))),
  differences: z.strictObject({ items: z.array(difference).min(5).max(12), focus: z.tuple([slots(2), slots(3)]), units })
    .refine(m => inside(m.focus.flat(), m.items) && m.items.some(([, b]) => b >= 10) &&
      both(m.items.filter(([, b]) => b < 10).map(borrow))),
  classmates: z.strictObject({ items: z.array(z.strictObject({ male: z.boolean(), bottles: z.int().min(0).max(2) })).min(2).max(12) })
    .refine(m => both(m.items.map(c => c.bottles > 0))),
  shapes: z.strictObject({ items: z.array(z.strictObject({ name: z.union([flat, solid]), angle })).min(7).max(28),
    flat: z.array(flat).length(4).refine(unique), solid: z.array(solid).length(3).refine(unique),
    compare: slots(2, 3), units, picture }).refine(m => covers(m.items.map(s => s.name), [...m.flat, ...m.solid])),
  journal: z.strictObject({ title, buttons: z.array(button).min(2).max(18), balloons, shapes })
    .refine(m => both(m.buttons.map(b => b.shape === '方')) && covers(m.balloons.map(b => b.shape), m.shapes)),
} satisfies Record<SortingTask, z.ZodType>;

export type SortingMaterial = { [K in SortingTask]: z.infer<typeof schemas[K]> };
export type SortingData = { [K in SortingTask]: { task: K; material: SortingMaterial[K] } }[SortingTask];
type Source = Extract<GuideActivity, { layout: 'sorting' }>;
export const validSortingMaterial = (task: SortingTask, value: unknown) => schemas[task].safeParse(value).success;

// 只有配对题的单格示范随题稿变化。没有材料的旧题先校验单格形状，补齐后再核对下标。
export function pairFields(a: Source) {
  if (!a.material) return a.fields[2]?.slice(0, 1) ?? [];
  return schemas.pairs.safeParse(a.material).data?.picks[2] ?? [];
}

export function publicSorting(a: Source, script: Partial<Pick<BookExplanation, 'follow' | 'methods'>>) {
  if (!validSortingMaterial(a.task, a.material)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & SortingData;
  if (p.task === 'pairs' && p.fields[2]?.join() !== p.material.picks[2].join()) return;
  const steps = script.methods?.[0]?.steps;
  const demos = sortingDemos(p);
  if (steps && !sameSortingBoard(p, steps, demos)) return;
  if (script.follow && (!checkDemos(script, demos) || !sortingFrames(p, script.follow))) return;
  return p;
}
