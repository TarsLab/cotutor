/**
 * 万以内的数按个位在前存珠数，遇到十颗保留中间态，让孩子逐档交换。
 * 动作、读法和逐格核对都从起点与步长计算。空档只占数位，连续的零合读一次。
 */
import type { ExplorePart, ExploreTool } from './book-explore-source.ts';

export type PlaceTool = Extract<ExploreTool, { kind: 'place' }>;
type PlaceRole = NonNullable<ExplorePart['slots'][number]['role']>;
export const places = ['个', '十', '百', '千', '万'];
const digits = '零一二三四五六七八九';
export function readNumber(n: number): string {
  if (n === 0) return digits[0];
  let text = '', gap = false;
  for (let i = places.length - 1; i >= 0; i--) {
    const digit = digitAt(n, i);
    if (!digit) { gap = !!text; continue; }
    if (gap) text += digits[0];
    if (digit !== 1 || i !== 1 || text) text += digits[digit];
    if (i) text += places[i];
    gap = false;
  }
  return text;
}
// 例如六步分成两排三个数。报数与图共用分段，避免最后一排只剩一次报数。
export const countWidth = (n: number) => Math.ceil(n / Math.max(1, Math.ceil(n / 5)));
export const digitAt = (n: number, i: number) => Math.floor(n / (10 ** i)) % 10;
export const placeX = (size: number, i: number) => 400 + ((size - 1) / 2 - i) * Math.min(168, 700 / size);
export const rodValue = (beads: number[]) => beads.reduce((sum, n, i) => sum + n * 10 ** i, 0);
export const rodsAt = (n: number, size: number) => Array.from({ length: size }, (_, i) => digitAt(n, i));

/** 跟学从前一个数开始报数时，那个数可能正是题目要孩子找的。只摆题面明示的起点。 */
export function countingStart(t: PlaceTool, prompt: string, lines?: string[]) {
  const given: string[] = prompt.match(/\d+|[零一二三四五六七八九十百千万]+/g) ?? [];
  // 数列中的首项也可以明示起点。只取开头的数，保留空着的首项。
  const lead = lines?.[0]?.match(/^(\d+)[、，]/)?.[1];
  if (lead) given.push(lead);
  const visible = (n: number) => given.includes(String(n)) || given.includes(readNumber(n));
  if (!t.from || visible(t.from)) return t.from;
  const next = t.from + (t.by ?? 0);
  return t.times === 2 && visible(next) ? next : 0;
}

/** 限定档数和总珠数时，按目标方向逐档放满。空档也要保留，不能自动换一档。 */
export function extremeValue({ rods, beads, seek }: NonNullable<PlaceTool['limit']>) {
  if (beads > 9 * rods) return;
  const counts = Array.from({ length: rods }, (_, i) => Math.max(0, Math.min(9, beads - i * 9)));
  return rodValue(seek === 'largest' ? counts.reverse() : counts);
}

/** 独立拨珠先留住同档的十颗，孩子选择换珠才往左移。限颗数的摆法每档至多九颗。 */
export function changeRod(rods: number[], column: number, action: 'add' | 'remove' | 'trade', limit?: number) {
  if (!Number.isInteger(column) || column < 0 || column >= rods.length) return rods;
  const result = rods.slice(), n = rods[column];
  if (action === 'remove') {
    if (n <= 0) return rods;
    result[column]--;
  } else if (action === 'trade') {
    if (limit !== undefined || n !== 10 || column + 1 >= rods.length || rods[column + 1] >= 10) return rods;
    result[column] = 0;
    result[column + 1]++;
  } else {
    if (rods.includes(10) || n === 9 && (column + 1 === rods.length || limit !== undefined)) return rods;
    if (limit !== undefined && rods.reduce((a, b) => a + b, 0) >= limit) return rods;
    result[column]++;
    if (rodValue(result) > 10000) return rods;
  }
  return result;
}

export function validPlace(t: PlaceTool) {
  if (t.limit && (t.mode !== 'build' || extremeValue(t.limit) !== t.from)) return false;
  const delta = t.by ?? 0, len = t.times ?? 1, end = t.from + len * delta;
  if (end < 0 || end > 10000) return false;
  if (t.mode === 'count') return !!delta && !!t.times;
  if (t.mode === 'exchange') return !t.times && delta > 0 && digitAt(t.from, Math.log10(delta)) === 9;
  return t.by === undefined && t.times === undefined;
}

export function placeFacts(t: PlaceTool) {
  const change = t.by ?? 0, end = t.from + change * (t.times ?? 1);
  const column = change ? Math.log10(Math.abs(change)) : t.limit?.seek === 'largest' ? t.limit.rods - 1 : 0;
  const size = t.limit?.rods ?? Math.max(3, String(Math.max(t.from, end)).length);
  const origin = rodsAt(t.from, size);
  const trades: number[][] = [];
  if (t.mode === 'exchange') {
    let beads = origin.slice();
    beads[column]++;
    trades.push(beads);
    for (let i = column; i + 1 < size && beads[i] === 10; i++) {
      beads = beads.slice();
      beads[i] = 0;
      beads[i + 1]++;
      trades.push(beads);
    }
  }
  const counts = Array.from({ length: t.times ?? 0 }, (_, i) => t.from + (i + 1) * change);
  const demo = t.limit ? end + '　共' + t.limit.beads + '颗'
    : t.mode === 'exchange' ? t.from + '＋' + change + '＝' + end
    : t.mode === 'count' ? t.from + '　每次' + (change > 0 ? '加' : '减') + Math.abs(change) + '　数到' + end
    : end + '　' + readNumber(end);
  return { size, end, column, origin, trades, counts, demo };
}

export function placeValue(t: PlaceTool, role: PlaceRole, index?: number) {
  const { counts, end } = placeFacts(t);
  if (role === 'result') return String(end);
  if (role === 'stepCount' && t.mode === 'count') return String(t.times);
  if (role === 'reading') return readNumber(end);
  if (role === 'term') return index !== undefined && counts[index] !== undefined ? String(counts[index]) : undefined;
  const power = ['ones', 'tens', 'hundreds', 'thousands', 'tenThousands'].indexOf(role);
  if (power >= 0) return String(digitAt(end, power));
  const part = ['unitPart', 'tenPart', 'hundredPart', 'thousandPart'].indexOf(role);
  if (part >= 0) return String(digitAt(end, part) * 10 ** part);
}
