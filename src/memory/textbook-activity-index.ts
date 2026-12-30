/**
 * 整册数学互动题的来源和安装约束。公开题面从本代讲稿编译，缺少题面或编排时不按题号补全。
 * 本地可单独导入一课。会员整册必须覆盖全部正文，部分包里的底页不能代替将要更新的题。
 */
import { createHash } from 'node:crypto';
import { projectCell } from '../schema/book-explore-work.ts';
import { isShopTask } from '../schema/book-shop.ts';
import { isQuestionTask } from '../schema/book-practice-combinations.ts';
import { isBookCellId, teachingProblems, type PackedZone, type ZonePack } from '../schema/index.ts';
import { checkIndependentPaper } from '../schema/book-independent.ts';
import { withBookActivities } from './textbook-activity-context.ts';
import { operationCell } from '../schema/book-operations.ts';
import { localMathBlank } from '../schema/book-lesson-ink.ts';
import { answerKind, logicalCells, type CompiledActivity } from '../schema/book-activity.ts';
import { checkedActivity } from '../schema/book-illustration-source.ts';
import { divisionAnswers } from '../schema/book-division-check.ts';
import { isDivision } from '../schema/book-division.ts';
import { checkStage } from './textbook-stage.ts';
import { followProblems, type FollowLayouts } from '../schema/book-follow.ts';
import { MATH_2B_SOURCE, paperNotes, SQUARES_SOURCE } from '../schema/book-squares.ts';
import { checkCoverage } from './textbook-pack.ts';

type Content = ZonePack['content'];

export function interactiveMath(content: Content) {
  if (content.layout !== 'math') return false;
  if (content.source.sha256 === MATH_2B_SOURCE) return true;
  // 纯分块、普通讲解仍可单独安装。新册只要有一道互动题，就按随书协议核对。
  const hasActivity = (q: PackedZone): boolean =>
    !!(q.teacher?.activity || q.explanation?.follow || q.children?.some(hasActivity));
  return content.pages.some(p => p.zones.some(hasActivity));
}

