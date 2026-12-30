/** 数学题稿的交互契约。核对跟学入口、笔迹权限与原书位置，示范和答案仅进入教师稿。 */
import { mathMaterial, mathLessonProblem } from './book-lesson-material.ts';
import { FIELD_LIMIT as mathGroupLimit } from './book-sheet.ts';
import { mathMapping } from './book-lesson-part.ts';
import { exploreLayout, exploreMaterial, exploreProblem } from './book-explore-source.ts';
import { isShopTask } from './book-shop.ts';
import { exerciseLimit, rowLimit as handwritingLimit } from './book-exercise-slots.ts';
import { validDistanceMaterial } from './book-distance-source.ts';
import { distanceTasks } from './book-distance-tasks.ts';
import { validCampusMaterial } from './book-campus-source.ts';
import { campusTasks } from './book-campus-tasks.ts';
import { validSortingMaterial } from './book-sorting-source.ts';
import { sortingButtons, sortingTasks } from './book-sorting-tasks.ts';
import { validTimesMaterial } from './book-times-source.ts';
import { timesTasks } from './book-times-tasks.ts';
import { validSharingMaterial } from './book-sharing-source.ts';
import { sharingTasks } from './book-sharing-tasks.ts';
import { relationModel, wordMaterial } from './book-relation-source.ts';
import { words } from './book-exercise-words.ts';
import { isQuestionTask } from './book-practice-combinations.ts';
import { practiceMaterial } from './book-practice-source.ts';
import { practiceTasks } from './book-practice.ts';
import { connectionTasks } from './book-connections.ts';
import { reviewTasks } from './book-review.ts';
import { validStudy, validConnection } from './book-study-source.ts';
import { studyTasks } from './book-study.ts';
import { figureMaterial, multipleMaterial } from './book-figure-material.ts';
import { box, reasoningMaterial, reviewMaterial, trackMaterial } from './book-exercise-material.ts';
import { z } from 'zod';
import { exerciseRegions } from './book-regions.ts';
import type { Zone } from './zones.ts';
import { isBookCellName } from './regions.ts';
import { answerRegion, pageCellNames, nestedCells, tasks } from './book-reasoning.ts';

const position = z.number().min(0).max(1000);
const name = z.string().min(1).max(60).regex(/^[^\r\n]+$/);
const count = z.int().min(1).max(9);
const pair = z.tuple([count, count]);
// 印刷格可并成整行算式。独立手写的一组最多九处，口算、缺数式和除法机器都按手写格计数。
const cells = {
  groups: z.array(z.array(name).min(1).max(10)).min(1).max(160),
  fields: z.array(z.array(z.int().min(0).max(1439)).min(1).max(10)).min(1).max(160),
  anchor: z.tuple([position, position]).optional(),
  pencil: position.optional(), extra: z.boolean().optional(), whole: z.boolean().optional(),
};
const headed = { ...cells, heading: name, badge: name };
const sequenced = { ...headed, sequence: z.array(z.int().min(0).max(159)).min(1).max(160) };
// 逐项练习不因单元不同而改上限。各题型的组合格、观察入口和附卷仍按相应布局核对。
const itemGroups = z.array(z.array(name).min(1).max(handwritingLimit)).max(exerciseLimit);
const itemFields = (width: number) => z.array(z.array(z.int().min(0).max(exerciseLimit - 1)).max(width))
  .min(1).max(exerciseLimit + 2);
const quantity = z.int().min(1).max(99);
const expressions = z.array(z.string().regex(/^[1-9]\d?[+×÷−-][1-9]\d?$/)).min(1).max(48);

// 只有三种原图需要制稿端从示范教具补齐公开尺寸。尺寸有界，不接受附带字段。
export const GuidanceDiagramSchema = z.union([
  z.strictObject({ octaves: count }),
  z.strictObject({ rows: count.min(3).max(5), cols: count.min(3), side: count.min(3).max(5) }),
  z.strictObject({ groups: count.max(7), berries: count.max(7), slices: count.min(3).max(8) })
    .refine(d => d.berries < d.slices),
]);
export type GuidanceDiagram = z.infer<typeof GuidanceDiagramSchema>;

