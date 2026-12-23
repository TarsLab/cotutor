/**
 * 乘法表按行列推导。缺角小表必须整体出现在同一张表里，不能逐格拼凑两种填法。
 * 除法按一对乘数核对，允许先写任一方向。批改不依赖孩子是否已经填了大表。
 */
import { printedProductCount, productCells, productPairs, productRows, type ConnectionPlan } from '../../schema/book-connections.ts';
import type { RowResult } from './book-reasoning-grade.ts';

const positions = productCells(), pairs = productPairs();
// 只用小表中印好的数字找出全部合法位置。顺序是左上、右上、左下、右下。
function windows(given: (number | null)[]) {
  const choices: string[][] = [];
  for (let r = 1; r < 9; r++) for (let c = 1; c < 9; c++) {
    const block = [r * c, r * (c + 1), (r + 1) * c, (r + 1) * (c + 1)];
    if (given.every((v, i) => v === null || v === block[i]))
      choices.push(block.filter((_, i) => given[i] === null).map(String));
  }
  return choices;
}
const left = windows([null, 24, null, 30]), right = windows([null, null, null, 63]);
const division = pairs.flatMap(([a, b]) => [...new Set([a * b + '÷' + a + '=' + b, a * b + '÷' + b + '=' + a])]);

export function connectionAnswers(plan: ConnectionPlan, writes: { at: string; text: string }[]) {
  if (plan.task !== 'products') return writes.length ? undefined : [];
  const ids = plan.groups.flat(), sample = new Map(writes.map(w => [w.at, w.text]));
  if (writes.length !== printedProductCount || sample.size !== printedProductCount) return;
  const table = positions.map(([r, c]) => String(r * c));
  const printed = [...table, ...left[0]];
  const corner = right.find(choice => choice.every((v, i) => v === sample.get(ids[printed.length + i])));
  if (!corner || printed.some((v, i) => v !== sample.get(ids[i]))) return;
  return [...printed, ...corner, ...division];
}

export function checkProducts(group: string[], values: (string | undefined)[], expected: string[]): RowResult {
  const unclear = group.filter((_, i) => values[i] === '?');
  if (unclear.length || !values.some(v => v !== undefined)) return { verdict: 'unclear', corrections: unclear };
  const pair = group.length === 2 && expected.every(v => v.includes('÷'));
  if (pair && values[0] && values[0] === values[1] && expected.includes(values[0]))
    return { verdict: 'retry', corrections: [group[1]] };
  const options = group.length === 3 ? right : pair ? [expected, [...expected].reverse()] : [expected];
  // 只指出和最接近的一种合法排法不符的格。漏填的位置不猜，也不发凭据。
  const mismatches = options.map(choice => group.filter((_, i) => values[i] !== undefined && choice[i] !== values[i]));
  const corrections = mismatches.reduce((a, b) => a.length <= b.length ? a : b);
  return corrections.length ? { verdict: 'retry', corrections } : { verdict: 'correct' };
}

/** 同时用于讲评和孩子开口时的当前位置。只说纸上能看到的条件。 */
export function productLocation(plan: ConnectionPlan, cell: string) {
  const id = cell.slice(String(plan.page).length + 1);
  const index = plan.groups.flat().indexOf(id);
  if (index < 0) return '';
  if (index < positions.length) {
    const [r, c] = positions[index];
    return '大表第' + r + '行第' + c + '列';
  }
  if (index < printedProductCount) return ['左边小表的左上格', '左边小表的左下格', '右边小表的左上格',
    '右边小表的右上格', '右边小表的左下格'][index - positions.length];
  const group = plan.groups.findIndex(g => g.includes(id));
  const [a, b] = pairs[group - productRows];
  const row = plan.groups[group];
  const which = row.length === 1 ? '' : row[0] === id ? '第一道' : '第二道';
  return a + '乘' + b + '对应的' + which + '除法';
}