// 制作、安装和打开课页共用同一个编译器。只有制作和安装时能拿到底页印刷页号。
export function compileActivity(page: number, q: PackedZone, printed?: number | null, sourceId = SQUARES_SOURCE): CompiledActivity {
  const activity = q.teacher?.activity, script = q.explanation, main = script?.methods[0];
  if (!script?.follow) throw new Error(q.id + '：讲解题缺少跟学脚本');
  if (sourceId === MATH_2B_SOURCE && activity?.groups.length && !q.teacher?.feedback) throw new Error(q.id + '：交卷题缺少讲评');
  if (activity?.layout === 'illustration' && printed !== undefined && printed !== activity.printed) throw new Error(q.id + '：原图题页码与底页不符');
  const { problems, source } = checkedActivity(q, printed === undefined);
  if (problems.length) throw new Error(q.id + '：' + problems.join('，'));
  if (!activity || !script || !main || !q.teacher?.teaching ||
      (q.kind !== 'example' && q.kind !== 'column' && q.kind !== 'problem' &&
        !(q.kind === 'table' && activity.layout === 'explore') &&
        !(activity.layout === 'mathLesson' && (q.kind === 'group' || q.kind === 'figure' || q.kind === 'note' || q.kind === 'table' || q.kind === 'bubble')) &&
        !(q.kind === 'group' && activity.layout === 'relations' && activity.model.kind === 'reflection')))
    throw new Error(q.id + '：无效的互动题');
  if (activity.layout === 'explore') for (const part of activity.parts) {
    const program = part.work?.program;
    if (program?.bundle && createHash('sha256').update(program.bundle.source).digest('hex').slice(0, 16) !== program.id)
      throw new Error(q.id + '：程序版本与脚本不符');
  }
  const teaching = teachingProblems(q.teacher.teaching, script);
  if (teaching.length) throw new Error(q.id + '：' + teaching.join('，'));
  const starts = main.steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  if (!source) throw new Error(q.id + (activity.layout === 'illustration'
    ? '：原图教具与题型不符，请检查圈数、分组和方格形状'
    : activity.layout === 'multiples' ? '：图示口诀与数轴、主讲、留空或跟学示范不符'
    : activity.layout === 'relations' || activity.layout === 'word' ? '：数量关系、物品、单位与主讲或跟学示范不符'
    : activity.layout === 'study' || activity.layout === 'connections' ? '：复习题面与选格、主讲或跟学示范不符'
    : activity.layout === 'lengthLesson' ? '：长度题面与刻度、实物、主讲或跟学示范不符'
    : activity.layout === 'campus' ? '：校园题面与方位、选项、主讲或跟学示范不符'
    : activity.layout === 'sorting' ? '：分类题面与主讲物品、读数、示范或试配位置不符'
    : activity.layout === 'reasoning' || activity.layout === 'practice' || activity.layout === 'review' ? '：题面参数、用词与主讲教具或跟学示范不符'
    : '：题面缺参数或原图范围无效'));
  const plan: CompiledActivity = { page, kind: q.kind, method: main.id, starts, ...source };
  const paper = q.teacher.paper;
  checkIndependentPaper(q.id, paper, plan.layout === 'mathLesson' ? [] : plan.groups.map(g => logicalCells(plan, g)));
  if (paper) withBookActivities({ [q.id]: plan }, () => {
    const task = plan.layout === 'illustration' ? plan.task : undefined;
    for (const { cells, blanks, work, oral } of paper.rows) {
      if (cells.some((id, i) => localMathBlank(blanks[i]) !== operationCell(q.id, id)))
        throw Error(q.id + '：独立答卷不能互换操作格和手写格');
      if (work && task !== 'keys' || oral && (oral.cell === 'question' ? task !== 'cake'
        : task !== 'cards' && answerKind(q.id, cells[oral.cell]) !== 'question'))
        throw Error(q.id + '：独立答卷的列式或口述位置与原题不符');
    }
    plan.paper = paper;
  }, sourceId);
  if (isDivision(plan) && !divisionAnswers(plan, q)) throw new Error(q.id + '：口诀题条件、作答格与示范不符');
  if (paperNotes(q.id, plan).some(id => !isBookCellId(id)))
    throw new Error(q.id + '：题号过长，无法保存附卷笔迹');
  const layouts: FollowLayouts = [];
  const issues = followProblems(q.id, script, plan, layouts);
  if (issues.length) throw new Error(q.id + '：' + issues.join('，'));
  checkStage(q.id, plan, script.follow, sourceId, layouts);
  return plan;
}

