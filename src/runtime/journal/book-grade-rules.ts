/**
 * 数学课本的交卷规则。批改和撤回共用原书题组，避免把两次不同解法的对格拼成一枚勋章。
 * 题面和私有判据共同确定凭据。这里不从示范反推答案，也不执行随书脚本。
 */
import type { AnswerBases } from '../../schema/book-answer.ts';
import { isQuestionPlan } from '../../schema/book-practice-combinations.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { productRows } from '../../schema/book-connections.ts';
import { operationPaper, paperFieldIds, linkPaper } from '../../schema/book-operations.ts';
import { isDeepStrictEqual } from 'node:util';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { lessonActivities, withBookActivities } from '../../memory/textbook-activities.ts';
import { mathLessonPlan, usesFullPaper, lengthLessonPlan, campusPlan, sortingPlan, timesLessonPlan, sharingLessonPlan, relationPlan, practicePlan, connectionPlan, activityPlan, hasQuestionPair, answerKind, bookPlan, reasoningPlan, type CompiledActivity } from '../../schema/book-activity.ts';
import { count } from '../../schema/book-lesson-story.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { pageGroups, pageNumber, pageZones, paperNote, paperPrompt, SQUARES_SOURCE, wholeGroup, type BlankSize, type PaperVerdict } from '../../schema/book-squares.ts';
import { divisionPlan } from '../../schema/book-division.ts';
import { illustrationTask } from '../../schema/book-illustration.ts';
import { checkedActivity } from '../../schema/book-illustration-source.ts';
import { illustrationField } from '../illustration-ink.ts';
import { CELL_UNIT, teachingProblems, walkZones, zoneRegions, type BookInk, type GuideFeedback, type HandInPaper, type SquareSubmission, type Zone, type ZonePage } from '../../schema/index.ts';

export type SquareRule = {
  zone: string; edition?: string; answers: ReadonlyMap<string, string>; feedback?: GuideFeedback;
  sheetZone?: Zone;
  submissionBases?: AnswerBases;
  submissionGeneration?: string;
  inkFloors?: ReadonlyMap<string, number>;
};

// 手写格按长边归一。长横线上的数字只有几十个单位高，附卷还要借用整道题的框。
// 以原格短边的两成为上限缩小误触门槛，保留整行算式也要达到的最小笔高。
function mathInkFloors(q: Zone, ids: string[]) {
  const boxes = new Map(zoneRegions(q).filter(r => r.kind === 'write').map(r => [r.id, r.box]));
  const floors = new Map<string, number>();
  for (const id of ids) {
    const [l, t, r, b] = boxes.get(id.replace(/^\d+\./, '')) ?? q.box;
    const short = CELL_UNIT * Math.min(r - l, b - t) / Math.max(r - l, b - t);
    const floor = Math.max(12, Math.round(short / 5));
    if (floor < 40) floors.set(id, floor);
  }
  return floors;
}

export { linkPaper };

/** 只向本次交卷提供一句讲评。批改凭据与措辞无关，旧稿、单格通过和认图失败不能透露整题答案。 */
export function gradeComment(rule: SquareRule, result: { medal: boolean; verdict?: PaperVerdict | 'pending'; passed?: string[]; corrections?: string[]; reason?: string },
  submitted: SquareSubmission[] = []) {
  // 没拿到结果时不说内部原因，旧凭据也不触发讲评。
  if (!result.verdict || result.verdict === 'pending') return;
  if (result.verdict === 'unavailable') return paperPrompt.unavailable;
  const detail = paperNote(result.reason);
  if (detail) return detail;
  if (result.verdict === 'correct') {
    if (result.medal) return paperNote(rule.feedback?.complete) || paperPrompt.complete;
    if (submitted.length && result.passed && mathLessonPlan(rule.zone)) {
      const remaining = rule.answers.size - result.passed.length;
      if (remaining > 0) return '还有' + count(remaining) + '处。';
    }
    return paperPrompt.partial;
  }
  const retry = paperNote(rule.feedback?.retry);
  switch (result.verdict) {
    case 'retry': return retry || paperPrompt.retry;
    case 'unclear': return paperPrompt.unclear;
    case 'unit': return '再看一看得数后面的单位。';
    case 'calculation': return '再算一遍，看看等号两边的数是不是一样大。';
    case 'equation': return '再看一看算式。' + retry;
    case 'answer': return '把答句里的数和算式的结果比一比。';
  }
}

