/**
 * 分物、比长短和两类动物共用小问。题稿按问法列条件，fields 按讲解入口指向原笔。
 * 观察不新增格子，整式和答数各有自己的原笔。识图、答卷和批改按格的用途查找，不能用余数猜。
 */
import { mappedQuestions, questionEntries } from './book-question-rows.ts';
export { questionRoles } from './book-question-rows.ts';
import type { PracticePlan } from './book-activity.ts';
import type { PracticeMaterial } from './book-practice-source.ts';

type Task = 'sachets' | 'compareLengths' | 'poultry';
type Sachet = PracticeMaterial['sachets']['questions'][number];
export type PracticeQuestion = PracticeMaterial[Task]['questions'][number];
export type QuestionPlan = Extract<PracticePlan, { task: Task }>;
export const isQuestionTask = (task?: string): task is Task =>
  task === 'sachets' || task === 'compareLengths' || task === 'poultry';
export const isQuestionPlan = (p?: PracticePlan): p is QuestionPlan =>
  isQuestionTask(p?.task);

export function animalEntries(m: PracticeMaterial['poultry']) {
  return questionEntries(m.questions).map(({ question, phase }) => ({ question, observe: phase === 'observe' }));
}

export function questionRows(p: QuestionPlan) {
  return mappedQuestions<PracticeQuestion>(p, p.material.questions);
}

export function questionField(p: QuestionPlan, slot: number) {
  for (const row of questionRows(p)) {
    const cell = row.cells.find(c => c.slot === slot);
    if (cell) return { ...row, ...cell };
  }
  throw Error('本问缺少对应的作答格');
}

// 向老师说明求助位置，和整卷转写使用相同的顺序。算式和答句不一定存放在相邻的两个格号。
const positions = { question: '问题', answer: '答句括号', equation: '算式',
  left: '算式左数', operator: '算式圆圈内', right: '算式右数', result: '等号后' };

export function questionLocation(p: QuestionPlan, slot: number) {
  const { question: q, index, role } = questionField(p, slot);
  const animal = p.task === 'poultry' && (q.kind === 'sum' || q.kind === 'product')
    ? p.material.words.animals[animalIndex(q.kind)] : '';
  const label = p.task === 'poultry' && role === 'answer' ? '答句中' : positions[role];
  return '第' + (index + 1) + '问' + animal + '的' + label;
}

export function sachetText(m: PracticeMaterial['sachets'], q: Sachet) {
  const { rows, cols, words: { item, unit, group, action } } = m;
  const all = rows * cols + ' ' + unit + item;
  switch (q.kind) {
    case 'total': return ['每行有 ' + cols + ' ' + unit + item + '，有 ' + rows + ' 行，一共有', unit];
    case 'each': return [all + '，平均' + action + '成 ' + q.parts + ' ' + group + '，每' + group, unit];
    case 'parts': return [all + '，每 ' + q.each + ' ' + unit + action + '一' + group + '，可以' + action + '成', group];
  }
}

export const animalIndex = (kind: 'sum' | 'product') => kind === 'sum' ? 0 : 1;

export function animalAnswer(m: PracticeMaterial['poultry'], kind: 'sum' | 'product') {
  return m.owner + '家养了多少' + m.words.unit + m.words.animals[animalIndex(kind)] + '？';
}
