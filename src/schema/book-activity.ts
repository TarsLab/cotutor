/**
 * 讲稿和舞台共用的题目索引。只含原题、格子顺序和教具参数。
 * 识图按每格的用途读笔迹，数学核对仍在服务端进行。不要把备课或示范值抄进索引。
 */
import { shopLayout, shopping } from './book-shop.ts';
import type { GuideActivity } from './book-activity-source.ts';
import type { publicActivity } from './book-illustration-source.ts';
import { distanceLayouts } from './book-distance-tasks.ts';
import { animalQuestions, isQuestionPlan, questionField } from './book-practice-combinations.ts';
import { tableHeaders } from './book-practice-tables.ts';
import { sortingKind } from './book-sorting-tasks.ts';
import { timesLayouts } from './book-times-tasks.ts';
import { sharingKind, sharingLayouts } from './book-sharing-tasks.ts';
import { relationLayout } from './book-relations.ts';
import { printedProductCount } from './book-connections.ts';
import { activities } from './book-activity-data.ts';
import { assignments, printedCells, type ResponseKind } from './book-reasoning.ts';

export type CompiledActivity = NonNullable<ReturnType<typeof publicActivity>> & {
  page: number; kind: 'problem' | 'example' | 'column' | 'figure' | 'group' | 'note' | 'table' | 'bubble'; method: string; starts: number[];
};
export type BookActivities = Readonly<Record<string, CompiledActivity>>;

// 家庭服务按异步请求取本代题面，舞台每个窗口只有一份正在看的课。题库只能整份切换，
// 指定了本课就不从旧包补题。旧课收起时，不能清掉后来打开的一课。
let source: (() => BookActivities | undefined) | undefined;
export function bindBookActivities(read: () => BookActivities | undefined) {
  source = read;
  return () => { if (source === read) source = undefined; };
}
export const bookActivities = (): BookActivities => source?.() ?? activities;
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
export function listOfDigits(plan: ExplorePlan, cell: string) {
  const index = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
  return index >= 0 && plan.parts.some((p, i) => p.inequality && plan.fields[i][1] === index);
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
export function relationPlan(zone: string): RelationPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'relations') return p;
}
export type PracticePlan = Extract<CompiledActivity, { layout: 'practice' }>;
export function practicePlan(zone: string): PracticePlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'practice') return p;
}
export function connectionPlan(zone: string) {
  const plan = bookPlan(zone);
  if (plan?.layout === 'connections') return plan;
}

/** 附卷的除法共用一个求助入口，老师只挑两组举例。 */
export function divisionExamples(zone: string, start: number) {
  const plan = connectionPlan(zone);
  return plan?.task === 'products' && start === plan.starts.at(-1);
}

export type StudyPlan = Extract<CompiledActivity, { layout: 'study' }>;
export function studyPlan(zone: string): StudyPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'study') return p;
}
export type WordPlan = Extract<CompiledActivity, { layout: 'word' }>;
export function wordPlan(zone: string): WordPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'word') return p;
}
export type TrackPlan = Extract<CompiledActivity, { layout: 'tracks' | 'lotus' }>;
export function trackPlan(zone: string): TrackPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'tracks' || p?.layout === 'lotus') return p;
}
export type ReasoningPlan = Extract<CompiledActivity, { layout: 'reasoning' }>;
export function reasoningPlan(zone: string): ReasoningPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'reasoning') return p;
}

/** 自拟问题与答数分两格，必须成对交给老师。 */
export function hasQuestionPair(zone: string, cell?: string) {
  const plan = bookPlan(zone);
  if (((plan?.layout === 'timesLesson' || plan?.layout === 'relations') && shopping(plan)?.questions.at(-1)?.kind === 'pose') ||
      (plan?.layout === 'practice' && (plan.task === 'factsLife' ||
        plan.task === 'poultry' && animalQuestions(plan.material).at(-1)?.kind === 'pose')))
    return cell === undefined || plan.groups.at(-1)!.includes(cell.replace(/^\d+\./, ''));
  return (plan?.layout === 'reasoning' && plan.task === 'pose') || (plan?.layout === 'review' && plan.task === 'cube');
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
export function multiplesPlan(zone: string): MultiplesPlan | undefined {
  const p = bookPlan(zone);
  if (p?.layout === 'multiples') return p;
}

// 一道整式沿用第一个原格的键，书写、批改、作答记录都按这个键定位。
export function logicalCells(p: CompiledActivity, ids: string[]) {
  if (p.layout !== 'multiples' || !p.lines) return ids.slice();
  return ids.filter(id => !p.lines!.some(line => line.slice(1).includes(id)));
}

export type AnswerKind = ResponseKind | 'character' | 'fact' | 'product' | 'division';
const dotFields: AnswerKind[] = ['fact', 'product', 'division'];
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
  if (p.layout === 'explore') return p.parts.flatMap(part => part.slots)[index].as;
  if (p.layout === 'lengthLesson') {
    const { mode } = distanceLayouts[p.task];
    return mode === 'sign' ? 'character' : mode === 'unit' ? 'unit' : 'digits';
  }
  if (p.layout === 'campus' && p.task === 'record') return 'character';
  if (p.layout === 'sorting') return sortingKind(p.task, index);
  if (p.layout === 'timesLesson') {
    const shop = shopping(p);
    if (shop) return shopLayout(shop, p).rows.flat()[index];
    const { single, rows } = timesLayouts[p.task];
    return single ?? rows.flat()[index];
  }
  if (p.layout === 'sharingLesson') return sharingKind(p.task, index);
  if (p.layout === 'relations') return relationLayout(p.model, p).rows.flat()[index];
  if (p.layout === 'practice') {
    if (p.task === 'symbols') return 'character';
    if (p.task === 'lengthUnits') return 'unit';
    if (p.task === 'homes' || (p.task === 'cars' || p.task === 'classify') && tableHeaders(p).includes(index)) return 'fact';
    if (isQuestionPlan(p)) {
      const { role } = questionField(p, index);
      if (role === 'operator') return 'character';
      return role === 'question' || role === 'equation' ? role : 'digits';
    }
    if (p.task === 'factsLife' && index === p.material.expressions.length) return 'question';
  }
  if (p.layout === 'connections') return index < printedProductCount ? 'digits' : 'division';
  if (p.layout === 'review') {
    if (p.task === 'cube') return index === 0 ? 'question' : 'digits';
    if (p.task === 'facts') return 'equation';
    if (p.task !== 'partition' && p.task !== 'order') return index % 2 ? 'digits' : 'equation';
  }
  if (p.layout === 'study') {
    if (p.task === 'divisionTable') return 'division';
    if (p.task === 'triangle') return index === 0 ? 'character' : 'fact';
  }
  if (p.layout === 'word') return index < 2 ? 'equation' : 'digits';
  if (p.layout === 'reasoning') {
    const row = assignments[p.task].row;
    return row[index % row.length];
  }
  if (p.layout === 'multiples') {
    if (p.motif === 'recall') return p.gaps![index].startsWith('_') ? 'character' : 'fact';
    if (p.lines?.some(line => line[0] === id)) return 'product';
    if (p.groups.some(g => g.at(-1) === id)) return 'fact';
  }
  if (p.layout === 'dotFacts') return dotFields[index];
  if (p.layout === 'array' && p.long.includes(id)) return 'fact';
  if (p.layout === 'quotient' && index % (p.withResult ? 3 : 2) === 1) return 'character';
  return 'digits';
}
