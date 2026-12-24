/**
 * 数学题源稿里的交互约定。groups 依孩子的作答顺序列格名，fields 将每个主讲起点
 * 指到其中的一组空。讲法、题型和页码从原讲稿取得，示范答案只在家庭服务读取。
 */
import { validDistanceMaterial } from './book-distance-source.ts';
import { distanceLayouts, distanceTasks } from './book-distance-tasks.ts';
import { validCampusMaterial } from './book-campus-source.ts';
import { campusLayouts, campusTasks } from './book-campus-tasks.ts';
import { pairFields, validSortingMaterial } from './book-sorting-source.ts';
import { sortingLayouts, sortingTasks } from './book-sorting-tasks.ts';
import { validTimesMaterial } from './book-times-source.ts';
import { timesLayouts, timesTasks } from './book-times-tasks.ts';
import { validSharingMaterial } from './book-sharing-source.ts';
import { sharingLayouts, sharingTasks } from './book-sharing-tasks.ts';
import { comparePacks, relationLayout } from './book-relations.ts';
import { practiceMaterial } from './book-practice-source.ts';
import { practiceFields, practiceGroups, practiceTasks } from './book-practice.ts';
import { connectionFields, connectionTasks, productGroupSizes } from './book-connections.ts';
import { reviewGroups, reviewTasks, reviewParts, reviewCards, type ReviewTask } from './book-review.ts';
import { divisionPositions, studyTasks } from './book-study.ts';
import { illustrationProblem } from './book-illustration.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { reasoningMaterial, reviewMaterial, trackMaterial } from './book-exercise-material.ts';
import { z } from 'zod';
import type { Zone } from './zones.ts';
import { isBookCellName } from './regions.ts';
import { answerRegion, assignments, pageCellNames, tasks } from './book-reasoning.ts';

