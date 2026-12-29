/**
 * 原页、保存和交卷共用的点列读法。这里只核对位置范围、重复项与是否齐全，
 * 不按学科解释操作。没有公开编码的原笔交给随书程序读取，不能作为页上文字。
 */
import type { SheetRecord } from './book-sheet.ts';
type Ink = [number, number][][];
type RecordState = { complete: boolean; text?: string };
const ready = (text?: string) => ({ complete: true, text });
const partial = { complete: false };

export function sheetRecord(b: SheetRecord, ink: Ink): RecordState | undefined {
  if (!ink.length) return partial;
  const c = b.codec;
  if (!c) return ready();
  if (ink.some(row => row.length !== (c.type === 'pairs' ? 2 : 1) ||
    row.some(([x, y]) => !Number.isInteger(x) || !Number.isInteger(y)))) return;
  const seen = new Set<number>();
  if (c.type === 'pairs') {
    for (const edge of ink) {
      const [[a, y], [b, z]] = edge;
      if (y !== c.y || z !== c.y || seen.has(a) || seen.has(b) || Math.min(a, b) < 1 ||
          Math.max(a, b) > 2 * c.count || (a > c.count) === (b > c.count)) return;
      seen.add(a); seen.add(b);
    }
    return ink.length === c.count ? ready() : partial;
  }
  if (c.type === 'point') {
    const [[x, y]] = ink[0];
    if (ink.length !== 1 || x < 1 || x > c.period || (x - 1 - c.from + c.period) % c.period > c.span) return;
    return y === c.done ? ready() : y === c.pending ? partial : undefined;
  }
  if (c.type === 'ranges') {
    for (const [[n, y]] of ink) {
      if (n < c.min || n > c.max || y !== c.y || seen.has(n)) return;
      seen.add(n);
    }
    const sorted = [...seen].sort((a, b) => a - b), values = [];
    for (let i = 0; i < sorted.length; i++) {
      const first = sorted[i];
      while (sorted[i + 1] === sorted[i] + 1) ++i;
      values.push(first === sorted[i] ? String(first) : first + '～' + sorted[i]);
    }
    return ready(values.join('、'));
  }
  const text: string[] = [];
  let pending = false;
  if (ink.length > (c.type === 'columns' ? c.values.length : c.limit)) return;
  for (const [i, [[x, y]]] of ink.entries()) {
    if (c.type === 'keys') {
      if (y !== c.y || !c.symbols[x - 1]) return;
      text.push(c.symbols[x - 1]);
    } else {
      if (x < 1 || x > (c.type === 'columns' ? c.values.length : ink.length) || seen.has(x)) return;
      if (c.type === 'sequence' && c.ordered && x !== i + 1) return;
      const token = c.type === 'columns' ? c.values[x - 1][y - 1] : c.symbols[y - c.base];
      if (!token) return;
      if (c.type === 'sequence' && c.gap === y) pending = true;
      text[x - 1] = token;
      seen.add(x);
    }
  }
  if (c.type === 'columns' && ink.length < c.values.length) pending = true;
  return pending ? partial : ready(text.join(''));
}
