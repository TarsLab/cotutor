/**
 * 综合练习的算式、口诀连线和量长位置。印刷页按千分比定线头，答卷按各列实际行数排版。
 * 入口顺序指向题稿的算式，fields 负责找对应的原笔。算式、得数和连线不能各用一套编号。
 */
import type { PracticeMaterial } from './book-practice-source.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { multiplicationFact, type Point } from './book-lesson-story.ts';

type Match = PracticeMaterial['matchFacts'];
type Entries = { fields: number[][] };

export const matchGroup = (p: Entries, entry: number) => p.fields[entry][0] / 2;

// 一步表内乘除，或先乘再加减。示范、手势和核对需要相同的中间数和口诀。
export function parsePracticeFact(expression: string) {
  const parts = /^([1-9]\d?[×÷][1-9])([+-][1-9]\d?)?$/.exec(expression);
  const firstStep = parts && parseArithmetic(parts[1]);
  if (!firstStep || (parts[2] && firstStep.op !== '×')) return;
  const { a, b, op, result: first } = firstStep;
  const division = op === '÷', delta = Number(parts[2] ?? 0), value = first + delta;
  if (value < 0 || value > 99) return;
  return { a, b, first, division, extra: Math.abs(delta), sign: delta < 0 ? '-' : '+',
    fact: multiplicationFact(division ? first : a, b), value };
}

export const factModels = ['rows', 'countRows', 'each', 'parts', 'chain'] as const;
type FactModel = typeof factModels[number];

// 同一道除法可以平均分成几份，也可以每份放几个。明确给出画法时，换序保留本式的分法。
export function validFactModel(expression: string, model?: FactModel) {
  const f = parsePracticeFact(expression);
  if (!f) return false;
  if (f.extra) return !model || model === 'chain';
  if (f.b < 2 || (f.division ? f.first : f.a) < 2) return false;
  return !model || (f.division ? model === 'parts' || model === 'each' : model === 'rows' || model === 'countRows');
}

export function factModel({ expressions, models }: PracticeMaterial['factsLife'], i: number): FactModel {
  if (models) return models[i];
  // 沿用未分项指定画法的题稿。第一道纯乘法先数一行，第一道除法先分再数。
  const s = expressions[i];
  if (/[+-]/.test(s)) return 'chain';
  const divide = s.includes('÷');
  const first = expressions.findIndex(e => !/[+-]/.test(e) && e.includes('÷') === divide) === i;
  return divide ? first ? 'parts' : 'each' : first ? 'countRows' : 'rows';
}

export function matchPosition({ links: { columns } }: Match, index: number) {
  const left = index < columns[0].length;
  const row = left ? index : index - columns[0].length;
  const column = columns[left ? 0 : 1];
  return { left, row, count: column.length, y: column[row] };
}

// 同一句有多个端点时，在字的两侧略微错开。只使用题稿的印刷坐标。
export function printedMatch(m: Match, i: number, target: number) {
  const { left, row, count, y } = matchPosition(m, i);
  const { x, y: ends } = m.links;
  const gap = Math.min(ends[target] - (ends[target - 1] ?? 0), (ends[target + 1] ?? 1000) - ends[target]);
  const step = Math.min(2.5, gap / count / 2);
  return { x1: left ? x[0] : x[3], y1: y, x2: left ? x[1] : x[2], y2: ends[target] + (row - (count - 1) / 2) * step };
}

// 空的一侧不占卷面。点击、拖动、擦线都使用和按钮相同的坐标，终点编号紧跟最后一道算式。
export function matchPaper(m: Match) {
  const size = m.expressions.length, choices = m.rhymes.length;
  const [left, right] = m.links.columns.map(col => col.length);
  const single = !left || !right;
  const rows = Math.max(left, right, choices);
  const block = (i: number) => {
    if (i >= size) return { x: single ? left ? 800 : 200 : 500, width: single ? 320 : 220, row: i - size, count: choices };
    const pos = matchPosition(m, i);
    const center = single ? 200 : 125;
    return { x: pos.left ? center : 1000 - center, width: single ? 320 : 250, row: pos.row, count: pos.count };
  };
  const center = (row: number, count: number) => (row + .5) * 1000 / count;
  function hit(x: number, y: number) {
    const at = (count: number) => Math.max(0, Math.min(count - 1, Math.floor(y * count)));
    if (left && x < (single ? .42 : .31)) return at(left);
    if (right && x > (single ? .58 : .69)) return left + at(right);
    const inside = single ? (left ? x >= .58 : x <= .42) : x >= .35 && x <= .65;
    if (inside) return size + at(choices);
  }
  function point(i: number, other?: number): Point {
    const { x, width, row, count } = block(i);
    const y = center(row, count);
    if (i < size) return [x + (x < 500 ? 1 : -1) * width / 2, y];
    if (other === undefined) return [x, y];
    const source = matchPosition(m, other);
    const delta = (source.row - (source.count - 1) / 2) * Math.min(9, 480 / (choices * source.count));
    return [x + (source.left ? -1 : 1) * width / 2, y + delta];
  }
  function style(i: number) {
    const { x, width, row, count } = block(i);
    return { left: (x - width / 2) / 10 + '%', width: width / 10 + '%',
      top: center(row, count) / 10 + '%', height: (i < size ? 77 : 69) / Math.max(4, rows) + '%' };
  }
  return { rows, hit, point, style };
}

export function measureReference(m: PracticeMaterial['measure'], i: number) {
  const { reference } = m.guides[i];
  return reference === 'unit' ? 1 : m.segments[reference];
}

// 尺放在线段下方，留出下一行标签的位置。拖到线段之间时吸到最近的一条。
export function segmentRows(count: number) {
  const step = 100 / (count + 1);
  const rows = Array.from({ length: count }, (_, i) => (i + .39) * step);
  const top = (row: number) => row < 0 ? 100 - .78 * step : rows[row] + .06 * step;
  const nearest = (y: number) => rows.findIndex((_, i) => Math.abs(y - top(i)) <= step / 2);
  return { rows, top, nearest, height: step * .61 };
}