const position = z.number().min(0).max(1000);
const name = z.string().min(1).max(60).regex(/^[^\r\n]+$/);
const count = z.int().min(1).max(9);
const pair = z.tuple([count, count]);
const cells = {
  groups: z.array(z.array(name).min(1).max(10)).min(1).max(160),
  fields: z.array(z.array(z.int().min(0).max(1439)).min(1).max(10)).min(1).max(160),
  anchor: z.tuple([position, position]).optional(),
  pencil: position.optional(), extra: z.boolean().optional(), whole: z.boolean().optional(),
};
const headed = { ...cells, heading: name, badge: name };
const sequenced = { ...headed, sequence: z.array(z.int().min(0).max(159)).min(1).max(160) };
const quantity = z.int().min(1).max(99);
const expressions = z.array(z.string().regex(/^[1-9]\d?[+×÷−-][1-9]\d?$/)).min(1).max(48);
// 数量关系题只公开题面。相同包装数量必须能买够，按单价或总价比较都应有唯一选择。
const divide = { total: quantity, parts: count };
// 量词会印进题面和跟学，也供识图复核手写单位。第一项用来读写，其余是同义量词。
const unit = z.string().max(4).regex(/^\p{Script=Han}+$/u);
const itemUnits = z.record(name, z.array(unit).min(1).max(4).refine(words => new Set(words).size === words.length));
const relationModel = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('compare'), packs: z.array(z.tuple([count, quantity])).min(2).max(3), buy: count.optional() }),
  z.strictObject({ kind: z.literal('ask'), item: name, unit: unit.optional(), total: quantity, count, more: count }),
  z.strictObject({ kind: z.literal('shop'), items: z.array(z.tuple([name, count])).length(3),
    first: count, second: quantity, equivalent: name.optional(), units: itemUnits.optional() }),
  z.strictObject({ kind: z.literal('divide'), item: z.enum(['水杯', '拖把']), ...divide }),
  z.strictObject({ kind: z.literal('rules'), expressions: expressions.length(6) }),
  z.strictObject({ kind: z.literal('family'), each: count, groups: count }),
  z.strictObject({ kind: z.literal('split'), ...divide }),
  z.strictObject({ kind: z.literal('reflection'), subject: z.enum(['campus', 'body']).optional() }), z.strictObject({ kind: z.literal('contrast') }),
  z.strictObject({ kind: z.literal('brushes') }), z.strictObject({ kind: z.literal('draw') }),
]).refine(m => {
  const divisible = (n: number, d: number) => n % d === 0 && n / d <= 9;
  switch (m.kind) {
    case 'compare': {
      const { totals, best } = comparePacks(m.packs, m.buy);
      return new Set(m.packs.map(([n]) => n)).size === totals.length &&
        m.packs.every(([n, price]) => m.buy ? m.buy % n === 0 && price * m.buy / n <= 99 : divisible(price, n)) &&
        totals.lastIndexOf(totals[best]) === best;
    }
    case 'divide': case 'split': return divisible(m.total, m.parts);
    case 'family': return m.each !== m.groups;
    case 'ask': return divisible(m.total, m.count);
    case 'shop': {
      const names = m.items.map(([item]) => item);
      if (m.equivalent) names.push(m.equivalent);
      const { units } = m;
      return m.items.length === 3 && new Set(names).size === names.length &&
        (!units || Object.keys(units).length === names.length && names.every(item => Object.hasOwn(units, item))) &&
        (m.equivalent ? m.second <= 9 : divisible(m.second, m.items[1][1]) && divisible(m.second, m.items[2][1]));
    }
    case 'rules': return m.expressions.every((s, i) => {
      const expr = parseArithmetic(s);
      return expr?.op === '÷' && expr.b === (i % 2 ? 1 : expr.a);
    });
    default: return true;
  }
}, '数量关系与所求不符，或超出表内乘除范围');
export type RelationModel = z.infer<typeof relationModel>;
// 观察不写格。同一张图可以连续推导两步，回到原卷求助时仍应落到正确的一步。
const reviewFields: Record<ReviewTask, number[][]> = {
  facts: [[0], [1], [2], [3]], discs: [[], [], [], [0, 1]], partition: reviewParts.map((_, i) => [i]),
  order: [...reviewCards.map(() => []), ...reviewCards.map((_, i) => [i])],
  books: [[0, 1], [2, 3]], frame: [[], [], [0, 1]], cube: [[], [0, 1], [0, 1]],
  reverse: [[0], [0, 1], [2, 3]], balls: [[], [0, 1], [], [2, 3]], reflection: [[], [], []],
};
// 操作答卷的原始条件。正确的分割线和卡片顺序留给家庭服务推导。
export const PaperOperationSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('partition'), cols: count, rows: count,
    parts: z.array(z.int().min(2).max(81)).min(1).max(9) }),
  z.strictObject({ kind: z.literal('order'), cards: expressions }),
]).superRefine((op, ctx) => {
  if (op.kind === 'order') {
    const results = op.cards.map(card => parseArithmetic(card)?.result);
    if (results.length < 2 || results.length > 9 || results.includes(undefined) || new Set(results).size !== results.length)
      ctx.addIssue({ code: 'custom', message: '算式卡须能按不同得数排序' });
  } else if (op.parts.some(n => op.rows * op.cols % n)) {
    ctx.addIssue({ code: 'custom', message: '格子数不能按指定份数等分' });
  }
});
const figure = { ...headed, rows: count, cols: count,
  picture: z.tuple([name, position, position, position, position]) };
