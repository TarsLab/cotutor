/**
 * 讲稿和舞台共用的题目索引。只含原题、格子顺序和教具参数。
 * 识图按每格的用途读笔迹，数学核对仍在服务端进行。不要把备课或示范值抄进索引。
 */
import type { IndependentPaper } from './book-independent.ts';
import type { GuideActivity } from './book-activity-source.ts';
import type { ActivityEntry } from './book-presentation.ts';
import type { publicActivity } from './book-illustration-source.ts';
import { sharingLayouts } from './book-sharing-tasks.ts';
import { printedCells, type PageIndex, type ResponseKind } from './book-reasoning.ts';

export type CompiledActivity = NonNullable<ReturnType<typeof publicActivity>> & ActivityEntry & {
  paper?: IndependentPaper;
  pageIndex?: PageIndex;
  // 已安装课本的孩子端只在打开答卷时补齐行数据。原页仍需判定口述、合看和附页位置。
  paperIndex?: Pick<IndependentPaper, 'submit' | 'jointGroups'>;
  paperKey?: string;
  page: number; kind: 'problem' | 'example' | 'column' | 'figure' | 'group' | 'note' | 'table' | 'bubble'; method: string; starts: number[];
};
export type BookActivities = Readonly<Record<string, CompiledActivity>>;

// 家庭服务按异步请求取本代题面，舞台每个窗口只有一份正在看的课。题库只能整份切换，
// 收起时只清除自己绑定的题面，不能清掉后来打开的一课。
let source: (() => BookActivities | undefined) | undefined;
export function bindBookActivities(read: () => BookActivities | undefined) {
  source = read;
  return () => { if (source === read) source = undefined; };
}
export const bookActivities = (): BookActivities => source?.() ?? {};
export function bookPlan(zone: string) {
  const plans = bookActivities();
  return Object.hasOwn(plans, zone) ? plans[zone] : undefined;
}
// 这些题的手写格使用整张卷面定位。点击和摆放操作直接读存下的笔迹。
export function usesFullPaper(layout: GuideActivity['layout']) {
  return ['mathLesson', 'explore', 'lengthLesson', 'campus', 'sorting', 'timesLesson', 'sharingLesson', 'relations', 'practice', 'connections', 'review', 'study'].includes(layout);
}
export type MathLessonPlan = Extract<CompiledActivity, { layout: 'mathLesson' }>;
export function mathLessonPlan(zone: string) {
  const p = bookPlan(zone);
  if (p?.layout === 'mathLesson') return p;
}
export type ExplorePlan = Extract<CompiledActivity, { layout: 'explore' }>;
export function explorePlan(zone: string): ExplorePlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'explore') return p;
}
export function paperInfo(plan?: CompiledActivity) {
  return plan?.paper ?? plan?.paperIndex;
}
export type LengthLessonPlan = Extract<CompiledActivity, { layout: 'lengthLesson' }>;
export function lengthLessonPlan(zone: string): LengthLessonPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'lengthLesson') return p;
}
export type CampusPlan = Extract<CompiledActivity, { layout: 'campus' }>;
export function campusPlan(zone: string): CampusPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'campus') return p;
}
export type SortingPlan = Extract<CompiledActivity, { layout: 'sorting' }>;
export function sortingPlan(zone: string): SortingPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'sorting') return p;
}
export type TimesLessonPlan = Extract<CompiledActivity, { layout: 'timesLesson' }>;
export function timesLessonPlan(zone: string): TimesLessonPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'timesLesson') return p;
}
export type SharingLessonPlan = Extract<CompiledActivity, { layout: 'sharingLesson' }>;
export function sharingLessonPlan(zone: string): SharingLessonPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'sharingLesson') return p;
}
export function sharingOperation(zone: string) {
  const plan = sharingLessonPlan(zone);
  return plan && sharingLayouts[plan.task].operation;
}
export type RelationPlan = Extract<CompiledActivity, { layout: 'relations' }>;
export type PracticePlan = Extract<CompiledActivity, { layout: 'practice' }>;
export function connectionPlan(zone: string) {
  const plan = bookPlan(zone);
  if (plan?.layout === 'connections') return plan;
}

export type StudyPlan = Extract<CompiledActivity, { layout: 'study' }>;
export type WordPlan = Extract<CompiledActivity, { layout: 'word' }>;
export type TrackPlan = Extract<CompiledActivity, { layout: 'tracks' | 'lotus' }>;
export type ReasoningPlan = Extract<CompiledActivity, { layout: 'reasoning' }>;

/** 自拟问题与答数分两格，必须成对交给老师。 */
export function hasQuestionPair(zone: string, cell?: string) {
  const plan = bookPlan(zone);
  const pairs = paperInfo(plan)?.submit.pairs;
  if (!pairs?.length || !plan) return false;
  if (!cell) return true;
  const name = cell.replace(/^\d+\./, '');
  return pairs.some(i => plan.groups[i]?.includes(name));
}

export function attachedCell(zone: string, cell: string) {
  const p = bookPlan(zone);
  if (!p) return false;
  const id = cell.slice(String(p.page).length + 1);
  return cell === p.page + '.' + id && p.groups.some(g => g.includes(id)) && !printedCells(p).includes(id);
}
export function activityPlan(zone: string) {
  const p = bookPlan(zone);
  if (p && (p.layout === 'share' || p.layout === 'baskets' || p.layout === 'dotFacts' || p.layout === 'quotient')) return p;
}

export type MultiplesPlan = Extract<CompiledActivity, { layout: 'multiples' }>;

// 一道整式沿用第一个原格的键，书写、批改、作答记录都按这个键定位。
export function logicalCells(p: CompiledActivity, ids: string[]) {
  if (p.layout !== 'multiples' || !p.lines) return ids.slice();
  return ids.filter(id => !p.lines!.some(line => line.slice(1).includes(id)));
}

export type AnswerKind = ResponseKind | 'character' | 'fact' | 'product' | 'division';
export function answerKind(zone: string, cell: string): AnswerKind {
  const p = bookPlan(zone);
  if (!p) return 'digits';
  const id = cell.replace(/^\d+\./, '');
  const index = p.groups.flat().indexOf(id);
  if (index < 0) return 'digits';
  if (p.layout === 'mathLesson') {
    const k = p.parts.flatMap(part => part.blanks)[index].kind;
    return k === 'expression' || k === 'fraction' ? 'equation' : k === 'text' ? 'unit' : 'digits';
  }
  const slot = p.groups.flatMap(group => logicalCells(p, group)).indexOf(id);
  return paperInfo(p)?.submit.roles[slot] ?? 'digits';
}
