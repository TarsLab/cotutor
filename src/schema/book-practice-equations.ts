/**
 * 题稿校验和家庭端批改共用的列式依据。按每问所求选择运算和单位，保留等分与按份分的区别。
 * 跟学只展示一个例子，不能把这个例子当作孩子的唯一写法。舞台只取题面和写格用途。
 */
import type { PracticeData, PracticeMaterial } from './book-practice-source.ts';
import type { PracticeQuestion, QuestionPlan } from './book-practice-combinations.ts';
import { poultryCounts } from './book-practice.ts';

function equation(left: number, op: '+' | '-' | '×' | '÷', right: number, unit: string, rows?: number) {
  const result = op === '+' ? left + right : op === '-' ? left - right : op === '×' ? left * right : left / right;
  const expression = left + op + right;
  const expressions = [expression];
  if (op === '+' || op === '×') expressions.push(right + op + left);
  if (rows) expressions.push(Array(rows).fill(result / rows).join('+'));
  return { left, op, right, unit, result, expressions, text: expression + '=' + result };
}

export function animalEquation(m: PracticeMaterial['poultry'], kind: 'sum' | 'product') {
  return kind === 'sum' ? equation(m.chickens[0], '+', m.chickens[1], m.words.unit)
    : equation(m.duckKinds, '×', m.each, m.words.unit, m.duckKinds);
}

export function questionEquation(p: Extract<PracticeData, { task: QuestionPlan['task'] }>, q: PracticeQuestion) {
  if (p.task === 'sachets') {
    const { cols, rows, words: { unit, group } } = p.material;
    if (q.kind === 'total') return equation(cols, '×', rows, unit, rows);
    if (q.kind === 'each') return equation(cols * rows, '÷', q.parts, unit);
    if (q.kind === 'parts') return equation(cols * rows, '÷', q.each, group);
  }
  if (p.task === 'compareLengths' && (q.kind === 'longer' || q.kind === 'shorter'))
    return equation(p.material.pencilCm, '-', p.material.knifeCm, '厘米');
  if (p.task === 'poultry') {
    if (q.kind === 'sum' || q.kind === 'product') return animalEquation(p.material, q.kind);
    if (q.kind === 'pose') {
      const { chickens: a, ducks: b } = poultryCounts(p.material);
      return q.example === 'total' ? equation(a, '+', b, p.material.words.unit)
        : equation(Math.max(a, b), '-', Math.min(a, b), p.material.words.unit);
    }
  }
  throw Error('小问与题型不匹配');
}
