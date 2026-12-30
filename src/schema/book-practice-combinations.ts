/** 分物、比长短和两类动物都要按小问列出印刷条件。 */
export { questionRoles } from './book-question-rows.ts';

export type Task = 'sachets' | 'compareLengths' | 'poultry';
export const isQuestionTask = (task?: string): task is Task =>
  task === 'sachets' || task === 'compareLengths' || task === 'poultry';