const illustrated = {
  ...headed, layout: z.literal('illustration'), printed: z.int().positive(),
  headings: z.array(name).min(1).max(2),
  pictures: z.array(figure.picture.nullable()).min(1).max(2).optional(),
};
// 原题面与教具参数一起交付。乘数空位只印等式，不能把求出的数写进公开索引。
const sentence = z.tuple([name, name]);
const twoBlanks = z.tuple([name, name, name]);
const illustration = z.discriminatedUnion('task', [
  z.strictObject({ ...illustrated, task: z.literal('apples'), total: z.literal([4, 6]), statements: z.tuple([sentence, sentence]) }),
  z.strictObject({ ...illustrated, task: z.literal('circles'), berryGroups: count.min(2).max(6), dotTotal: z.literal([6, 9]),
    statements: z.tuple([sentence, sentence]) }),
  z.strictObject({ ...illustrated, task: z.literal('brushes'), total: z.literal([6, 8, 10]), statements: z.tuple([twoBlanks, twoBlanks]) }),
  z.strictObject({ ...illustrated, task: z.literal('objects'), counts: z.tuple([count.min(2).max(7), count.min(2).max(7)]) }),
  z.strictObject({ ...illustrated, task: z.literal('keys') }),
  z.strictObject({ ...illustrated, task: z.literal('grid') }),
  z.strictObject({ ...illustrated, task: z.literal('cake'), slices: count.min(3).max(8).optional() }),
  z.strictObject({ ...illustrated, task: z.literal('products'), facts: z.array(pair).length(6) }),
  z.strictObject({ ...illustrated, task: z.literal('calendar'), weeks: z.tuple([count.max(4), count.max(4)]) }),
  z.strictObject({ ...illustrated, task: z.literal('links'), factor: count, leaves: z.array(count).length(5),
    flowers: z.array(quantity.max(81)).length(5) }),
  z.strictObject({ ...illustrated, task: z.literal('cards'), card: pair, example: pair }),
  z.strictObject({ ...illustrated, task: z.literal('fact'), facts: z.array(pair).length(12) }),
  z.strictObject({ ...illustrated, task: z.literal('group'),
    pairs: z.array(z.tuple([count.max(8), count.min(2).max(8)])).length(3) }),
  z.strictObject({ ...illustrated, task: z.literal('jump'), jumps: z.array(z.tuple([quantity, z.int().min(-9).max(9)])).length(2) }),
  z.strictObject({ ...illustrated, task: z.literal('petals'), factor: count }),
  z.strictObject({ ...illustrated, task: z.literal('missing'), equations: z.array(name).length(6) }),
]);
export const GuideActivitySchema = z.discriminatedUnion('layout', [
  z.strictObject({ ...sequenced, layout: z.literal('lengthLesson'), task: z.enum(distanceTasks),
    material: z.record(z.string(), z.unknown()).optional(), distanceKey: z.array(z.string().min(1).max(36)).min(1).max(7).optional(),
    groups: z.array(z.array(name).min(1).max(7)).max(3), notes: z.array(name).min(1).max(10).optional(),
    fields: z.array(z.array(z.int().min(0).max(7)).max(4)).min(1).max(11) })
    .refine(a => a.material === undefined ? a.distanceKey === undefined : validDistanceMaterial(a.task, a.material, a.distanceKey),
      '长度题的题面条件或判题依据与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('campus'), task: z.enum(campusTasks),
    material: z.record(z.string(), z.unknown()).optional(), clueAnswers: z.array(z.string().min(1).max(14)).length(4).optional(),
    groups: z.array(z.array(name).min(1).max(6)).max(4), notes: z.array(name).length(4).optional(),
    fields: z.array(z.array(z.int().min(0).max(9)).max(4)).min(1).max(8) })
    .refine(a => a.material === undefined ? a.clueAnswers === undefined : validCampusMaterial(a.task, a.material, a.clueAnswers),
      '校园小导游的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('sorting'), task: z.enum(sortingTasks),
    material: z.record(z.string(), z.unknown()).optional(),
    groups: z.array(z.array(name).min(1).max(18)).max(4),
    fields: z.array(z.array(z.int().min(0).max(17)).max(18)).min(1).max(8) })
    .refine(a => a.material === undefined || validSortingMaterial(a.task, a.material), '分类与整理的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('timesLesson'), task: z.enum(timesTasks),
    material: z.record(z.string(), z.unknown()).optional(), answerUnits: z.array(z.string().regex(/^\p{Script=Han}{1,3}$/u)).min(1).max(3).optional(),
    groups: z.array(z.array(name).min(1).max(8)).max(33),
    fields: z.array(z.array(z.int().min(0).max(32)).max(8)).min(1).max(40) })
    .refine(a => a.material === undefined || validTimesMaterial(a.task, a.material), '表内乘法的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('sharingLesson'), task: z.enum(sharingTasks),
    material: z.record(z.string(), z.unknown()).optional(),
    groups: z.array(z.array(name).min(1).max(4)).max(3),
    fields: z.array(z.array(z.int().min(0).max(10)).max(4)).min(1).max(9) })
    .refine(a => a.material === undefined || validSharingMaterial(a.task, a.material), '平均分与求商的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('relations'), model: relationModel,
    groups: z.array(z.array(name).min(1).max(6)).max(4),
    fields: z.array(z.array(z.int().min(0).max(9)).max(5)).min(1).max(12) }),
  z.strictObject({ ...sequenced, layout: z.literal('practice'), task: z.enum(practiceTasks),
    material: practiceMaterial.optional(), measureUnits: z.array(z.enum(['米', '厘米'])).length(5).optional(),
    fields: z.array(z.array(z.int().min(0).max(19)).max(5)).min(1).max(13) }),
  // 观察和讲故事可以没有答卷，表格里按行讲规律和单格求助共用一张纸。
  z.strictObject({ ...sequenced, layout: z.literal('connections'), task: z.enum(connectionTasks),
    groups: z.array(z.array(name).min(1).max(8)).max(56),
    fields: z.array(z.array(z.int().min(0).max(157)).max(81)).min(1).max(16) }),
  z.strictObject({ ...sequenced, layout: z.literal('review'), task: z.enum(reviewTasks), material: reviewMaterial.optional(),
    operation: PaperOperationSchema.optional(),
    groups: z.array(z.array(name).min(1).max(9)).max(20),
    fields: z.array(z.array(z.int().min(0).max(179)).max(9)).min(1).max(160) }),
  z.strictObject({ ...sequenced, layout: z.literal('study'), task: z.enum(studyTasks),
    groups: z.array(z.array(name).min(1).max(9)).max(160),
    fields: z.array(z.array(z.int().min(0).max(1439)).max(9)).min(1).max(160) }),
  z.strictObject({ ...sequenced, layout: z.literal('word'), model: z.enum(['pencils', 'caps', 'prices', 'pots']),
    numbers: z.tuple([quantity, quantity, quantity]), extra: z.literal(true), whole: z.literal(true) }),
  z.strictObject({ ...sequenced, layout: z.literal('arithmetic'), expressions }),
  z.strictObject({ ...sequenced, layout: z.literal('tracks'), material: trackMaterial.optional() }),
  z.strictObject({ ...sequenced, layout: z.literal('lotus'), expressions, flowers: z.array(count).length(3), extra: z.literal(true) }),
  z.strictObject({ ...headed, layout: z.literal('reasoning'), task: z.enum(tasks), material: reasoningMaterial.optional(),
    relay: z.strictObject({ factor: count, rows: z.int().min(3).max(9), targets: pair }).optional(),
    fingers: z.strictObject({ examples: z.tuple([count, count, count, count]), target: count }).optional(),
    poster: z.strictObject({ rows: count, cols: count, newRows: count }).optional() }),
  z.strictObject({ ...cells, layout: z.literal('custom') }),
  z.strictObject({ ...headed, layout: z.literal('array'), rows: count, cols: count, picture: figure.picture.optional(), long: z.array(name) }),
  z.strictObject({ ...headed, layout: z.literal('meaning'), rows: count.optional(), cols: count.optional(), picture: figure.picture.optional() }),
  z.strictObject({ ...headed, layout: z.literal('multiples'), motif: z.enum(['tangram', 'petals', 'plum', 'recall']),
    factor: count, picture: figure.picture.optional(), gaps: z.array(name).min(1).max(9).optional(),
    lines: z.array(z.array(name).length(4)).max(16).optional() }),
  z.strictObject({ ...headed, layout: z.literal('family'), facts: z.array(z.tuple([count, count, count])).length(3) }),
  z.strictObject({ ...headed, layout: z.literal('missing'),
    equations: z.array(z.string().regex(/^(?:[1-9]×_=[1-9]\d?|[1-9]\d?÷[1-9]=_)$/)).length(6).optional() }),
  z.strictObject({ ...headed, layout: z.literal('machine'),
    machines: z.array(z.strictObject({ divisor: count, inputs: z.array(quantity).length(4) })).length(2).optional() }),
  z.strictObject({ ...headed, layout: z.literal('game'), card: pair, examples: z.array(pair).length(2).optional() }),
  z.strictObject({ ...headed, layout: z.literal('share'), total: z.int().min(2).max(36),
    item: z.enum(['yogurt', 'honey', 'banana']), parts: z.array(count).min(1).max(9) }),
  z.strictObject({ ...headed, layout: z.literal('quotient'), withResult: z.boolean(),
    facts: z.array(z.tuple([z.int().min(1).max(81), count])).min(1).max(4), gaps: z.array(name).min(1).max(4) }),
  z.strictObject({ ...figure, layout: z.literal('baskets') }),
  z.strictObject({ ...figure, layout: z.literal('dotFacts') }),
]).or(illustration);
export type GuideActivity = z.infer<typeof GuideActivitySchema>;
type Item = Pick<Zone, 'kind' | 'regions' | 'teacher' | 'explanation'>;

