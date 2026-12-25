/**
 * 厘米和米、身体上的尺子的随书材料。按本题的版式检查图尺范围和动作是否可达。
 * 个人记录只有示范材料。无法从纸上图形推算的文字选项和单位，在编译课页时剥掉。
 */
import { exerciseLimit, itemCount } from './book-exercise-slots.ts';
import { z } from 'zod';
import type { GuideActivity } from './book-activity-source.ts';
import { unitNames } from './book-body-points.ts';
import { distanceBoards, distanceDemos } from './book-distance-demos.ts';
import { distanceValues } from './book-distance-values.ts';
import { distanceLayouts, type DistanceTask } from './book-distance-tasks.ts';
import { MarkerList, MetreStep as step } from './book-ruler.ts';
import { picture } from './book-exercise-material.ts';
import type { BookExplanation } from './book-explanation.ts';

const unique = (row: unknown[]) => new Set(row).size === row.length;
const word = (n: number) => z.string().min(1).max(n).regex(/^\S(?:[^\r\n]*\S)?$/u);
const size = (min: number, max: number) => z.int().min(min).max(max);
const pair = <T extends z.ZodType>(v: T) => z.tuple([v, v]);
const names = (n: number, max = 4) => z.array(word(max)).length(n).refine(unique);
const questions = (n: number) => z.array(z.strictObject({
  ask: word(54), options: z.array(word(36)).min(2).max(5).refine(unique),
})).length(n);
const labels = <K extends string>(...keys: K[]) =>
  z.record(z.enum(keys), word(12)).refine(o => unique(Object.values(o)));
const crop = { pictures: z.array(picture).length(1) };
const item = z.strictObject({
  name: z.enum(['橡皮', '铅笔', '纸条', '蜡笔', '便利贴']),
  span: pair(size(0, 12)).refine(([a, b]) => b - a >= 2),
});
const pairItems = z.strictObject({ ...crop, items: pair(item) });
const count = size(2, 10), counts = pair(count).refine(unique);
const line = z.strictObject({ length: size(1, 12), end: size(2, 12) }).refine(m => m.length <= m.end);
const point = z.tuple([size(40, 760), size(30, 310)]);
const polygon = z.strictObject({
  points: z.array(point).min(3).max(8), inner: pair(size(0, 7)).optional(),
}).refine(({ points, inner }) => {
  const n = points.length;
  if (inner && (Math.max(...inner) >= n || Math.abs(inner[0] - inner[1]) < 2 || Math.abs(inner[0] - inner[1]) >= n - 1)) return false;
  return points.every(([x, y], i) => points.slice(0, i).every(([u, v]) => Math.hypot(u - x, v - y) >= 40));
});
const shapes = z.strictObject({ ...crop, shapes: z.array(polygon).length(3) });
const examples = z.strictObject({ examples: z.array(z.strictObject({
  icon: z.enum(['课桌', '篮球场', '爪印', '水瓶', '书厚', '大象', '操场', '课本', '灯管', '教室', '大树', '铅笔', '门', '黑板', '鞋']),
  width: size(40, 620), height: size(40, 272), vertical: z.boolean(), label: word(28),
})).min(1).max(exerciseLimit) });
const object = z.enum(['课本', '铅笔', '筷子', '纸条', '橡皮', '黑板', '课桌', '蜡笔', '绳子', '门', '鞋', '平伸双臂', '小朋友', '水瓶', '教室']);
const unit = z.enum(['米', '厘米']);
const amount = size(1, 100);
const tool = z.enum(['软尺', '卷尺', '皮尺', '测量轮']);
const part = z.enum(['身高', '肩宽', '腰围', '头围', '手掌宽']);
const row = z.strictObject({
  label: word(6), first: size(0, 5), start: z.number().min(-.5).max(9), end: z.number().min(1).max(12),
  stated: size(1, 12), approx: z.boolean(),
}).refine(m => m.start >= m.first - .5 && m.end - m.start >= 1);
const poses = z.array(pair(size(-2, 2)).refine(([offset, angle]) => !offset || !angle)).length(3);
const lengths = (n: number) => z.strictObject({
  end: size(2, 12), lengths: z.array(size(1, 12)).length(n),
}).refine(m => m.lengths.every((d, i) => d <= m.end && (!i || d > m.lengths[i - 1])));