// 同号题可以随会员包更新格序和组数。只在同一份题面内复用分组，旧课释放后一起回收。
const compiledRows = new WeakMap<CompiledActivity, string[][]>();
export function gradingRows(zone: string) {
  const plan = bookPlan(zone);
  if (!plan) return [];
  const cached = compiledRows.get(plan);
  if (cached) return cached;
  let rows = pageGroups(zone).map(group => group.map(cell => plan.page + '.' + cell));
  // 讲解按行，核对按最小的相互依赖范围。独立格和多解格可混在同一次识图里。
  if (plan.layout === 'mathLesson' || dependsOnRow(zone))
    rows = rows.flatMap(row => dependsOnRow(zone, row[0]) ? [row] : row.map(id => [id]));
  compiledRows.set(plan, rows);
  return rows;
}

/** 只发整组的书写宽度，不按空泄露位数。牙刷的不同装法都能写下两位数。 */
export function blankSizes({ zone, answers }: SquareRule): BlankSize[] {
  const current = bookPlan(zone);
  if (current?.layout === 'explore' || current?.layout === 'mathLesson') return current.groups.map(() => 'wide');
  const connection = connectionPlan(zone);
  const practice = practicePlan(zone);
  const relation = relationPlan(zone);
  if (relation) return relation.groups.map(() => relation.model.kind === 'family' || relation.model.kind === 'split' ? 'square' : 'wide');
  if (isQuestionPlan(practice)) return practice.groups.map(row => row.length === 2 ? 'long' : 'wide');
  if (practice) return practice.groups.map((row, i) => practice.task === 'classify' ||
    practice.task === 'cars' && i === 1 || hasQuestionPair(zone, row[0]) ? 'long' : 'wide');
  if (connection?.task === 'products') return connection.groups.map((_, i) => i < productRows ? 'wide' : 'long');
  const illustration = illustrationTask(zone);
  if (operationPaper(zone) || linkPaper(zone) || illustration === 'cake' || illustration === 'keys') return [];
  const length = lengthLessonPlan(zone);
  if (length) return length.groups.map(row => answerKind(zone, row[0]) === 'unit' ||
    ['meter', 'cut', 'recall'].includes(length.task) ? 'wide' : 'square');
  const campus = campusPlan(zone);
  if (campus) return campus.groups.map(() => 'square');
  const sorting = sortingPlan(zone);
  if (sorting) return sorting.groups.map(group => dependsOnRow(zone, group[0]) ? 'long' : 'wide');
  const times = timesLessonPlan(zone);
  if (times) return times.groups.map(() => ['signs', 'trays', 'cats', 'peaches', 'apples', 'table'].includes(times.task) ? 'square' : 'wide');
  const share = sharingLessonPlan(zone);
  if (share) return share.groups.map(() => share.task === 'operators' || share.task === 'stools' ? 'square' : 'wide');
  if (reasoningPlan(zone)?.task === 'relay') return gradingRows(zone).map(() => 'long');
  const plan = divisionPlan(zone);
  if (plan?.layout === 'game' || activityPlan(zone)?.layout === 'dotFacts') return ['long'];
  // 口诀的整句横线单独放大，口诀里的括号与商都是小格。
  if (plan?.layout === 'array') return ['square'];
  return gradingRows(zone).map(group => group.every(id => answers.get(id)?.length === 1) ? 'square' : 'wide');
}

/** 只下发本课通过核对的题面。纯跟学有入口但没有答格，答案、讲评和逐问备课均留在服务端。 */
export function practiceSummary(pages: readonly ZonePage[], source = SQUARES_SOURCE) {
  const plans = lessonActivities(pages, source);
  return withBookActivities(plans, () => {
    const blanks = Object.fromEntries(pages.flatMap(pg => pageZones(pg.page).flatMap(id => {
      const rule = squareRule(pg, id);
      return rule ? [[id, blankSizes(rule)]] : guideOnly(pg, id) ? [[id, []]] : [];
    })));
    const practiceZones = Object.keys(blanks);
    const activities = Object.fromEntries(practiceZones.map(id => [id, plans[id]]));
    return { practiceZones, blankSizes: blanks, activities };
  }, source);
}

export function questionAt(n: number, cell: string) {
  return pageZones(n).find(zone => gradingRows(zone).some(g => g.includes(cell)));
}

/** 修改附页算式、口述问题或行内任一空，撤回依赖它的全部凭据。演算草稿和圈画不参与。 */
export function receiptCells(n: number, key: string) {
  const field = illustrationField(key);
  if (field && (field.role === 'keysWork' || field.role === 'question') && pageNumber(field.zone) === n)
    return gradingRows(field.zone)[0];
  const zone = questionAt(n, key);
  if (zone && dependsOnRow(zone)) return gradingRows(zone).find(g => g.includes(key))!;
  return [key];
}