export function activityIndex(content: Content, whole = true) {
  if (content.layout !== 'math') throw new Error('请用数学课本讲稿');
  checkCoverage(content);
  const upper = content.source.sha256 === SQUARES_SOURCE;
  const lower = content.source.sha256 === MATH_2B_SOURCE;
  const printed = new Set(content.pages.filter(p => !p.fallback).map(p => p.printed));
  if (lower && whole && Array.from({ length: 97 }, (_, i) => i + 1).some(n => !printed.has(n)))
    throw new Error('请用完整的 97 页讲稿，不能用局部样包发布整册');
  if (upper && whole && Array.from({ length: 100 }, (_, i) => i + 1).some(n => !printed.has(n)))
    throw new Error('请用完整的 100 页讲稿，不能用局部样包发布整册');
  if (!upper && whole) {
    const supplied = new Set(content.pages.filter(p => !p.fallback).map(p => p.page));
    for (const lesson of content.lessons) {
      const [from, to] = lesson.pages;
      for (let n = from; n <= to; n++) if (!supplied.has(n))
        throw new Error(lesson.title + '：整册缺少第 ' + n + ' 张原页');
    }
  }
  const rows = new Map<string, CompiledActivity>();
  function visit(q: PackedZone, page: Content['pages'][number]) {
    for (const child of q.children ?? []) visit(child, page);
    const activity = q.teacher?.activity;
    if (!activity) {
      if (q.teacher?.paper) throw Error(q.id + '：独立答卷缺少互动配置');
      if (lower && (q.kind === 'problem' || q.kind === 'example')) throw new Error(q.id + '：缺少互动题');
      if (q.explanation) throw new Error(q.id + '：讲解题缺少互动配置');
      if (!upper && whole && !q.cont && (q.kind === 'problem' || q.kind === 'example'))
        throw new Error(q.id + '：整题缺少互动配置');
      return;
    }
    if (rows.has(q.id)) throw new Error(q.id + '：重复的互动题');
    if (!q.explanation?.follow) throw new Error(q.id + '：讲解题缺少跟学脚本');
    if (activity.layout === 'multiples' && activity.motif !== 'recall' && !activity.picture)
      throw new Error(q.id + '：须在题稿中给齐题面参数');
    if ((
      activity.layout === 'timesLesson' && isShopTask(activity.task) && !activity.material?.questions ||
      activity.layout === 'relations' && activity.model.kind === 'shop' && !('questions' in activity.model)))
      throw new Error(q.id + '：须在题稿中给齐价签、小问和作答方式');
    if (activity.layout === 'practice' && isQuestionTask(activity.task) &&
        (!activity.material || !('questions' in activity.material) || !activity.material.questions))
      throw new Error(q.id + '：须在题稿中给齐小问和作答方式');
    rows.set(q.id, compileActivity(page.page, q, page.printed, content.source.sha256));
  }
  // 整册已逐页覆盖。即使一页所有题都被漏掉，也应在发布前发现。
  const interactive = new Set<number>();
  for (const page of content.pages) {
    if (!whole && page.fallback) continue;
    if (lower && page.printed && page.page !== page.printed + 5) throw new Error('印刷页与二下原件不符：' + page.printed);
    const before = rows.size;
    for (const q of page.zones) visit(q, page);
    if (rows.size > before) interactive.add(page.page);
    else if (page.printed && (upper ? page.printed <= 100 : lower ? page.printed <= 97 : whole))
      throw new Error('第 ' + page.printed + ' 页缺少互动题');
  }
  // 题图标记与摆放的点号和横线可能落到同一个格名。所有题型都要核对。
  const notes = new Set<string>(), projects = new Map<string, string>();
  for (const [zone, plan] of rows) {
    if (plan.layout === 'explore') for (const { work } of plan.parts) {
      const p = work?.project;
      if (!p) continue;
      const owners = content.lessons.filter(l => !l.parent && l.pages[0] === p.owner &&
        plan.page >= p.owner && plan.page <= l.pages[1]);
      if (owners.length !== 1 || !content.pages.some(s => s.page === p.owner && !s.fallback))
        throw new Error(zone + '：共享作品须归本单元的首页');
      const key = p.owner + '.' + p.id, spec = JSON.stringify([p.title, p.sheets, work.pages]);
      if (projects.has(key) && projects.get(key) !== spec) throw new Error(zone + '：同一作品册的页名或顺序不同');
      projects.set(key, spec);
    }
    for (const id of paperNotes(zone, plan)) {
      if (notes.has(id) && !projectCell(id))
        throw new Error(zone + '：同页多题使用同一个附卷格 ' + id);
      notes.add(id);
    }
  }
  const fields = new Set<string>();
  for (const [zone, plan] of rows) {
    for (const cell of [...plan.groups.flat(), ...('notes' in plan ? plan.notes ?? [] : [])]) {
      const id = plan.page + '.' + cell;
      if (notes.has(id) || projectCell(id, plan.page)) throw new Error(zone + '：与附卷笔迹使用同一格 ' + cell);
      if (fields.has(id)) throw new Error(zone + '：同页多题使用同一个作答格或记录格 ' + cell);
      fields.add(id);
    }
  }
  if (whole && !rows.size) throw new Error('整册讲稿没有互动配置');
  return { rows, interactive };
}

/** 安装和上架只接受完整编排，制稿时可单独校验未绑定的源稿。 */
export function checkedActivityIndex(content: Content, whole = true) {
  const index = activityIndex(content, whole);
  function check(q: PackedZone) {
    if (q.teacher?.activity && !q.explanation?.follow?.entries.every(e => e.stage))
      throw Error(q.id + '：数学讲稿缺少部分教具编排');
    q.children?.forEach(check);
  }
  for (const page of content.pages) if (!page.fallback) page.zones.forEach(check);
  return index;
}
