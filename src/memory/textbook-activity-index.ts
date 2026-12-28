/**
 * 整册数学互动题的来源和安装约束。公开题面从本代讲稿编译，旧包仍要核对内置讲词适配的题面。
 * 本地可单独导入一课。会员整册必须覆盖全部正文，部分包里的底页不能代替将要更新的题。
 */
import { createHash } from 'node:crypto';
import { projectCell } from '../schema/book-explore-work.ts';
import { isShopTask } from '../schema/book-shop.ts';
import { isQuestionTask } from '../schema/book-practice-combinations.ts';
import { isDeepStrictEqual } from 'node:util';
import { isBookCellId, teachingProblems, type PackedZone, type ZonePack } from '../schema/index.ts';
import { activityProblems, type GuideActivity } from '../schema/book-activity-source.ts';
import type { CompiledActivity } from '../schema/book-activity.ts';
import { publicActivity } from '../schema/book-illustration-source.ts';
import { normalizedActivity } from '../schema/book-illustration-legacy.ts';
import { activities } from '../schema/book-activity-data.ts';
import { divisionAnswers } from '../schema/book-division-check.ts';
import { isDivision } from '../schema/book-division.ts';
import { checkStage } from './textbook-stage.ts';
import { followProblems } from '../schema/book-follow.ts';
import { MATH_2B_SOURCE, paperNotes, SQUARES_SOURCE } from '../schema/book-squares.ts';
import { checkCoverage } from './textbook-pack.ts';

function materialRevision(a: GuideActivity) {
  // 数值与用词分两版加入。只有数值已给齐时才按新版门槛检查缺失的用词。
  if (a.layout === 'practice' && a.material && ['matchFacts', 'symbols', 'measure'].includes(a.task)) return 55;
  if (a.layout === 'practice' && a.material && ['classify', 'homes', 'cars'].includes(a.task)) return 54;
  if (a.layout === 'review' && a.material) return 53;
  if ((a.layout === 'practice' && a.material) ||
      (a.layout === 'reasoning' && (a.task === 'pose' ? a.poster : a.material))) return 52;
  if (a.layout === 'illustration' || a.layout === 'multiples') return 51;
  if (a.layout === 'relations' || a.layout === 'word' || a.layout === 'review' && (a.task === 'partition' || a.task === 'order')) return 50;
  if (a.layout === 'study' || a.layout === 'connections') return 49;
  if (a.layout === 'lengthLesson') return 48;
  if (a.layout === 'campus') return 47;
  if (a.layout === 'sorting') return 46;
  if (a.layout === 'sharingLesson') return 45;
  if (a.layout === 'timesLesson') return 44;
  if (a.layout === 'practice') return 43;
  if (a.layout === 'review') return 42;
  if (a.layout === 'tracks') return 41;
  if (a.layout === 'reasoning') return ['relay', 'fingers', 'pose'].includes(a.task) ? 40 : 41;
  return 39;
}

type Content = ZonePack['content'];

export function interactiveMath(content: Content) {
  if (content.layout !== 'math') return false;
  if (content.source.sha256 === MATH_2B_SOURCE) return true;
  if (content.source.sha256 === SQUARES_SOURCE) return content.revision >= 36;
  // 纯分块、普通讲解仍可单独安装。新册只要有一道互动题，就按随书协议核对。
  const hasActivity = (q: PackedZone): boolean =>
    !!(q.teacher?.activity || q.explanation?.follow || q.children?.some(hasActivity));
  return content.pages.some(p => p.zones.some(hasActivity));
}