// 各单元用自己的表描述逐问格序。校验时只需每组格数、主讲映射和印在书上的格数。
export function lessonLayout(a?: GuideActivity) {
  switch (a?.layout) {
    case 'lengthLesson': return distanceLayouts[a.task];
    case 'campus': return campusLayouts[a.task];
    case 'sharingLesson': return sharingLayouts[a.task];
    case 'sorting': {
      const { groups, fields: steps, printed } = sortingLayouts[a.task];
      const fields = a.task === 'pairs' ? steps.map((row, i) => i === 2 ? pairFields(a) : row) : steps;
      return { groups, fields, printed: printed.length };
    }
    case 'timesLesson': {
      const { rows, fields, extra } = timesLayouts[a.task];
      return { groups: rows.map(row => row.length), fields, printed: extra ? 0 : rows.flat().length };
    }
    case 'relations': {
      const { rows, fields, printed } = relationLayout(a.model);
      return { groups: rows.map(row => row.length), fields, printed: printed.length };
    }
  }
}

export function activityProblems(q: Item): string[] {
  const a = q.teacher?.activity;
  if (!a) return q.teacher?.feedback ? ['交卷讲评缺少互动题配置'] : [];
  const method = q.explanation?.methods[0], teaching = q.teacher?.teaching;
  if (!method || !teaching || !q.teacher?.prep?.some(p => p.method === method.id)) return ['互动题缺少主讲法或逐问备课'];
  const errors: string[] = [];
  if (a.layout === 'illustration') {
    const issue = illustrationProblem(a);
    if (issue) errors.push(issue);
  }
  const starts = method.steps.filter((s, i) => !i || s.hit);
  if (starts.length !== a.fields.length || starts.length !== teaching.parts.length ||
    starts.some(s => !s.hit || !teaching.parts.some(p => p.hit === s.hit)))
    errors.push('主讲起点、作答映射和逐问备课没有一一对应');
  const ids = a.groups.flat(), used = new Set(a.fields.flat());
  if (a.layout === 'campus' || a.layout === 'lengthLesson') {
    const notes = a.notes ?? [];
    const needed = a.layout === 'lengthLesson' ? distanceLayouts[a.task].notes : a.task === 'record' ? 4 : 0;
    if (notes.length !== needed || new Set(notes).size !== notes.length ||
        notes.some(id => !isBookCellName(id) || ids.includes(id))) errors.push('实地观察记录应与交卷格分开');
  }
  if (ids.some(id => !isBookCellName(id))) errors.push('答题格名不能保存原笔，请用字母、汉字或数字开头，只用这些字符或连字符，最多 41 字');
  const layout = lessonLayout(a);
  const crossesGroups = (indices: number[]) => {
    if (a.layout === 'lotus' || a.layout === 'connections' || (a.layout === 'practice' && a.task === 'homes') ||
        ((a.layout === 'review' || layout) && !indices.length) ||
        (a.layout === 'study' && (!indices.length || a.task === 'divisionTable'))) return false;
    return !a.groups.some(group => indices.every(i => group.includes(ids[i])));
  };
  if (new Set(ids).size !== ids.length || used.size !== ids.length || ids.some((_, i) => !used.has(i)) ||
      a.fields.some(indices => indices.length !== new Set(indices).size || crossesGroups(indices)))
    errors.push('答题格重复、遗漏或跨组');
  if ('sequence' in a) {
    // 同一幅图可有多个反查入口。整表按规律讲，其余主线覆盖所有作答格。
    const covered = new Set(a.sequence.flatMap(i => a.fields[i] ?? []));
    if (a.sequence[0] !== 0 || a.sequence.some((v, i) => v >= a.fields.length || (i > 0 && v <= a.sequence[i - 1])) ||
        (a.layout !== 'study' && covered.size !== ids.length)) errors.push('跟学顺序重复、越界或遗漏作答格');
    const shape = (sizes: number[]) => a.groups.length === sizes.length && sizes.every((n, i) => a.groups[i].length === n);
    const mapped = (index: number, ...expected: number[]) => a.fields[index]?.join(',') === expected.join(',');
    if (layout) {
      const { groups, fields, printed } = layout;
      if (!shape(groups) || a.whole || !!a.extra !== (!!ids.length && !printed) ||
          (a.pencil !== undefined) !== (printed < ids.length) || !!q.teacher?.feedback !== !!ids.length)
        errors.push('答格、入口或讲评与题型不符');
      // 自评每行可单独选择，题号只引入这一页，不逐行替孩子做选择。
      const main = a.layout === 'relations' && a.model.kind === 'reflection' ? 1 : fields.length;
      if (a.fields.length !== fields.length || a.sequence.length !== main ||
          fields.some((row, i) => !mapped(i, ...row))) errors.push('小问没有对应到自己的作答格');
    } else if (a.layout === 'practice') {
      const fields = practiceFields[a.task], extra = a.task === 'factsLife' || a.task === 'poultry';
      if (!shape(practiceGroups[a.task]) || !!a.extra !== extra || (a.pencil !== undefined) !== extra ||
          a.whole || !q.teacher?.feedback || q.kind !== 'problem') errors.push('复习练习缺少对应的答格、入口或讲评');
      if (a.fields.length !== fields.length || a.sequence.length !== fields.length ||
          fields.some((row, i) => !mapped(i, ...row))) errors.push('复习练习的讲解与作答位置不符');
    } else if (a.layout === 'connections') {
      const products = a.task === 'products', fields = connectionFields(a.task);
      if (!shape(products ? productGroupSizes : []) || a.extra || a.whole || (a.pencil !== undefined) !== products ||
          q.kind !== (products ? 'problem' : 'column') || !!q.teacher?.feedback !== products)
        errors.push('整理复习栏目只跟学，乘法表须配原格、附卷和讲评');
      if (a.fields.length !== fields.length || a.sequence.length !== fields.length ||
          fields.some((row, i) => !mapped(i, ...row))) errors.push('整理复习的观察顺序和答格不匹配');
    } else if (a.layout === 'review') {
      const op = a.operation;
      const fields = reviewFields[a.task];
      if (a.fields.length !== fields.length || a.sequence.length !== fields.length || fields.some((row, i) => !mapped(i, ...row)))
        errors.push('单元练习的观察、推导与作答顺序不符');
      // 这两张教具印在原书上。操作参数必须和原图及讲解所用的格子、算式一致。
      if (a.task === 'partition' ? op?.kind !== 'partition' || op.cols !== 4 || op.rows !== 2 || op.parts.join() !== reviewParts.join()
        : a.task === 'order' ? op?.kind !== 'order' || op.cards.join() !== reviewCards.join() : !!op)
        errors.push('操作答卷与原题图形或算式不符');
      const extra = a.task !== 'order' && a.task !== 'reflection';
      if (!shape(reviewGroups[a.task]) || !!a.extra !== extra || (!extra && a.pencil !== undefined) || a.whole)
        errors.push('单元练习的作答位置或页边入口不符');
      if (!!ids.length !== !!q.teacher?.feedback || (!ids.length && q.kind !== 'column'))
        errors.push('独立练习须备讲评，回顾栏目只跟学');
    } else if (a.layout === 'study') {
      const table = divisionPositions();
      const sizes = a.task === 'bands' ? [3, 3, 3, 3] : a.task === 'symbols' ? [2, 2] :
        a.task === 'triangle' ? [2, 1, 1, 1] : a.task === 'divisionTable'
          ? Array.from({ length: 9 }, (_, i) => table.filter(([r]) => r === i + 1).length) : [];
      if (!shape(sizes) || a.extra || a.pencil !== undefined || !!a.whole !== (a.task === 'bands'))
        errors.push('图表与答卷的分组不符');
      if (!!ids.length !== !!q.teacher?.feedback) errors.push('可交卷任务须备讲评，纯跟学栏目不设讲评');
      // 大表按行列讲规律，单格逐一保留反查入口。其余任务的主线要讲到所有待写位置。
      const at = (row: number, col: number) => table.findIndex(([r, c]) => r === row && c === col);
      const last = table.length + 2;
      const steps = { bands: 8, symbols: 4, history: 4, recall: 4, triangle: 9, divisionTable: last + 4, hideCell: 2 };
      const order = a.task === 'divisionTable' ? [0, 1, 2, last, last + 1, last + 2, last + 3]
        : Array.from({ length: steps[a.task] }, (_, i) => i);
      if (a.fields.length !== steps[a.task] || a.sequence.join() !== order.join()) errors.push('图表的观察步骤和接讲顺序不符');
      const mismatch = a.task === 'divisionTable'
        ? !mapped(0) || !mapped(1) || table.some((_, i) => !mapped(i + 2, i)) || !mapped(last) || !mapped(last + 1) ||
          !mapped(last + 2, at(6, 4), at(6, 6)) || !mapped(last + 3, at(5, 5), at(7, 5))
        : a.task === 'triangle'
          ? !mapped(0) || !mapped(1, 0, 1) || !mapped(2, 2) || !mapped(3, 3) || !mapped(4, 4) || a.fields.slice(5).some(f => f.length)
          : a.task === 'bands' ? sizes.some((_, i) => !mapped(2 * i, i * 3, i * 3 + 1) || !mapped(2 * i + 1, i * 3 + 2))
            : a.task === 'symbols' && ids.some((_, i) => !mapped(i, i));
      if (mismatch) errors.push('作答位置缺少对应的讲解');
    } else if (a.layout === 'word') {
      const [x, y, z] = a.numbers;
      const total = a.model === 'pencils' ? x * y : x;
      const small = (n: number) => Number.isInteger(n) && n >= 2 && n <= 9;
      const valid = small(y) && small(total / y) && small(z) && (a.model === 'pots' ? y > z :
        a.model === 'prices' || small(total / z));
      if (!valid || !shape([4]) || a.sequence.length !== 2 || !mapped(0, 0, 2) || !mapped(a.sequence[1], 1, 3) ||
        a.fields.some((_, i) => !mapped(i, 0, 2) && !mapped(i, 1, 3))) errors.push('两步题的数量或算式与答句不匹配');
    } else {
      const track = a.layout === 'tracks' && a.material;
      const offset = a.layout === 'tracks' && (!track || track.printedFirst) ? 1 : 0;
      if (a.sequence.length !== ids.length + offset || a.sequence.some((v, i) => v !== i || !mapped(i, Math.max(0, i - offset))) ||
          a.fields.length !== a.sequence.length + (a.layout === 'lotus' ? a.flowers.length : 0) || a.whole)
        errors.push('连续讲解与独立作答顺序不符');
      if (a.layout === 'tracks' && (a.extra || track && !shape([
        ...track.runners.map(({ stride }, i) => track.finish / stride - (i ? 0 : offset)),
        track.comparisons.length, track.measures.length,
      ]))) errors.push('跳格图与比较题的空格数不符');
      if (a.layout === 'arithmetic' && (a.extra || ids.length !== a.expressions.length ||
          a.expressions.some((exp, i) => !parseArithmetic(exp) || exp.replace('−', '-') !== starts[i]?.hit?.replace('−', '-'))))
        errors.push('口算题面与讲稿不符或超出表内乘除及百以内加减范围');
      if (a.layout === 'lotus') {
        const results = a.expressions.map(exp => exp.includes('÷') ? parseArithmetic(exp)?.result : undefined);
        if (!shape([6, 6]) || ids.length !== results.length || new Set(a.flowers).size !== a.flowers.length ||
            results.some(n => !n || !a.flowers.includes(n)) || a.flowers.some(n => {
              const index = starts.findIndex(s => s.hit === n + '的莲花');
              return index < ids.length || !mapped(index, ...results.flatMap((v, i) => v === n ? [i] : []));
            })) errors.push('荷叶算式、花朵与反查入口不符');
      }
    }
  }
  // 讲稿仍逐格示范。底下印有等号的四格在孩子作答时合成一个整式，不能跨行或跨问。
  const lines = a.layout === 'multiples' ? a.lines ?? [] : [];
  // 一组纽扣逐粒点选，不占手写行的九个位置。
  const rowLimit = a.layout === 'sorting' && a.task === 'buttons' ? sortingLayouts.buttons.groups[0] : 9;
  const joined = new Set(lines.flatMap(line => line.slice(1)));
  if (new Set(lines.flat()).size !== lines.length * 4 || lines.some(line => {
    const row = a.groups.find(group => group.includes(line[0]));
    return !row || line.some((id, i) => row[row.indexOf(line[0]) + i] !== id) ||
      a.fields.some(ix => ix.some(i => line.includes(ids[i])) && !line.every(id => ix.includes(ids.indexOf(id))));
  }) || a.groups.some(row => row.filter(id => !joined.has(id)).length > rowLimit)) errors.push('整行算式跨组、重复或作答格过多');
  if (a.layout === 'multiples') {
    const factor = { tangram: 7, petals: 8, recall: 8, plum: 9 }[a.motif];
    const recall = a.motif === 'recall';
    const expectedStarts = recall ? ids.length : factor + Number(a.motif === 'plum');
    if (a.factor !== factor || a.fields.length !== expectedStarts ||
        lines.length !== (a.motif === 'petals' ? 2 * factor - 5 : 0) ||
        (recall ? a.groups.length !== 1 || a.gaps?.length !== ids.length || a.gaps.some(g => !/^(_[一二三四五六七八九十得]+|[一二三四五六七八九]+_)$/.test(g))
          : a.groups.length !== factor - 1 || a.gaps)) errors.push('口诀与图组、算式或留空不符');
    if (a.fields.some((row, i) => {
      const group = recall ? [ids[i]] : a.groups[Math.min(Math.max(0, i - 1), factor - 2)];
      return !group || row.length !== group.length || row.some((index, j) => ids[index] !== group[j]);
    })) errors.push('口诀起点与对应行不符');
  }
  // 同一格可以由总讲和专讲共用，但某一步不能偷偷把答案写到下一问。
  let part = -1;
  for (const [i, step] of method.steps.entries()) {
    if (!i || step.hit) part++;
    if (step.write?.some(w => !a.fields[part]?.some(j => ids[j] === w.at))) {
      errors.push('示范写入了当前小问以外的格子');
      break;
    }
  }
  const regions = q.regions ?? [];
  const printed = pageCellNames(a);
  if ((a.extra && a.pencil === undefined) || regions.length !== printed.length ||
    printed.some(id => !regions.some(r => r.id === id && answerRegion(r))))
    errors.push('作答格与原题不符，附卷需页边入口');
  if (a.layout === 'reasoning') {
    const def = assignments[a.task];
    if (def.groups !== a.groups.length || a.groups.some(g => g.length !== def.row.length) ||
        !!a.extra !== (def.paper === 'extra') || !!a.whole !== def.whole || def.starts !== a.fields.length)
      errors.push('独立任务与答题顺序、整组批改或讲解起点不符');
    // 两步题先写两道算式，再填答句的两个数。同组里的两问也不能错接。
    if (a.fields.some((ix, i) => {
      const step = a.task === 'transfer' ? Math.floor(i / 2) : i;
      const expected = a.task === 'compare' || a.task === 'transfer' ? [step, step + 2]
        : a.task === 'pairs' ? [i] : def.row.map((_, j) => (def.groups === 1 ? 0 : i * def.row.length) + j);
      return ix.length !== expected.length || ix.some((v, k) => v !== expected[k]);
    })) errors.push('本问没有对应到自己的算式与作答位置');
  }
  if ('picture' in a && a.picture && (a.picture[1] >= a.picture[3] || a.picture[2] >= a.picture[4])) errors.push('原图范围无效');
  if (a.layout === 'share' && (a.parts.length !== ids.length || a.parts.some(n => n < 2 || a.total % n)))
    errors.push('平均分份数与总数、格数不符');
  if (a.layout === 'quotient' && (a.gaps.length !== a.facts.length || ids.length !== a.facts.length * (a.withResult ? 3 : 2) ||
    a.facts.some(([total, each]) => total % each || total / each > 9) || a.gaps.some(g => g.split('_').length !== 2)))
    errors.push('口诀题的留空与算式不符');
  if ((a.layout === 'dotFacts' && ids.length !== 3) || (a.layout === 'baskets' && ids.length !== 2))
    errors.push('图与乘除算式的格数不符');
  return errors;
}