const schemas = {
  spans: z.strictObject({ ...crop, feet: count, people: names(2), counts, paper: count, questions: questions(3) }),
  centimeter: z.strictObject({ ...crop, item, start: size(0, 3), examples: pair(z.enum(['食指', '便利贴', '橡皮'])) }),
  pace: z.strictObject({ steps: count, labels: names(2) }),
  pencil: z.strictObject({ ...crop, item }),
  align: z.strictObject({ ...crop, poses, labels: labels('offset', 'tilted', 'aligned'), questions: questions(3) }),
  fingers: lengths(2),
  board: z.strictObject({ ...crop, measures: names(2), counts, questions: questions(3) })
    .refine(m => m.questions[2]?.options.every(s => /^[a-z]{1,3}$/i.test(s))),
  meter: z.strictObject({ ...crop, step }),
  height: z.strictObject({ horizontal: object, vertical: object, mark: size(75, 235) }),
  bench: z.strictObject({ pictures: z.array(picture).length(3), items: z.array(z.strictObject({
    name: z.enum(['绳子', '猫', '长椅']), size: size(80, 610), vertical: z.boolean(), options: names(2, 1),
  }).refine(m => m.vertical ? m.size <= 260 && m.size !== 243 && m.options.every(s => '高矮'.includes(s))
    : m.size !== 308 && m.options.every(s => '长短'.includes(s)))).length(3) }),
  footprints: z.strictObject({ ...crop, feet: count, pencils: count }),
  longest: z.strictObject({ ...crop, spans: z.array(pair(size(0, 10)).refine(([a, b]) => b > a)).length(3) })
    .refine(m => {
      const lengths = m.spans.map(([a, b]) => b - a);
      return lengths.filter(n => n === Math.max(...lengths)).length === 1;
    }),
  compare: z.strictObject({ pairs: z.array(z.tuple([amount, unit, amount, unit])).min(1).max(exerciseLimit) }),
  crayon: pairItems,
  rope: z.strictObject({ metres: size(1, 5) }),
  readings: z.strictObject({ ...crop, rows: z.array(row).length(3) }),
  estimate: z.strictObject({ items: z.array(object).length(4), mark: size(185, 610) }),
  cut: z.strictObject({ step, removed: size(1, 99) }).refine(m => m.removed % m.step === 0),
  tools: z.strictObject({ ...crop, tools: z.array(tool).length(4).refine(unique), questions: questions(4) }),
  tilt: z.strictObject({ ...crop, labels: labels('up', 'down', 'flat'), angles: z.array(z.int().min(-20).max(20)).length(3), questions: questions(3) }),
  draw: line,
  straight: z.strictObject({ ...crop, labels: labels('curved', 'straight'),
    lines: z.array(z.enum(['波浪', '上斜', '下斜', '弧线', '水平'])).length(4), questions: questions(4) }),
  sides: shapes,
  boat: z.strictObject({ points: z.array(point).length(3), labels: names(3, 2), options: z.array(size(1, 9)).length(4).refine(unique) })
    .refine(m => m.options.includes(3) && m.points.every(([x, y], i) => y < 260 &&
      m.points.slice(0, i).every(([u, v]) => Math.hypot(x - u, y - v) >= 100))),
  copy: line,
  flag: lengths(3).safeExtend({ markers: MarkerList }),
  pole: z.strictObject({ amount, parts: size(3, 15), questions: questions(2) }),
  units: examples,
  edges: z.strictObject({ item: object, width: size(120, 580), height: size(80, 254) }),
  blocks: z.strictObject({ ...crop, names: names(2), solids: pair(z.tuple([size(100, 560), size(80, 210)])) }),
  objects: examples,
  crossing: z.strictObject({ straight: size(4, 10), turns: z.array(point).length(4),
    labels: pair(z.enum(['乌龟', '蚂蚁'])).refine(unique), foods: pair(z.enum(['小鱼', '苹果'])).refine(unique) })
    .refine(m => m.turns.every(([x, y], i) => y >= 75 && y <= 234 && x >= 96 && x <= 675 && (!i || x - m.turns[i - 1][0] >= 80))),
  recall: z.strictObject({ ...crop, item, room: object }),
  organize: z.strictObject({ length: size(1, 10), labels: names(4, 7) }),
  strips: pairItems,
  clip: z.strictObject({ ...crop, items: pair(z.strictObject({ name: z.enum(['回形针', '火柴']), length: size(2, 7) })) }),
  rectangle: z.strictObject({ width: size(2, 8), height: size(1, 6), side: size(1, 6) }).refine(m => m.width > m.height),
  practice: z.strictObject({ items: z.array(object).length(3) }),
  count: shapes,
  chooseUnit: examples,
  chain: z.strictObject({ items: pair(object), metres: size(1, 5) }),
  half: z.strictObject({ left: size(1, 25), object: word(4) }),
  golomb: z.strictObject({
    ticks: z.array(size(0, 12)).length(4), lengths: z.array(size(1, 12)).length(6).refine(unique),
  }).refine(({ ticks, lengths }) => ticks.every((n, i) => i ? ticks[i - 1] < n : !n) &&
    lengths.every(d => ticks.some(n => ticks.includes(n + d)))),
  reflection: z.strictObject({ items: pair(object), people: names(2), paper: count }),
  clothing: z.strictObject({ ...crop, parts: z.array(part).length(3).refine(unique), questions: questions(3) }),
  bodyRecord: z.strictObject({ parts: z.array(part).length(4).refine(unique), extra: word(3), choice: part }),
  stride: z.strictObject({ ...crop, spans: size(2, 6), steps: size(1, 4), questions: questions(2) }),
  bodyUnits: z.strictObject({ ...crop, parts: z.array(z.enum(unitNames)).length(7).refine(unique), questions: questions(7) }),
  partners: z.strictObject({ columns: names(4), extra: pair(word(4)), tool }),
  fit: z.strictObject({ ...crop, sources: names(3, 16), targets: names(3, 2),
    scenes: z.array(z.enum(['弯路', '树干', '福字'])).length(3).refine(unique) }),
  objectRecord: z.strictObject({ span: size(5, 30), desk: size(2, 6), screen: size(2, 10), counts, example: word(5) })
    .refine(m => m.screen % 2 === 0),
  heads: z.strictObject({ heights: z.array(size(3, 8)).length(5) }),
  ancient: z.strictObject({ ...crop, divisions: size(2, 20), questions: questions(3) }),
} satisfies Record<DistanceTask, z.ZodType>;

export type DistanceMaterial = { [K in DistanceTask]: z.infer<typeof schemas[K]> };
export type DistanceData = { [K in DistanceTask]: { task: K; material: DistanceMaterial[K] } }[DistanceTask];
type Source = Extract<GuideActivity, { layout: 'lengthLesson' }>;

export function validDistanceMaterial(task: DistanceTask, value: unknown, key?: string[]) {
  if (!schemas[task].safeParse(value).success) return false;
  const p = { task, material: value } as DistanceData;
  const values = distanceValues(p, key);
  const { list, groups } = distanceLayouts[task];
  return !!values && values.length === (list ? itemCount(list, value) : groups.reduce((n, a) => n + a, 0));
}

export function publicDistance({ distanceKey, ...a }: Source, script: Partial<Pick<BookExplanation, 'follow' | 'methods'>>) {
  if (!validDistanceMaterial(a.task, a.material, distanceKey)) return;
  const p = a as Omit<typeof a, 'task' | 'material'> & DistanceData;
  if (script.methods && !distanceBoards(p, script.methods[0].steps, distanceKey)) return;
  if (script.follow && !distanceDemos(p, script.follow, distanceKey)) return;
  return p;
}
