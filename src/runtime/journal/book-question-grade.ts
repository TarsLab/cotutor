/**
 * 同一张答卷可以既有固定算式又有孩子自己的问题。两路并行识图，按原题分组汇合。
 * 已知条件和标准写法都来自家庭服务。识图失败的组保留原笔，不影响另一组通过。
 */
import type { RelationPlan, TimesLessonPlan } from '../../schema/book-activity.ts';
import { decodeOral } from '../../schema/book-squares.ts';
import type { BookInk } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import type { AnswerSheet } from './book-hand-in.ts';
import { readOpenGroups } from './book-open-grade.ts';
import type { RowResult } from './book-reasoning-grade.ts';
import { checkRelation, relationProblem } from './book-relation-grade.ts';
import { checkTimes, timesProblem } from './book-times-grade.ts';
import { inkBounds } from './book-work-image.ts';

const unavailable = (): RowResult => ({ verdict: 'unavailable' });
type Ink = (id: string) => BookInk['ink'] | undefined;
type Read = (ids: string[]) => Promise<(string | null)[]>;

export async function gradeQuestions(plan: RelationPlan | TimesLessonPlan, answers: ReadonlyMap<string, string>, groups: string[][], ink: Ink, model: string, look: Look,
  paper: AnswerSheet, read: Read): Promise<RowResult[]> {
  const rows = plan.groups.map(row => row.map(id => plan.page + '.' + id)), ids = rows.flat();
  const problem = plan.layout === 'timesLesson' ? timesProblem(plan, rows.length - 1)
    : relationProblem(plan.model, rows.length - 1);
  const ready = [], fixed: string[] = [], results = new Map<string, RowResult>();
  for (const cells of groups) {
    const index = rows.findIndex(row => row.includes(cells[0]));
    if (!problem || problem.format !== 'question' && index !== rows.length - 1) {
      fixed.push(...cells.filter(id => ink(id)?.length));
      continue;
    }
    const question = decodeOral(ink(cells[0]));
    const corrections = cells.filter((cell, i) => {
      if (!i && question) return false;
      const { moved, t, b } = inkBounds(ink(cell) ?? []);
      return !moved || b - t < (i ? 40 : 12);
    });
    if (corrections.length) results.set(cells[0], { verdict: 'unclear', corrections });
    else ready.push({ index, cells, question });
  }

  // 两路识图可并行。某一路失败时，另一路仍可保存已通过的原笔。
  const [text, questions] = await Promise.all([
    fixed.length ? read(fixed).catch(() => []) : [],
    readOpenGroups(problem, ready, model, look, paper),
  ]);
  const written = new Map(fixed.map((id, i) => [id, text.length === fixed.length ? text[i] : null]));
  ready.forEach(({ cells }, i) => results.set(cells[0], questions[i]));
  return groups.map(cells => {
    const marked = results.get(cells[0]);
    if (marked) return marked;
    if (cells.some(id => written.get(id) === null)) return unavailable();
    const corrections = cells.filter(id => written.get(id) === '?');
    if (corrections.length) return { verdict: 'unclear', corrections };
    const values = cells.map(id => written.get(id) ?? undefined);
    if (values.every(v => !v)) return unavailable();
    const expected = cells.map(id => answers.get(id)!);
    if (plan.layout === 'timesLesson') return checkTimes(plan, cells, values, expected);
    return checkRelation(plan.model, ids.indexOf(cells[0]), cells, values, expected, plan);
  });
}
