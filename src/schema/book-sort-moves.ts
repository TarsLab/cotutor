/**
 * 分类盘每一步怎么变，装包核对和示范动画共用。每件实物在每个标准下只占一格，换标准可找回之前的分法。
 * values = 当前标准、盒数、各标准的筛选列、各标准下每件的去向、可旋转卡的八分之一圈数。-1 表示未选。
 * input = [0,卡号,列号]、[1,标准]、[2,卡号] 转卡、[3,盒数] 或 [4,标准,列号] 只看一组。均从零编号。
 */
import type { SortTool } from './book-sort.ts';

export function sortStart(t: SortTool): number[] {
  return [0, t.style === 'boxes' ? 1 : 0, ...Array(t.rules.length * (1 + t.tokens.length)).fill(-1),
    ...Array(t.rotate ? t.tokens.length : 0).fill(0)];
}

function sortOffset(t: SortTool, r: number) {
  return 2 + t.rules.length + r * t.tokens.length;
}

export function sortValid(t: SortTool, v: number[]): boolean {
  const n = t.tokens.length, rules = t.rules.length, boxes = t.style === 'boxes';
  if (!Array.isArray(v) || v.length !== sortOffset(t, rules) + (t.rotate ? n : 0)) return false;
  for (const i of v) if (!Number.isInteger(i)) return false;
  if (v[0] < 0 || v[0] >= rules || (boxes ? v[1] < 1 || v[1] > n : v[1] !== 0)) return false;
  for (const [r, rule] of t.rules.entries()) {
    const size = boxes ? v[1] : rule.bins.length, filter = v[2 + r];
    if (filter < -1 || filter >= size || (v[0] === r && filter !== -1)) return false;
    if (filter >= 0 && !v.slice(sortOffset(t, r), sortOffset(t, r + 1)).includes(filter)) return false;
    for (let i = 0; i < n; i++) {
      const bin = v[sortOffset(t, r) + i];
      if (bin < -1 || bin >= size || (t.style === 'chart' && bin >= 0 && bin !== i % size)) return false;
    }
  }
  return !t.rotate || v.slice(-n).every(step => step >= 0 && step < 8);
}

export function sortView(t: SortTool, v: number[]) {
  const rule = v[0], bins = t.rules[rule].bins.slice(0, v[1] || undefined);
  const placements = t.rules.map((_, r) => v.slice(sortOffset(t, r), sortOffset(t, r + 1)));
  const visible = t.tokens.map((_, i) => placements.every((a, r) => v[r + 2] < 0 || v[r + 2] === a[i]));
  const positions = placements[rule];
  const groups = bins.map((_, b) => positions.flatMap((pos, i) => visible[i] && pos === b ? [i] : []));
  return { rule, bins, placements, positions, groups, visible, angles: t.rotate ? v.slice(-t.tokens.length) : [] };
}

export function sortMove(t: SortTool, v: number[], input: number[]): number[] | undefined {
  if (!sortValid(t, v) || !Array.isArray(input) || input.length < 2 || input.length > 3) return;
  for (const x of input) if (!Number.isInteger(x)) return;
  const [op, i, b] = input, next = v.slice(), n = t.tokens.length;
  if (input.length !== (op === 0 || op === 4 ? 3 : 2) || i < 0) return;
  switch (op) {
    case 0:
      if (i >= n || !sortView(t, v).visible[i]) return;
      next[sortOffset(t, v[0]) + i] = b;
      break;
    case 1:
      if (i >= t.rules.length || i === v[0]) return;
      next[0] = i;
      next[2 + i] = -1;
      break;
    case 2:
      if (!t.rotate || i >= n || !sortView(t, v).visible[i]) return;
      next[next.length - n + i] = (v[v.length - n + i] + 1) % 8;
      break;
    case 3:
      if (t.style !== 'boxes') return;
      next[1] = i;
      break;
    case 4:
      if (i === v[0] || i >= t.rules.length) return;
      next[2 + i] = b;
      break;
    default: return;
  }
  if (!sortValid(t, next) || next.every((x, j) => x === v[j])) return;
  return next;
}