// 操作答卷只接收有界的印刷参数，分图的区域不能重叠。
export const PaperOperationSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('partition'), cols: count, rows: count,
    parts: z.array(z.int().min(2).max(81)).min(1).max(9), boxes: z.array(box).min(1).max(9).optional() }),
  z.strictObject({ kind: z.literal('order'), cards: expressions.min(2).max(9), direction: z.enum(['ascending', 'descending']).optional() }),
]).superRefine((op, ctx) => {
  if (op.kind === 'partition' && op.boxes && (op.boxes.length !== op.parts.length || op.boxes.some(([l, t, r, b], i, boxes) =>
    boxes.slice(i + 1).some(([x, y, u, v]) => x < r && u > l && y < b && v > t)))) {
    ctx.addIssue({ code: 'custom', message: '分图的原页位置须逐一给出且不能重叠' });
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
  z.strictObject({ ...illustrated, task: z.literal('apples'), material: figureMaterial.apples.optional(), total: quantity.max(12), statements: z.tuple([sentence, sentence]) }),
  z.strictObject({ ...illustrated, task: z.literal('circles'), material: figureMaterial.circles.optional(), berryGroups: count.min(2).max(6), dotTotal: quantity.max(12),
    statements: z.tuple([sentence, sentence]) }),
  z.strictObject({ ...illustrated, task: z.literal('brushes'), material: figureMaterial.brushes.optional(), total: quantity.max(12), statements: z.tuple([twoBlanks, twoBlanks]) }),
  z.strictObject({ ...illustrated, task: z.literal('objects'), material: figureMaterial.objects.optional(), counts: z.tuple([count.min(2).max(7), count.min(2).max(7)]) }),
  z.strictObject({ ...illustrated, task: z.literal('keys'), material: figureMaterial.keys.optional() }),
  z.strictObject({ ...illustrated, task: z.literal('grid') }),
  z.strictObject({ ...illustrated, task: z.literal('cake'), material: figureMaterial.cake.optional(), slices: count.min(3).max(8).optional() }),
  z.strictObject({ ...illustrated, task: z.literal('products'), facts: z.array(pair).length(6) }),
  z.strictObject({ ...illustrated, task: z.literal('calendar'), material: figureMaterial.calendar.optional(), weeks: z.tuple([count.max(4), count.max(4)]) }),
  z.strictObject({ ...illustrated, task: z.literal('links'), material: figureMaterial.links.optional(), factor: count, leaves: z.array(count).length(5),
    flowers: z.array(quantity.max(81)).length(5) }),
  z.strictObject({ ...illustrated, task: z.literal('cards'), card: pair, example: pair }),
  z.strictObject({ ...illustrated, task: z.literal('fact'), facts: z.array(pair).length(12) }),
  z.strictObject({ ...illustrated, task: z.literal('group'), material: figureMaterial.group.optional(),
    pairs: z.array(z.tuple([count.max(8), count.min(2).max(8)])).length(3) }),
  z.strictObject({ ...illustrated, task: z.literal('jump'), jumps: z.array(z.tuple([quantity, z.int().min(-9).max(9)])).length(2) }),
  z.strictObject({ ...illustrated, task: z.literal('petals'), material: figureMaterial.petals.optional(), factor: count }),
  z.strictObject({ ...illustrated, task: z.literal('missing'), equations: z.array(name).length(6) }),
]);
export const GuideActivitySchema = z.discriminatedUnion('layout', [
  z.strictObject({ ...sequenced, ...mathMaterial, layout: z.literal('mathLesson'), notes: z.array(name).min(1).max(64).optional(),
    groups: z.array(z.array(name).min(1).max(mathGroupLimit)).max(64),
    fields: z.array(z.array(z.int().min(0).max(255)).max(mathGroupLimit)).min(1).max(64) }),
  z.strictObject({ ...sequenced, layout: z.literal('explore'), ...exploreMaterial,
    groups: z.array(z.array(name).min(1).max(handwritingLimit)).max(64),
    fields: z.array(z.array(z.int().min(0).max(575)).max(handwritingLimit)).min(1).max(64) }),
  z.strictObject({ ...sequenced, layout: z.literal('lengthLesson'), task: z.enum(distanceTasks),
    material: z.record(z.string(), z.unknown()).optional(), distanceKey: z.array(z.string().min(1).max(36)).min(1).max(exerciseLimit).optional(),
    groups: itemGroups, notes: z.array(name).min(1).max(10).optional(),
    fields: itemFields(4) })
    .refine(a => a.material === undefined ? a.distanceKey === undefined : validDistanceMaterial(a.task, a.material),
      '长度题的题面条件或判题依据与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('campus'), task: z.enum(campusTasks),
    material: z.record(z.string(), z.unknown()).optional(), clueAnswers: z.array(z.string().min(1).max(14)).length(4).optional(),
    groups: z.array(z.array(name).min(1).max(6)).max(4), notes: z.array(name).length(4).optional(),
    fields: z.array(z.array(z.int().min(0).max(9)).max(4)).min(1).max(8) })
    .refine(a => a.material === undefined ? a.clueAnswers === undefined : validCampusMaterial(a.task, a.material),
      '校园小导游的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('sorting'), task: z.enum(sortingTasks),
    material: z.record(z.string(), z.unknown()).optional(),
    groups: z.array(z.array(name).min(1).max(18)).max(4),
    fields: z.array(z.array(z.int().min(0).max(17)).max(18)).min(1).max(8) })
    .refine(a => a.material === undefined || validSortingMaterial(a.task, a.material), '分类与整理的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('timesLesson'), task: z.enum(timesTasks),
    material: z.record(z.string(), z.unknown()).optional(), answerUnits: z.array(z.string().regex(/^\p{Script=Han}{1,3}$/u)).min(1).max(3).optional(),
    groups: itemGroups, fields: itemFields(8) })
    .refine(a => a.material === undefined ? !isShopTask(a.task) : validTimesMaterial(a.task, a.material), '表内乘法的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('sharingLesson'), task: z.enum(sharingTasks),
    material: z.record(z.string(), z.unknown()).optional(),
    groups: itemGroups, fields: itemFields(4) })
    .refine(a => a.material === undefined || validSharingMaterial(a.task, a.material), '平均分与求商的题面条件与题型不符'),
  z.strictObject({ ...sequenced, layout: z.literal('relations'), model: relationModel,
    groups: itemGroups, fields: itemFields(5), notes:z.array(name).min(1).max(11).optional() })
    .refine(a=>!a.notes || a.model.kind==='reflection' && a.notes.length===a.model.rows.length,
      '自评表每行对应一个自己记录的格子'),
  z.strictObject({ ...sequenced, layout: z.literal('practice'), task: z.enum(practiceTasks),
    material: practiceMaterial.optional(), measureUnits: z.array(z.enum(['米', '厘米'])).min(1).max(exerciseLimit).optional(),
    fields: itemFields(5) }).refine(a => !isQuestionTask(a.task) || !!a.material && 'questions' in a.material,
      '组合题须按小问列明条件和写法'),
  // 观察和讲故事可以没有答卷，表格里按行讲规律和单格求助共用一张纸。
  z.strictObject({ ...sequenced, layout: z.literal('connections'), task: z.enum(connectionTasks),
    material: z.record(z.string(), z.unknown()).optional(),
    groups: z.array(z.array(name).min(1).max(8)).max(56),
    fields: z.array(z.array(z.int().min(0).max(157)).max(81)).min(1).max(16) })
    .refine(a => a.material === undefined || validConnection(a.task, a.material), '关联题的图示或预印条件不符'),
  z.strictObject({ ...sequenced, layout: z.literal('review'), task: z.enum(reviewTasks), material: reviewMaterial.optional(),
    operation: PaperOperationSchema.optional(),
    groups: z.array(z.array(name).min(1).max(9)).max(20),
    fields: z.array(z.array(z.int().min(0).max(179)).max(9)).min(1).max(160) }),
  z.strictObject({ ...sequenced, layout: z.literal('study'), task: z.enum(studyTasks),
    material: z.record(z.string(), z.unknown()).optional(),
    groups: z.array(z.array(name).min(1).max(9)).max(160),
    fields: z.array(z.array(z.int().min(0).max(1439)).max(9)).min(1).max(160) })
    .refine(a => a.material === undefined || validStudy(a.task, a.material), '复习图表的数量或选格不符'),
  z.strictObject({ ...sequenced, layout: z.literal('word'), model: z.enum(['pencils', 'caps', 'prices', 'pots']),
    material: wordMaterial.optional(), numbers: z.tuple([quantity, quantity, quantity]), extra: z.literal(true), whole: z.literal(true) }),
  z.strictObject({ ...sequenced, layout: z.literal('arithmetic'), expressions }),
  z.strictObject({ ...sequenced, layout: z.literal('tracks'), material: trackMaterial.optional() }),
  z.strictObject({ ...sequenced, layout: z.literal('lotus'), expressions, flowers: z.array(count).length(3), extra: z.literal(true) }),
  z.strictObject({ ...headed, layout: z.literal('reasoning'), task: z.enum(tasks), material: reasoningMaterial.optional(),
    relay: z.strictObject({ factor: count, rows: z.int().min(3).max(9), targets: pair }).optional(),
    fingers: z.strictObject({ examples: z.tuple([count, count, count, count]), target: count }).optional(),
    poster: z.strictObject({ rows: count, cols: count, newRows: count, words: words.pose.optional() }).optional() }),
  z.strictObject({ ...headed, layout: z.literal('array'), rows: count, cols: count, picture: figure.picture.optional(), long: z.array(name) }),
  z.strictObject({ ...headed, layout: z.literal('meaning'), rows: count.optional(), cols: count.optional(), picture: figure.picture.optional() }),
  z.strictObject({ ...headed, layout: z.literal('multiples'), motif: z.enum(['tangram', 'petals', 'plum', 'recall']),
    factor: count.min(3), material: multipleMaterial.optional(), picture: figure.picture.optional(), gaps: z.array(name).min(1).max(9).optional(),
    lines: z.array(z.array(name).length(4)).max(16).optional() }),
  z.strictObject({ ...headed, layout: z.literal('family'), facts: z.array(z.tuple([count, count, count])).min(1).max(3) }),
  z.strictObject({ ...headed, layout: z.literal('missing'),
    equations: z.array(z.string().regex(/^(?:[1-9]×_=[1-9]\d?|[1-9]\d?÷[1-9]=_)$/)).min(1).max(handwritingLimit).optional() }),
  z.strictObject({ ...headed, layout: z.literal('machine'),
    machines: z.array(z.strictObject({ divisor: count, inputs: z.array(quantity).min(1).max(handwritingLimit) })).min(1).max(2)
      .refine(list => list.reduce((n, m) => n + m.inputs.length, 0) <= handwritingLimit, '除法机器合计最多九个输入').optional() }),
  z.strictObject({ ...headed, layout: z.literal('game'), card: pair, examples: z.array(pair).length(2).optional() }),
  z.strictObject({ ...headed, layout: z.literal('share'), total: z.int().min(2).max(36),
    item: z.enum(['yogurt', 'honey', 'banana']), parts: z.array(count).min(1).max(9) }),
  z.strictObject({ ...headed, layout: z.literal('quotient'), withResult: z.boolean(),
    facts: z.array(z.tuple([z.int().min(1).max(81), count])).min(1).max(4), gaps: z.array(name).min(1).max(4) }),
  z.strictObject({ ...figure, layout: z.literal('baskets') }),
  z.strictObject({ ...figure, layout: z.literal('dotFacts') }),
]).or(illustration);
export type GuideActivity = z.infer<typeof GuideActivitySchema>;
// 格序在制包和孩子端都能读取。公开的随书题稿不包含教师核对列与判据。
export type LayoutActivity = GuideActivity | Omit<Extract<GuideActivity, { layout: 'mathLesson' }>, 'keys' | 'judges'>;
export type ActivityItem = Pick<Zone, 'kind' | 'regions' | 'teacher' | 'explanation'> & { children?: ActivityItem[] };

