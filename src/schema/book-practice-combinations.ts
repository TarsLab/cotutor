/**
 * 分物、比长短和两类动物共用小问。题稿按问法列条件，fields 按讲解入口指向原笔。
 * 观察不新增格子，整式和答数各有自己的原笔。按入口次序核对跟学和题稿。
 */
import { questionEntries } from './book-question-rows.ts';
export { questionRoles } from './book-question-rows.ts';
import type { PracticePlan } from './book-activity.ts';
import type { PracticeMaterial } from './book-practice-source.ts';

type Task = 'sachets' | 'compareLengths' | 'poultry';
export type PracticeQuestion = PracticeMaterial[Task]['questions'][number];
export type QuestionPlan = Extract<PracticePlan, { task: Task }>;
export const isQuestionTask = (task?: string): task is Task =>
  task === 'sachets' || task === 'compareLengths' || task === 'poultry';

export function animalEntries(m: PracticeMaterial['poultry']) {
  return questionEntries(m.questions).map(({ question, phase }) => ({ question, observe: phase === 'observe' }));
}

export const animalIndex = (kind: 'sum' | 'product') => kind === 'sum' ? 0 : 1;
