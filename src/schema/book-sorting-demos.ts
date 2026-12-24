/**
 * 制稿时把分类教具与主讲、跟学互校。原图框的读取顺序可以与动画不同，
 * 逐格操作和逐行读图则必须连顺序也相同。只核对结构和数学内容，不生成讲词。
 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import type { Demonstration } from './book-exercise-material.ts';
import { layoutProblem } from './book-lesson-layout.ts';
import { num } from './book-lesson-story.ts';
import {
  borrow, buttonName, byAge, byBall, byDimension, byGender, byVehicle, byWings, counts, digits, enoughButtons, extremes,
  garment, vegetableKind,
} from './book-sorting-material.ts';
import type { SortingData } from './book-sorting-source.ts';
import { sortingLayoutSteps } from './book-sorting-steps.ts';

const total = (ns: number[]) => [...ns, ns.reduce((a, b) => a + b, 0)];
const gap = (a: number, b: number) => [Math.max(a, b), Math.min(a, b), Math.abs(a - b)];
const columns = (ns: number[]): Demonstration[] => ns.map(n => [[n]]);

export function sortingDemos({ task, material: m }: SortingData): Demonstration[] {
  switch (task) {
    case 'balloons': {
      const ns = counts(m.shapes, m.items.map(b => b.shape));
      return [[m.shapes.join('')], [ns], [total(ns)], [null], [counts(m.colors, m.items.map(b => b.color))]];
    }
    case 'life': return [[null], [null], [[m.items.filter(s => s === m.pencils[0]).length]]];
    case 'leaves': return [[null], ...columns(counts(m.names, m.items.map(v => v.name)))];
    case 'vegetables': {
      const ns = counts(m.names, m.items.map(vegetableKind));
      return [[null], ...columns(ns), [total(ns)], [null]];
    }
    case 'people': {
      const sum = total(counts(m.ages, byAge(m)));
      return [[null], [sum], [counts(m.genders, byGender(m))], [counts(['抱球', '没抱球'], byBall(m))], [sum]];
    }
    case 'clothes': return [[null], [null], [counts(['上衣', '裤子'], m.items.map(c => garment(c.name)))]];
    case 'animals': {
      const ns = counts(['有翅膀', '没翅膀'], byWings(m));
      return [[null], [ns], [gap(ns[0], ns[1])]];
    }
    case 'buttons': return [[null], [null], [m.boxes.filter(b => b.endsWith('方')).map(b => b + '扣').join('')],
      [['方', '圆'].map(shape => m.boxes.filter(b => b.endsWith(shape)).length)]];
    case 'pairs': {
      const n = m.items.length, enough = enoughButtons(m).filter(Boolean).length;
      return [[[n]], [[n]], [[m.items[m.picks[2][0]].count]], [[n, n - enough, enough]]];
    }
    case 'cards': {
      const ns = counts(m.shapes, m.items.map(c => c.shape));
      // 同数的几类可以合写“各几张”，在核对标签时一并检查。
      return [[null], [ns, total(ns)], [null]];
    }
    case 'vehicles': {
      const chosen = byVehicle(m);
      const rows = [chosen.slice(0, 4), chosen.slice(4)].map(row => row.filter(Boolean).length);
      return [[[rows[0]]], [total(rows)]];
    }
    case 'votes': return [[[1]], ...columns(m.items.map(([, n]) => n)), [null], [null]];
    case 'signs': {
      const ns = counts(m.shapes, m.items.map(s => s.shape));
      return [[null], ...columns(ns), [total(ns)], [counts(m.colors, m.items.map(s => s.color))],
        [[Math.abs(ns[m.compare[0]] - ns[m.compare[1]])]]];
    }
    case 'differences': {
      const rows = m.items.filter(([, b]) => b < 10);
      const n = rows.filter(borrow).length;
      return [[null], [null], [counts(['一位数', '两位数'], m.items.map(digits))], [total([rows.length - n, n])]];
    }
    case 'shapes': {
      const ns = counts(['平面', '立体'], byDimension(m));
      const solid = counts(m.solid, m.items.map(s => s.name));
      return [[null], [ns, total(ns)], [total(solid)], [total(counts(m.flat, m.items.map(s => s.name)))],
        [gap(solid[m.compare[0]], solid[m.compare[1]])]];
    }
    case 'bag': case 'classmates': case 'journal': return [[null], [null]];
  }
}

const numbers = (text: string) => text.normalize('NFKC').match(/\d+/g)?.map(Number) ?? [];
function inOrder(text: string, labels: string[]) {
  let from = 0;
  return labels.every(label => {
    const i = text.indexOf(label, from);
    from = i + label.length;
    return i >= 0;
  });
}

export function sortingFrames(p: SortingData, follow: BookFollow) {
  return follow.entries.every((entry, i) => {
    const plan = sortingLayoutSteps(p, i);
    if (entry.kind !== 'lesson' || layoutProblem(plan, entry)) return false;
    const demo = entry.frames.at(-1)?.demo?.join('') ?? '';
    const { task, material: m } = p;
    if (task === 'cards' && i === 2) {
      const ns = counts(m.fruits, m.items.filter(c => c.shape === m.shapes[0]).map(c => c.fruit));
      const values = numbers(demo).join();
      const combined = ns.filter((n, j) => n !== ns[j - 1]);
      if (!inOrder(demo, m.fruits) || values !== ns.join() && (!demo.includes('各') || values !== combined.join())) return false;
    }
    if (task === 'balloons' && i === 4 && !inOrder(demo, m.colors)) return false;
    if (task === 'people' && i === 2 && !inOrder(demo, m.genders)) return false;
    if (task === 'cards' && i === 1 && !inOrder(demo, m.shapes)) return false;
    if (task === 'signs' && i >= 1 && i <= 3 && !demo.includes(m.shapes[i - 1])) return false;
    if (task === 'signs' && i === 5 && !inOrder(demo, m.colors)) return false;
    if (task === 'votes' && i >= 6) {
      const most = extremes(m.items.map(([, n]) => n))[1];
      if (!(i === 6 ? [most] : m.compare).every(j => demo.includes(m.items[j][0]))) return false;
    }
    if (task === 'leaves' && i && !demo.includes(m.names[i - 1])) return false;
    if (task === 'vegetables' && i >= 1 && i <= 5 && !demo.includes(m.names[i - 1])) return false;
    if (task === 'life' && i === 2 && !demo.includes(m.pencils[0])) return false;
    const view = plan.picture;
    if (view.kind === 'sorting' && view.view === 'chart' && view.compare && (task === 'balloons' || task === 'vegetables') &&
        !view.columns.every(j => demo.includes(view.set.names[j]))) return false;
    return entry.frames.every(f => !f.counts || f.counts.every((s, j) =>
      s === (task === 'vehicles' ? m.items[i * 4 + j].name : num(j + 1))));
  });
}

function tokens({ task, material: m }: SortingData): string[] | undefined {
  switch (task) {
    case 'balloons': return m.items.map(b => b.color + (b.shape === '椭圆形' ? '气球' : b.shape[0])).sort();
    case 'buttons': return m.items.map(buttonName);
    case 'pairs': return m.items.flatMap(b => Array<string>(b.count).fill(buttonName(b)));
    case 'differences': return m.items.map(d => d.join('−'));
    case 'vehicles': return m.items.map(v => v.name);
    case 'votes': return Array.from({ length: m.capacity }, (_, r) =>
      m.items.map(([, n]) => n >= m.capacity - r ? '涂色圈' : '空圈')).flat();
    case 'cards': return m.items.map(c => c.fruit + c.shape.replace('正', '').replace('形', '卡'));
    case 'vegetables': case 'shapes': return m.items.map(v => v.name).sort();
  }
}

// 主讲板书有的只写各类数量，有的还写合计。两处的数都要回到同一组物品核对。
function samePaper({ task, material: m }: SortingData, paper: string[], demos: Demonstration[]) {
  if (!paper.length) return true;
  const rows = paper.map(numbers);
  const matches = (i: number, counts: unknown) => Array.isArray(counts) && rows[i]?.join() === counts.join();
  switch (task) {
    case 'balloons': {
      const dots = paper[1]?.match(/○+/gu)?.map(s => s.length);
      return matches(0, demos[2][0]) && (dots ? dots.join() === demos[4][0]?.toString() : matches(1, demos[4][0]));
    }
    case 'people': return matches(0, demos[1][0]);
    case 'animals': return matches(0, demos[2][0]);
    case 'pairs': return matches(0, demos[3][0]);
    case 'vegetables': return m.names.every((name, i) => paper[i]?.includes(name) && matches(i, demos[i + 1][0])) &&
      matches(m.names.length, counts(m.names, m.items.map(vegetableKind)));
    case 'shapes': return matches(0, counts(m.solid, m.items.map(s => s.name))) &&
      matches(1, counts(m.flat, m.items.map(s => s.name))) && matches(2, demos[4][0]);
    default: return true;
  }
}

export function sameSortingBoard(p: SortingData, steps: BookExplanation['methods'][number]['steps'], demos: Demonstration[]) {
  if (!samePaper(p, steps.flatMap(s => s.paper ?? []), demos)) return false;
  const expected = tokens(p);
  const { task, material: m } = p;
  return steps.every(({ tool }) => {
    if (tool?.kind !== 'work' || tool.board.mode !== 'sort') return true;
    const { tokens, rules } = tool.board;
    if (task === 'votes' && rules[0]?.bins.join() !== m.items.map(([name]) => name).join()) return false;
    if (!expected) return 'items' in m && tokens.length === m.items.length;
    const names = tokens.map(t => t.name);
    if (task === 'balloons' || task === 'vegetables' || task === 'shapes') names.sort();
    return names.join() === expected.join();
  });
}