// 制作、安装和打开课页共用同一个编译器。只有制作和安装时能拿到底页印刷页号。
export function compileActivity(page: number, q: PackedZone, printed?: number | null, sourceId = SQUARES_SOURCE): CompiledActivity {
  const activity = q.teacher?.activity, script = q.explanation, main = script?.methods[0];
  const legacy = sourceId === SQUARES_SOURCE;
  if (!legacy && !script?.follow) throw new Error(q.id + '：讲解题缺少跟学脚本');
  const normalized = legacy && activity ? normalizedActivity(q.id, activity) : activity;
  if (sourceId === MATH_2B_SOURCE && activity?.groups.length && !q.teacher?.feedback) throw new Error(q.id + '：交卷题缺少讲评');
  if (normalized?.layout === 'custom') throw new Error(q.id + '：新题须指定原图教具');
  if (normalized?.layout === 'illustration' && printed !== undefined && printed !== normalized.printed) throw new Error(q.id + '：原图题页码与底页不符');
  const problems = activityProblems(normalized === activity ? q : { ...q, teacher: { ...q.teacher, activity: normalized } },
    printed === undefined);
  if (problems.length) throw new Error(q.id + '：' + problems.join('，'));
  if (!normalized || !script || !main || !q.teacher?.teaching ||
      (q.kind !== 'example' && q.kind !== 'column' && q.kind !== 'problem' &&
        !(q.kind === 'table' && normalized.layout === 'explore') &&
        !(normalized.layout === 'mathLesson' && (q.kind === 'group' || q.kind === 'figure' || q.kind === 'note' || q.kind === 'table' || q.kind === 'bubble')) &&
        !(q.kind === 'group' && normalized.layout === 'relations' && normalized.model.kind === 'reflection')))
    throw new Error(q.id + '：无效的互动题');
  if (normalized.layout === 'explore') for (const part of normalized.parts) {
    const program = part.work?.program;
    if (program?.bundle && createHash('sha256').update(program.bundle.source).digest('hex').slice(0, 16) !== program.id)
      throw new Error(q.id + '：程序版本与脚本不符');
  }
  const teaching = teachingProblems(q.teacher.teaching, script);
  if (teaching.length) throw new Error(q.id + '：' + teaching.join('，'));
  const starts = main.steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  const source = publicActivity(normalized, script);
  if (!source) throw new Error(q.id + (normalized.layout === 'illustration'
    ? '：原图教具与题型不符，请检查圈数、分组和方格形状'
    : normalized.layout === 'multiples' ? '：图示口诀与数轴、主讲、留空或跟学示范不符'
    : normalized.layout === 'relations' || normalized.layout === 'word' ? '：数量关系、物品、单位与主讲或跟学示范不符'
    : normalized.layout === 'study' || normalized.layout === 'connections' ? '：复习题面与选格、主讲或跟学示范不符'
    : normalized.layout === 'lengthLesson' ? '：长度题面与刻度、实物、主讲或跟学示范不符'
    : normalized.layout === 'campus' ? '：校园题面与方位、选项、主讲或跟学示范不符'
    : normalized.layout === 'sorting' ? '：分类题面与主讲物品、读数、示范或试配位置不符'
    : normalized.layout === 'reasoning' || normalized.layout === 'practice' || normalized.layout === 'review' ? '：题面参数、用词与主讲教具或跟学示范不符'
    : '：题面缺参数或原图范围无效'));
  const plan: CompiledActivity = { page, kind: q.kind, method: main.id, starts, ...source };
  if (isDivision(plan) && !divisionAnswers(plan, q)) throw new Error(q.id + '：口诀题条件、作答格与示范不符');
  if (paperNotes(q.id, plan).some(id => !isBookCellId(id)))
    throw new Error(q.id + '：题号过长，无法保存附卷笔迹');
  const issues = followProblems(q.id, script, plan);
  if (issues.length) throw new Error(q.id + '：' + issues.join('，'));
  if (script.follow) checkStage(q.id, plan, script.follow, sourceId);
  return plan;
}

