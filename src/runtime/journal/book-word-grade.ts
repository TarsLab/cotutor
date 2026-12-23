/**
 * 家庭服务核对同张答卷上的两式、两答。先按题意检查所用的量，再核对每个等号和单位。
 * 第二问可直接用第一问的得数，也可把第一式带入。瓶盖的两问从相同的总数独立计算。
 */
import type { WordPlan } from '../../schema/book-activity.ts';
import { wordWork } from '../../schema/book-word-steps.ts';
import { rowChecks, type RowResult } from './book-reasoning-grade.ts';

export function wordAnswers(plan: WordPlan, writes: { at: string; text: string }[]) {
  const ids = plan.groups.flat();
  if (ids.length !== 4 || writes.length) return;
  const rows = wordWork(plan);
  const answers = [...rows.map(r => r.formula.replaceAll(' ', '')), ...rows.map(r => String(r.result))];
  return new Map(ids.map((id, i) => [plan.page + '.' + id, answers[i]]));
}

const pair = (a: number | string, op: '×' | '+', b: number) => [a + op + b, b + op + a];
const groups = (each: number, n: number) => [...pair(each, '×', n), Array(n).fill(each).join('+'),
  ...(n > 2 && n % 2 === 0 ? [each * n / 2 + '+' + each * n / 2, ...pair(each * n / 2, '×', 2)] : [])];

function expressions({ model, numbers: [a, b, c] }: WordPlan) {
  const div = a + '÷' + b;
  const first = model === 'pencils' ? groups(a, b) : [div];
  switch (model) {
    case 'pencils': {
      // 人数能按盒数平分时，也可只看一盒分给几人。
      const perBox = c % b === 0 ? [a + '÷' + c / b, a + '÷(' + c + '÷' + b + ')'] : [];
      return [first, [a * b + '÷' + c, ...pair(a, '×', b).map(x => x + '÷' + c),
        ...first.map(x => '(' + x + ')÷' + c), ...perBox]];
    }
    case 'caps': return [first, [a + '÷' + c, ...pair(a / b, '×', b).flatMap(x => [x + '÷' + c, '(' + x + ')÷' + c])]];
    case 'prices': return [first, [a / b, div, '(' + div + ')'].flatMap(x => pair(x, '+', c))];
    case 'pots': {
      const n = a / b, saved = b - c;
      // 图案个数不变，也可以从原来的总盆数里减掉每个图案少用的花。
      const removed = [n * saved, ...pair(n, '×', saved), ...pair('(' + b + '-' + c + ')', '×', n)];
      if (saved === 1) removed.push(div);
      return [first, [...groups(c, n), div + '×' + c, ...pair('(' + div + ')', '×', c),
        ...removed.flatMap(x => [a + '-' + x, a + '-(' + x + ')'])]];
    }
  }
}

export function checkWord(plan: WordPlan, cells: string[], raw: (string | undefined)[]): RowResult {
  if (cells.length !== 4) return { verdict: 'unclear' };
  const { expect, formula, finish } = rowChecks(cells, raw);
  const models = expressions(plan);
  for (const [i, row] of wordWork(plan).entries()) {
    const unit = row.unit === '个图案' ? '个|个图案' : row.unit;
    formula(i, row.result, unit, s => models[i].includes(s), plan.model === 'pots' && i === 1);
    expect(i + 2, row.result);
  }
  return finish();
}
