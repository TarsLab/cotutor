/**
 * 探究教具按原题条件计算。画面用来分组，制稿时另核对讲词里的板书和每个数的含义。
 * 试填严格小于号时先退一再除，整除时不能把刚好相等的一组也算进去。
 */
import type { ExplorePart, ExploreTool } from './book-explore-source.ts';

export type DivisionTool = Extract<ExploreTool, { kind: 'divide' }>;
export function distribution({ total, by, mode }: DivisionTool) {
  const q = Math.floor((total - Number(mode === 'limit')) / by), used = q * by;
  return { q, used, left: total - used, groups: mode === 'deal' ? by : q, size: mode === 'deal' ? q : by };
}
export function divisionResult(t: DivisionTool) {
  const { q, left } = distribution(t);
  return t.mode === 'limit' ? q + '×' + t.by + '<' + t.total
    : t.total + '÷' + t.by + '=' + q + (left ? '……' + left : '');
}
export function divisionValue(t: DivisionTool, role: NonNullable<ExplorePart['slots'][number]['role']>) {
  const { q, left, used } = distribution(t);
  const answers = {
    total: t.total, divisor: t.by, quotient: q, remainder: left, product: used, tens: Math.floor(used / 10), ones: used % 10,
    more: (t.by - left) % t.by, capacity: q + Number(left > 0), maximum: t.by - 1, limit: q,
    cycle: left || t.by, division: '÷', times: '×', plus: '+', result: q, equation: divisionResult(t), compare: '<',
  };
  return String(answers[role]);
}
