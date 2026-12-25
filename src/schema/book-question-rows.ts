/**
 * 按小问的用途分配格位。讲解、转写和判题都按 fields 找原笔，观察不占格。
 * 一问可以分两步示范。自拟题仍按问题、答数的顺序一起交，其他整组和组内可换位。
 */
import { validItemFields } from './book-exercise-slots.ts';

const roles = {
  answer: ['answer'], equation: ['equation', 'answer'],
  split: ['answer', 'left', 'operator', 'right', 'result'], pose: ['question', 'answer'],
} as const;
type Row = { form: Exclude<keyof typeof roles, 'pose'>; observe?: boolean } |
  { kind: 'pose'; observe?: boolean; separate?: boolean };
type Sheet = { groups: string[][]; fields: number[][] };
export const questionRoles = (q: Extract<Row, { form: string }>) => roles[q.form];
function entryRoles(q: Row) {
  return 'form' in q ? questionRoles(q) : roles.pose;
}

export function questionEntries<T extends Row>(rows: T[]) {
  const entries: { phase: 'observe' | 'ask' | 'solve'; question: T; slots: number[] }[] = [];
  let next = 0;
  for (const question of rows) {
    if (question.observe) entries.push({ phase: 'observe', question, slots: [] });
    const slots = entryRoles(question).map(() => next++);
    if ('separate' in question && question.separate)
      entries.push({ phase: 'ask', question, slots: slots.splice(0, 1) });
    entries.push({ phase: 'solve', question, slots });
  }
  return entries;
}

export function questionShape(rows: Row[], intro = false) {
  const sizes = rows.map(q => entryRoles(q).length);
  const fields = questionEntries(rows).map(step => step.slots);
  if (intro) fields.unshift([]);
  const last = rows.at(-1);
  return { sizes, fields, pose: !!last && !('form' in last) };
}

export function validQuestionFields(p: Sheet, { sizes, fields, pose }: ReturnType<typeof questionShape>) {
  if (!validItemFields(p, fields) || p.groups.length !== sizes.length) return false;
  const starts = new Map<number, number>();
  let n = 0;
  for (const row of p.groups) {
    starts.set(n, row.length);
    n += row.length;
  }
  const slots = p.fields.flat();
  let i = 0;
  for (const size of sizes) {
    const group = slots.slice(i, i + size), start = Math.min(...group);
    if (starts.get(start) !== size || Math.max(...group) !== start + size - 1) return false;
    i += size;
  }
  return !pose || slots.at(-2) === n - 2 && slots.at(-1) === n - 1;
}

export function mappedQuestions<T extends Row>(p: Sheet, questions: T[]) {
  const slots = p.fields.flat();
  const locations = p.groups.flatMap((row, group) => row.map((_, column) => ({ group, column })));
  let next = 0;
  return questions.map((question, index) => {
    const cells = entryRoles(question).map(role => {
      const slot = slots[next++];
      return { ...locations[slot], slot, role };
    });
    return { question, index, cells };
  });
}
