/**
 * 不用识图的操作答卷。按原题算出卡片的次序，按实际隔开的相邻格检查等分。
 * 分割线可倒着画，也可以分几次画完。相同面积的折角和多出的一截不能通过。
 */
import { parseArithmetic } from '../../schema/book-arithmetic.ts';
import { readCuts, type OperationInk } from '../../schema/book-operations.ts';

export function orderedCards(cards: readonly string[]) {
  const values = cards.map(card => parseArithmetic(card)?.result);
  if (values.includes(undefined) || new Set(values).size !== cards.length) return;
  return cards.slice().sort((a, b) => values[cards.indexOf(a)]! - values[cards.indexOf(b)]!);
}

export function congruentRectangles(grid: { rows: number; cols: number }, ink: OperationInk, parts: number) {
  const { rows, cols } = grid;
  const cuts = readCuts(ink, grid);
  if (!cuts.length || !Number.isInteger(rows * cols / parts)) return false;
  const barriers = new Set<string>();
  const edge = (a: number, b: number) => Math.min(a, b) + ':' + Math.max(a, b);
  for (const [x, y, u, v] of cuts) {
    const across = x === u ? 1 : cols;
    const begin = Math.min(x, u) + cols * Math.min(y, v);
    for (let i = 0; i < Math.abs(x - u) + Math.abs(y - v); i++) {
      const cell = begin + i * (x === u ? cols : 1);
      barriers.add(edge(cell - across, cell));
    }
  }
  const labels = Array<number>(rows * cols).fill(-1);
  let count = 0, side = 0;
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] >= 0) continue;
    const queue = [i];
    labels[i] = count;
    let left = cols, right = -1, top = rows, bottom = -1;
    for (const n of queue) {
      const x = n % cols, y = Math.floor(n / cols);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      for (const other of [n - cols, n + cols, x > 0 ? n - 1 : -1, x + 1 < cols ? n + 1 : -1]) {
        if (labels[other] !== -1 || barriers.has(edge(n, other))) continue;
        labels[other] = count;
        queue.push(other);
      }
    }
    const w = right - left + 1, h = bottom - top + 1;
    if (queue.length !== w * h || queue.length * parts !== rows * cols) return false;
    if (count && side !== Math.min(w, h)) return false;
    side = Math.min(w, h);
    count++;
  }
  for (const key of barriers) {
    const [a, b] = key.split(':').map(Number);
    if (labels[a] === labels[b]) return false;
  }
  return count === parts;
}
