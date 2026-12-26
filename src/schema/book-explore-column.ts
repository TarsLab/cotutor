/**
 * 竖式先把个位对齐，进位和退位只在相邻两列间走一步。隔零时保留中间的十，
 * 使每次换单位都能单看。整十、整百、整千的口算另用等值筹码。
 */
import type { ExplorePart, ExploreTool } from './book-explore-source.ts';
import { digitAt, rodsAt } from './book-explore-place.ts';

export type ColumnTool = Extract<ExploreTool, { kind: 'column' }>;
type Role = NonNullable<ExplorePart['slots'][number]['role']>;
type Change = { kind: 'borrow' | 'carry' | 'write'; place: number; left: number; right: number;
  extra: number; total: number; digit: number; top: number[]; written: string[]; carry: number[] };
export const columnX = (i: number) => 477 - i * 85;
export const columnResult = (t: ColumnTool) => t.op === 'add' ? t.left + t.right : t.left - t.right;

export function validColumn(t: ColumnTool) {
  const result = columnResult(t);
  if (result < 0 || result > 10000) return false;
  return !t.unit || t.left > 0 && t.right > 0 && Math.max(result, t.left, t.right) <= t.unit * 20 && t.left % t.unit === 0 && t.right % t.unit === 0;
}

export function columnFacts(t: ColumnTool) {
  const result = columnResult(t);
  const width = String(Math.max(t.left, t.right, result)).length;
  const top = rodsAt(t.left, width), low = rodsAt(t.right, width);
  const carry: number[] = Array(width).fill(0), written: string[] = Array(width).fill('');
  const changes: Change[] = [];
  const save = (kind: Change['kind'], place: number, left: number, right: number, extra: number, total: number) =>
    changes.push({ kind, place, left, right, extra, total, digit: total % 10,
      top: top.slice(), carry: carry.slice(), written: written.slice() });
  if (validColumn(t) && !t.unit) for (let i = 0; i < width; i++) {
    if (t.op === 'subtract' && top[i] < low[i]) {
      let j = i + 1;
      while (top[j] === 0) j++;
      for (; j > i; j--) {
        const before = top[j - 1];
        top[j]--;
        top[j - 1] += 10;
        save('borrow', j - 1, before, low[j - 1], 0, top[j - 1]);
      }
    }
    const total = t.op === 'add' ? top[i] + low[i] + carry[i] : top[i] - low[i];
    // 相减后最高几位抵消时，不在差的前面写零。中间和末尾的零照常写。
    if (i < String(result).length) written[i] = String(total % 10);
    save('write', i, top[i], low[i], carry[i], total);
    if (total >= 10) {
      carry[i + 1] = 1;
      save('carry', i, top[i], low[i], carry[i], total);
    }
  }
  const sign = t.op === 'add' ? '＋' : '－';
  const demo = t.left + sign + t.right + '＝' + result;
  const exchanges = changes.filter(c => c.kind !== 'write').length;
  return { result, width, sign, demo, changes, exchanges };
}

export function columnValue(t: ColumnTool, role: Role) {
  const { result, exchanges } = columnFacts(t);
  if (role === 'result') return String(result);
  if (role === 'stepCount' && !t.unit) return String(exchanges);
  if (role === 'operator') return t.op === 'add' ? '+' : '-';
  if (role === 'equation') return t.left + (t.op === 'add' ? '+' : '-') + t.right + '=' + result;
  const pos = ['ones', 'tens', 'hundreds', 'thousands', 'tenThousands'].indexOf(role);
  if (pos >= 0 && pos < String(result).length) return String(digitAt(result, pos));
}

export function columnChecks(t: ColumnTool): { name: string; tool: ColumnTool }[] {
  const result = columnResult(t);
  const add = (left: number, right: number): ColumnTool => ({ kind: 'column', op: 'add', left, right });
  const sub = (right: number): ColumnTool => ({ kind: 'column', op: 'subtract', left: t.left, right });
  return t.op === 'add'
    ? [{ name: '交换加数', tool: add(t.right, t.left) }]
    : [{ name: '差加减数', tool: add(result, t.right) }, { name: '被减数减差', tool: sub(result) }];
}