export function materialProblem(a: GuideActivity, script: NonNullable<ActivityItem['explanation']>, programReference: boolean) {
  if (a.layout === 'mathLesson') return mathLessonProblem(a, script);
  if (a.layout === 'explore') return exploreProblem(a, script, programReference);
}

export function activityProblems(q: ActivityItem, programReference = false): string[] {
  const a = q.teacher?.activity;
  if (!a) return q.teacher?.feedback ? ['交卷讲评缺少互动题配置'] : [];
  const method = q.explanation?.methods[0], teaching = q.teacher?.teaching;
  if (!method || !teaching || !q.teacher?.prep?.some(p => p.method === method.id)) return ['互动题缺少主讲法或逐问备课'];
  const errors: string[] = [];
  const issue = materialProblem(a, q.explanation!, programReference);
  if (issue) errors.push(issue);
  const starts = method.steps.filter((s, i) => !i || s.hit);
  if (starts.length !== a.fields.length || starts.length !== teaching.parts.length ||
    starts.some(s => !s.hit || !teaching.parts.some(p => p.hit === s.hit)))
    errors.push('主讲起点、作答映射和逐问备课没有一一对应');
  const ids = a.groups.flat(), used = new Set(a.fields.flat());
  if (a.layout === 'campus' || a.layout === 'lengthLesson' || a.layout === 'mathLesson' || a.layout === 'relations' && a.notes) {
    const notes = a.notes ?? [];
    if (notes.length && q.explanation?.methods.some(m => m.steps.some(step => step.write?.some(w => notes.includes(w.at)))))
      errors.push('讲解不能代填实地观察记录');
    if (new Set(notes).size !== notes.length ||
        notes.some(id => !isBookCellName(id) || ids.includes(id))) errors.push('实地观察记录应与交卷格分开');
  }
  if (ids.some(id => !isBookCellName(id))) errors.push('答题格名不能保存原笔，请用字母、汉字或数字开头，只用这些字符或连字符，最多 41 字');

  const crossesGroups = (indices: number[]) => {
    if (!indices.length || a.layout === 'lotus' || a.layout === 'connections' ||
        (a.layout === 'practice' && a.task === 'homes') || (a.layout === 'study' && a.task === 'divisionTable')) return false;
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

    // 通用答卷和探究记录直接声明每问的格序，不能借助换序写到其他问题。
    const layout = a.layout === 'mathLesson' ? mathMapping(a.parts, a.printed)
      : a.layout === 'explore' ? exploreLayout(a) : undefined;
    if (layout) {
      const { groups, fields, printed } = layout;
      if (groups.length !== a.groups.length || groups.some((n, i) => a.groups[i].length !== n) ||
          a.whole || !!a.extra !== (!!ids.length && !printed) ||
          (a.pencil !== undefined) !== (printed < ids.length) || !!q.teacher?.feedback !== !!ids.length)
        errors.push('答格、入口或讲评与题型不符');
      if (a.fields.length !== fields.length || a.sequence.length !== fields.length ||
          fields.some((row, i) => a.fields[i]?.join() !== row.join())) errors.push('小问没有对应到自己的作答格');
    }
  }
  // 讲稿仍逐格示范。底下印有等号的四格在孩子作答时合成一个整式，不能跨行或跨问。
  const lines = a.layout === 'multiples' ? a.lines ?? [] : [];
  // 纽扣逐粒点选。随书答卷按小问核对格序，普通手写行仍限制九个位置。
  const rowLimit = a.layout === 'sorting' && a.task === 'buttons' ? sortingButtons :
    a.layout === 'mathLesson' ? mathGroupLimit : handwritingLimit;
  const joined = new Set(lines.flatMap(line => line.slice(1)));
  if (new Set(lines.flat()).size !== lines.length * 4 || lines.some(line => {
    const row = a.groups.find(group => group.includes(line[0]));
    return !row || line.some((id, i) => row[row.indexOf(line[0]) + i] !== id) ||
      a.fields.some(ix => ix.some(i => line.includes(ids[i])) && !line.every(id => ix.includes(ids.indexOf(id))));
  }) || a.groups.some(row => row.filter(id => !joined.has(id)).length > rowLimit)) errors.push('整行算式跨组、重复或作答格过多');
  // 同一格可以由总讲和专讲共用，但某一步不能偷偷把答案写到下一问。
  let part = -1;
  for (const [i, step] of method.steps.entries()) {
    if (!i || step.hit) part++;
    if (step.write?.some(w => !a.fields[part]?.some(j => ids[j] === w.at))) {
      errors.push('示范写入了当前小问以外的格子');
      break;
    }
  }
  function allRegions(node: ActivityItem): NonNullable<ActivityItem['regions']> {
    return [...node.regions ?? [], ...(node.children ?? []).flatMap(allRegions)];
  }
  const regions = nestedCells(a) ? allRegions(q) : exerciseRegions(q);
  if(a.layout==='relations' && a.notes && a.model.kind==='reflection' && 'rows' in a.model) {
    const {rows}=a.model;
    if(a.notes.some((id,i)=>{
      const r=regions.find(v=>v.id===id);
      return !r || !rows[i] || rows[i].y<r.box[1] || rows[i].y>r.box[3];
    })) errors.push('自评原格必须按行与回忆卡对齐');
  }
  if (a.layout === 'explore') for (const p of a.parts) {
    const paint = p.work?.paint;
    if (!paint) continue;
    const [x, end, y] = paint.centers;
    if (!regions.some(({ id, kind, box: [l, t, r, b] }) =>
      id === paint.cell && kind === 'draw' && l <= x && x < end && end <= r && t <= y && y <= b))
      errors.push('涂色条两端的圆心须在原图绘图区内');
  }
  if (a.layout === 'explore' && a.flowers && regions.some(r => r.kind !== 'tick' && r.kind !== 'draw'))
    errors.push('自评只在勾选或涂色区点花');
  const printed = pageCellNames(a);
  if ((a.extra && a.pencil === undefined) || (a.layout !== 'mathLesson' && regions.length !== printed.length) ||
    printed.some(id => !regions.some(r => r.id === id && (answerRegion(r, false, a) || a.layout === 'explore' && a.notes?.includes(id)))))
    errors.push('作答格与原题不符，附卷需页边入口');
  if ('picture' in a && a.picture && (a.picture[1] >= a.picture[3] || a.picture[2] >= a.picture[4])) errors.push('原图范围无效');
  if (a.layout === 'illustration' && a.pictures?.some(p => p && (p[1] >= p[3] || p[2] >= p[4])))
    errors.push('原图范围无效');
  return errors;
}
