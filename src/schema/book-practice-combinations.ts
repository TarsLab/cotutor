/**
 * 分物、比长短和两类动物共用小问。题稿按问法列条件，fields 按讲解入口指向原笔。
 * 观察不新增格子，整式和答数各有自己的原笔。识图、答卷和批改按格的用途查找，不能用余数猜。
 */
import type { PracticePlan } from './book-activity.ts';
import type { PracticeMaterial, PracticeSourceMaterial } from './book-practice-source.ts';

type Sachet = Extract<PracticeMaterial['sachets'], { questions: unknown }>['questions'][number];
type Comparison = NonNullable<PracticeMaterial['compareLengths']['questions']>[number];
type Animal = NonNullable<PracticeMaterial['poultry']['questions']>[number];
export type PracticeQuestion = Sachet | Comparison | Animal;
type Task = 'sachets' | 'compareLengths' | 'poultry';
export type QuestionPlan = Extract<PracticePlan, { task: Task }>;
export const isQuestionTask = (task?: string): task is Task =>
  task === 'sachets' || task === 'compareLengths' || task === 'poultry';
export const isQuestionPlan = (p?: PracticePlan): p is QuestionPlan =>
  isQuestionTask(p?.task);

// 第 55 版及以前只给整题的数量。兼容时保留本题数字，不查同号题。
export function sachetQuestions(m: PracticeMaterial['sachets']): Sachet[] {
  return 'questions' in m ? m.questions : [
    { kind: 'total', form: 'split' }, { kind: 'each', parts: m.strings, form: 'split' },
    { kind: 'parts', each: m.perString, form: 'split' },
  ];
}
export function comparisons(m?: Pick<PracticeMaterial['compareLengths'], 'questions'>): Comparison[] {
  return m?.questions ?? [
    { kind: 'shorter', form: 'answer', measure: true }, { kind: 'longer', form: 'answer', measure: false },
  ];
}
export function animalQuestions(m?: Pick<PracticeMaterial['poultry'], 'questions'>): Animal[] {
  return m?.questions ?? [
    { kind: 'sum', form: 'equation', observe: true }, { kind: 'product', form: 'equation', observe: true },
    { kind: 'pose', prompt: '请提出其他数学问题并解答。', example: 'total' },
  ];
}

export function questions({ task, material: m }: QuestionPlan): PracticeQuestion[] {
  switch (task) {
    case 'sachets': return sachetQuestions(m);
    case 'compareLengths': return comparisons(m);
    case 'poultry': return animalQuestions(m);
  }
}

export function animalEntries(m: PracticeMaterial['poultry']) {
  return animalQuestions(m).flatMap(question => {
    const end = { question, observe: false };
    return question.kind !== 'pose' && question.observe ? [{ question, observe: true }, end] : [end];
  });
}

const roles = {
  answer: ['answer'], equation: ['equation', 'answer'],
  split: ['answer', 'left', 'operator', 'right', 'result'], pose: ['question', 'answer'],
} as const;
export const questionRoles = (q: Exclude<PracticeQuestion, { kind: 'pose' }>) => roles[q.form];
function entryRoles(q: PracticeQuestion) {
  return q.kind === 'pose' ? roles.pose : questionRoles(q);
}

export function questionMapping(task: Task, data?: PracticeSourceMaterial) {
  // 更早的源稿在补齐用词和旧材料前也要能检查原笔。
  const rows = data && 'questions' in data && data.questions ? data.questions
    : task === 'poultry' ? animalQuestions() : task === 'compareLengths' ? comparisons() : undefined;
  const sizes = rows ? rows.map(q => entryRoles(q).length) : [5, 5, 5];
  let next = 0;
  const fields = sizes.flatMap((n, i) => {
    const q = rows?.[i], cells = Array.from({ length: n }, () => next++);
    return q && 'observe' in q && q.observe ? [[], cells] : [cells];
  });
  return { sizes, fields, order: 'questions' as const, pose: rows?.at(-1)?.kind === 'pose' };
}

// 题稿每问的格号按用途排列，可以整组调换存档位置，也可对调同一问的笔迹。提问和答数留在末组。
export function questionRows(p: QuestionPlan) {
  const entries = p.fields.filter(row => row.length);
  const locations = p.groups.flatMap((row, group) => row.map((_, column) => ({ group, column })));
  return questions(p).map((question, index) => {
    const cells = entryRoles(question).map((role, i) => {
      const slot = entries[index][i];
      return { ...locations[slot], slot, role };
    });
    return { question, index, cells };
  });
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