// 同图可以沿行或列读。逐格核对图里的数量和单位，不能只对照一个得数。
function checkedExercise(sheet: ZonePage, zone: string) {
  if (sheet.page !== pageNumber(zone)) return;
  const matches: Zone[] = [];
  walkZones(sheet.zones, z => { if (z.id === zone) matches.push(z); });
  const [q] = matches;
  const config = bookPlan(zone);
  if (matches.length !== 1 || !config || q.kind !== config.kind) return;
  const tool = pageTool(zone);
  if (tool ? tool !== 'grid' && !q.teacher?.teaching : !q.teacher?.prep?.length) return;
  const method = q.explanation?.methods[0];
  if (!method?.steps.length) return;
  const starts = method.steps.flatMap((step, i) => !i || step.hit ? [i] : []);
  const normalized = q.teacher?.activity;
  if (!normalized || !q.explanation || !q.teacher?.teaching || teachingProblems(q.teacher.teaching, q.explanation).length) return;
  const { source } = checkedActivity(q);
  const paper = q.teacher?.paper;
  if (!source || !isDeepStrictEqual(config, { page: sheet.page, kind: q.kind, method: method.id, starts, ...source,
    ...(paper && { paper }) })) return;
  const expected = normalized.layout === 'mathLesson'
    ? normalized.keys.map(values => JSON.stringify(values)) : q.teacher.grading?.keys;
  if (!!paper !== !!q.teacher.grading || !!expected?.length !== !!config.groups.length) return;
  return { q, config, expected: expected ?? [] };
}

/** 纯跟学栏目也要校对整套备课，但不能借一张零格答卷发勋章。 */
export function guideOnly(sheet: ZonePage, zone: string): boolean {
  return checkedExercise(sheet, zone)?.expected?.length === 0;
}

export function squareRule(sheet: ZonePage, zone: string): SquareRule | undefined {
  const cells = pageGroups(zone).flat();
  if (!cells.length) return;
  const checked = checkedExercise(sheet, zone);
  if (!checked) return;
  const { q, config, expected } = checked;
  const ids = gradingRows(zone).flat();
  if (ids.length !== expected.length) return;
  const { activity, grading, feedback } = q.teacher!;
  const judges = activity?.layout === 'mathLesson' ? activity.judges : grading;
  if (!judges) return;
  // 公开题面、分组、私有判据和多解表一起决定凭据。换判据后保留笔迹，重新批改。
  const edition = jsonDigest(activity?.layout === 'explore' ? [config, judges, activity.keys] : [config, judges]);
  const inkFloors = config.layout === 'mathLesson' && mathInkFloors(q, ids);
  return { zone, answers: new Map(ids.map((id, i) => [id, expected[i]])), sheetZone: q, edition,
    ...(feedback && { feedback }), ...(inkFloors && inkFloors.size && { inkFloors }) };
}

/** 整题图列全本题所有位置，原笔只交待批的格。 */
export function submittedGroups(rule: SquareRule, items: SquareSubmission[], fields?: HandInPaper['fields']) {
  const cells = new Set(items.map(s => s.cell));
  if (!cells.size || cells.size !== items.length || items.some(s => !rule.answers.has(s.cell))) return;
  const rows = gradingRows(rule.zone);
  const groups = rows.filter(group => group.some(id => cells.has(id)));
  const expected = paperFieldIds(rule.zone, rows);
  const operation = !expected, full = expected ?? [];
  const complete = !!full.length && fields?.length === full.length;
  const plan = bookPlan(rule.zone);
  if (operation ? !!fields : plan && usesFullPaper(plan.layout) && !complete) return;
  const all = groups.flat();
  const selected = all.filter(id => cells.has(id));
  if (selected.length !== cells.size || (groups.length > 1 && !fields && !operation)) return;
  if (groups.some(g => hasQuestionPair(rule.zone, g[0]) && !g.every(id => cells.has(id)))) return;
  if ((fields || operation) && items.some((s, i) => s.cell !== selected[i])) return;
  // 自拟问题要连同答数交，琴键题要看完整的算式和答句。
  if (wholeGroup(rule.zone) && selected.length !== all.length &&
      (!complete || illustrationTask(rule.zone) === 'keys')) return;
  // 连线按两端点核对，不把荷叶当成书写框。其余题面保留空格和已通过的原笔。
  if (linkPaper(rule.zone) && fields?.length) return;
  if (fields && !linkPaper(rule.zone)) {
    if (!complete || fields.some((f, i) => f.cell !== full[i]) ||
        new Set(fields.map(f => f.box.join(','))).size !== fields.length) return;
  }
  return groups;
}

export function sameSquareGroup(rule: SquareRule, items: SquareSubmission[]) {
  return !!submittedGroups(rule, items);
}

export function squareInputs({ zone }: SquareRule, work?: BookInk['ink'], oral?: string) {
  const task = illustrationTask(zone);
  if (task === 'keys') return !!work?.length && oral === undefined;
  if (work) return false;
  if (oral === undefined) return task !== 'cake';
  return (task === 'cards' || task === 'cake') && oral.length <= 180 && !!oral.trim();
}
