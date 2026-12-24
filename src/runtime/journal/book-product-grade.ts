/**
 * 乘法表按行列推导。缺角小表必须整体出现在同一张表里，不能逐格拼凑两种填法。
 * 除法按一对乘数核对，允许先写任一方向。批改不依赖孩子是否已经填了大表。
 */
import { printedProductCount, productCells, productPairs, productRows, productWindows, type ConnectionPlan } from '../../schema/book-connections.ts';
import type { RowResult } from './book-reasoning-grade.ts';

type ProductPlan = Extract<ConnectionPlan, { task: 'products' }>;
const pairs = productPairs();
const division = pairs.flatMap(([a, b]) => [...new Set([a * b + '÷' + a + '=' + b, a * b + '÷' + b + '=' + a])]);

export function connectionAnswers(plan: ConnectionPlan, writes: { at: string; text: string }[]) {
  if (plan.task !== 'products') return writes.length ? undefined : [];
  const ids = plan.groups.flat(), sample = new Map(writes.map(w => [w.at, w.text]));
  if (writes.length !== printedProductCount || sample.size !== printedProductCount) return;
  const answers = productCells(plan.material).map(([r, c]) => String(r * c));
  if (answers.some((v, i) => sample.get(ids[i]) !== v)) return;
  for (const given of plan.material.windows) {
    const match = productWindows(given).find(({ blanks }) => blanks.every((v, i) => v === sample.get(ids[answers.length + i])));
    if (!match) return;
    answers.push(...match.blanks);
  }
  return [...answers, ...division];
}

export function checkProducts(plan: ProductPlan, group: string[], values: (string | undefined)[], expected: string[]): RowResult {
  const unclear = group.filter((_, i) => values[i] === '?');
  if (unclear.length || !values.some(v => v !== undefined)) return { verdict: 'unclear', corrections: unclear };
  const row = plan.groups.findIndex(g => plan.page + '.' + g[0] === group[0]);
  const pair = row >= productRows && group.length === 2;
  if (pair && values[0] && values[0] === values[1] && expected.includes(values[0]))
    return { verdict: 'retry', corrections: [group[1]] };
  const given = plan.material.windows[row - 9];
  const options = given ? productWindows(given).map(w => w.blanks) : pair ? [expected, [...expected].reverse()] : [expected];
  // 只指出和最接近的一种合法排法不符的格。漏填的位置不猜，也不发凭据。
  const mismatches = options.map(choice => group.filter((_, i) => values[i] !== undefined && choice[i] !== values[i]));
  const corrections = mismatches.reduce((a, b) => a.length <= b.length ? a : b);
  return corrections.length ? { verdict: 'retry', corrections } : { verdict: 'correct' };
}

/** 同时用于讲评和孩子开口时的当前位置。只说纸上能看到的条件。 */
export function productLocation(plan: ProductPlan, cell: string) {
  const id = cell.slice(String(plan.page).length + 1);
  const index = plan.groups.flat().indexOf(id);
  if (index < 0) return '';
  const positions = productCells(plan.material);
  if (index < positions.length) {
    const [r, c] = positions[index];
    return '大表第' + r + '行第' + c + '列';
  }
  const group = plan.groups.findIndex(g => g.includes(id));
  if (index < printedProductCount) {
    const blank = plan.material.windows[group - 9].flatMap((v, i) => v === null ? [i] : []);
    const corner = blank[plan.groups[group].indexOf(id)];
    return (group === 9 ? '左' : '右') + '边小表的' + ['左上', '右上', '左下', '右下'][corner] + '格';
  }
  const [a, b] = pairs[group - productRows];
  const row = plan.groups[group];
  const which = row.length === 1 ? '' : row[0] === id ? '第一道' : '第二道';
  return a + '乘' + b + '对应的' + which + '除法';
}
