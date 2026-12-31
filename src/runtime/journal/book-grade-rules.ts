/**
 * 数学课本的交卷规则。批改和撤回共用原书题组，避免把两次不同解法的对格拼成一枚勋章。
 * 题面和私有判据共同确定凭据。这里不从示范反推答案，也不执行随书脚本。
 */
import type { AnswerBases } from '../../schema/book-answer.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { paperFieldIds, linkPaper } from '../../schema/book-operations.ts';
import { isDeepStrictEqual } from 'node:util';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { lessonActivities, withBookActivities } from '../../memory/textbook-activities.ts';
import { mathLessonPlan, hasQuestionPair, bookPlan, type CompiledActivity } from '../../schema/book-activity.ts';
import { illustrationInk } from '../../schema/book-illustration.ts';
import { count } from '../../schema/book-lesson-story.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { pageGroups, pageNumber, pageZones, paperNote, paperPrompt, SQUARES_SOURCE, wholeGroup, type BlankSize, type PaperVerdict } from '../../schema/book-squares.ts';
import { checkedActivity } from '../../schema/book-illustration-source.ts';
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
  if (!result.verdict || result.verdict === 'pending' || result.verdict === 'saved') return;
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

// 格宽属于公开的书写要求。改变基准答案时，原页和放大格不能跟着改变。
export function blankSizes({ zone }: SquareRule): BlankSize[] {
  const plan = bookPlan(zone);
  return plan?.paper?.submit.widths ?? plan?.groups.map(() => 'wide') ?? [];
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
  for (const id of pageZones(n)) {
    const extra = bookPlan(id)?.paper?.submit.extra;
    if ((extra === 'work' || extra === 'question') && illustrationInk(id)[extra] === key)
      return gradingRows(id)[0];
  }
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
  // 提问措辞与动作日志不影响核对。教师定位表只有实际送给转写的列参加凭据计算。
  const judges = activity?.layout === 'mathLesson' ? activity.judges : grading && {
    ...grading, hints: { direction: grading.hints.direction,
      cells: grading.hints.cells.map(({ cell, read, position, suffix }) => ({ cell, read, position, suffix })) },
  };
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
  const spec = plan?.paper?.submit;
  if (operation ? !!fields : (plan?.layout === 'mathLesson' || spec?.image === 'full') && !complete) return;
  const all = groups.flat();
  const selected = all.filter(id => cells.has(id));
  if (selected.length !== cells.size || (groups.length > 1 && !fields && !operation)) return;
  if (groups.some(g => hasQuestionPair(rule.zone, g[0]) && !g.every(id => cells.has(id)))) return;
  if ((fields || operation) && items.some((s, i) => s.cell !== selected[i])) return;
  // 自拟问题要连同答数交，附卷列式要看完整的算式和答句。
  if ((wholeGroup(rule.zone) || spec?.extra === 'work') && selected.length !== all.length &&
      (!complete || spec?.extra === 'work')) return;
  // 整图交卷不能缺图或伪造书写框。其余题面保留空格和已通过的原笔。
  if (spec?.image === 'unmarked' && fields?.length !== 0) return;
  if (fields && spec?.image !== 'unmarked') {
    if (!complete || fields.some((f, i) => f.cell !== full[i]) ||
        new Set(fields.map(f => f.box.join(','))).size !== fields.length) return;
  }
  return groups;
}

export function sameSquareGroup(rule: SquareRule, items: SquareSubmission[]) {
  return !!submittedGroups(rule, items);
}

export function squareInputs({ zone }: SquareRule, work?: BookInk['ink'], oral?: string) {
  const extra = bookPlan(zone)?.paper?.submit.extra;
  if (extra === 'work') return !!work?.length && oral === undefined;
  if (work) return false;
  if (oral === undefined) return extra !== 'question';
  return (extra === 'spoken' || extra === 'question') && oral.length <= 180 && !!oral.trim();
}