export function activityIndex(content: Content, whole = true) {
  if (content.layout !== 'math') throw new Error('请用数学课本讲稿');
  checkCoverage(content);
  // 修订号只在同一原件内有意义。二上的旧稿按当时的门槛检查，其余册从首版交齐参数。
  const legacy = content.source.sha256 === SQUARES_SOURCE;
  const revision = legacy ? content.revision : Infinity;
  const lower = content.source.sha256 === MATH_2B_SOURCE;
  const printed = new Set(content.pages.filter(p => !p.fallback).map(p => p.printed));
  if (lower && whole && Array.from({ length: 97 }, (_, i) => i + 1).some(n => !printed.has(n)))
    throw new Error('请用完整的 97 页讲稿，不能用局部样包发布整册');
  if (legacy && whole && Array.from({ length: 100 }, (_, i) => i + 1).some(n => !printed.has(n)))
    throw new Error('请用完整的 100 页讲稿，不能用局部样包发布整册');
  if (!legacy && whole) {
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
      if (lower && (q.kind === 'problem' || q.kind === 'example')) throw new Error(q.id + '：缺少互动题');
      if (revision >= 36 && q.explanation) throw new Error(q.id + '：讲解题缺少互动配置');
      if (!legacy && whole && !q.cont && (q.kind === 'problem' || q.kind === 'example'))
        throw new Error(q.id + '：整题缺少互动配置');
      return;
    }
    if (rows.has(q.id)) throw new Error(q.id + '：重复的互动题');
    if (revision >= 37 && !q.explanation?.follow) throw new Error(q.id + '：讲解题缺少跟学脚本');
    if (revision >= 39 && activity.layout === 'multiples' && activity.motif !== 'recall' && !activity.picture)
      throw new Error(q.id + '：第 39 版起须在题稿中给齐题面参数');
    if (revision >= 38 && activity.layout === 'custom') throw new Error(q.id + '：第 38 版起须指定原图教具');
    if (revision >= 57 && (
      activity.layout === 'timesLesson' && isShopTask(activity.task) && !activity.material?.questions ||
      activity.layout === 'relations' && activity.model.kind === 'shop' && !('questions' in activity.model)))
      throw new Error(q.id + '：第 57 版起须在题稿中给齐价签、小问和作答方式');
    if (revision >= 56 && activity.layout === 'practice' && isQuestionTask(activity.task) &&
        (!activity.material || !('questions' in activity.material) || !activity.material.questions))
      throw new Error(q.id + '：第 56 版起须在题稿中给齐小问和作答方式');
    const required = materialRevision(activity);
    if (legacy && revision >= required && normalizedActivity(q.id, activity) !== activity)
      throw new Error(q.id + '：第 ' + required + ' 版起须在题稿中给齐题面参数');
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
    else if (revision >= 36 && page.printed && (legacy ? page.printed <= 100 : lower ? page.printed <= 97 : whole))
      throw new Error('第 ' + page.printed + ' 页缺少互动题');
  }
  // 题图标记与摆放沿用旧课的命名，点号和横线可能落到同一个格名。所有题型都要核对。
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

/** 旧播放器和旧批改凭据只认识这份题面，跟学措辞的调整不影响它。 */
export const originalActivity = (zone: string, plan: CompiledActivity) => isDeepStrictEqual(activities[zone], plan);

export function checkedActivityIndex(content: Content, whole = true) {
  const index = activityIndex(content, whole);
  if (content.source.sha256 !== SQUARES_SOURCE) return { ...index, dynamic: true };
  let dynamic = false;
  for (const [zone, plan] of index.rows) {
    if (originalActivity(zone, plan)) continue;
    if (content.revision < 37) throw new Error(zone + '：旧版讲词不能用于新题面，请提供第 37 版或更新的跟学脚本');
    dynamic = true;
  }
  // 原件已有的题要交齐，额外的同构题不限定题号。
  const pages = new Set(content.pages.filter(p => !p.fallback).map(p => p.page));
  for (const [zone, plan] of Object.entries(activities)) {
    if ((whole || pages.has(plan.page)) && !index.rows.has(zone)) throw new Error(zone + '：缺少互动题');
  }
  return { ...index, dynamic };
}
