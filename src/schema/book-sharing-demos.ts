/**
 * 制稿校对平均分的跟学板书、逐组读数和主讲教具。按图上的已知量推算，
 * 选择题只比较勾选含义和连线两端，入口顺序不受备选项在纸上位置的影响。
 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import type { Demonstration } from './book-exercise-material.ts';
import { num, product, quotient } from './book-lesson-story.ts';
import { sharingLessonLayoutSteps } from './book-sharing-lesson.ts';
import { operatorFor } from './book-arithmetic.ts';
import { coveredNumber, flowerEquations, fruitExtras, isEqualShare, sharingBoard, type Pair } from './book-sharing-material.ts';
import type { SharingData } from './book-sharing-source.ts';
import { sharingLayouts } from './book-sharing-tasks.ts';

const read = (a: number, b: number) => num(a) + '除以' + num(b) + '等于' + num(a / b) + '。';
const subtract = (a: number, b: number) => a + '−' + b + '=' + (a - b);
const repeated = (a: number, b: number) => a + ('−' + b).repeat(a / b) + '=0';
const withUnit = (s: string, u: string) => s + '（' + u + '）';
const numbers = (...ns: number[]): Demonstration[] => ns.map(n => [[n]]);

export function sharingDemos({ task, material: m }: SharingData): Demonstration[] {
  switch (task) {
    case 'outing': return numbers(m.biscuits[1], m.oranges[1], m.candy[1] - m.candy[0]);
    case 'candy': {
      const n = m.piles.reduce((a, b) => a + b) / m.piles.length;
      return [[m.piles], [m.piles], [[n, n, n]], [[n]], [[n, n, n]]];
    }
    case 'biscuits': {
      const [[a, b], [c, d]] = m.rows;
      return [[[b]], [[2]], [[1, a / b - 1, a / b]], [[a / b]], [[c / d]]];
    }
    case 'fairCandy': case 'cucumbers': {
      const names = task === 'fairCandy' ? ['左上', '右上', '左下', '右下'] : ['左', '中', '右'];
      const parts = task === 'cucumbers' ? m.parts : undefined;
      return m.options.map((xs, i) => [names[i] + '图' + (isEqualShare(xs, parts) ? '画钩。' : '留空。')]);
    }
    case 'leaves': return numbers(m.each, m.total / m.each, m.total);
    case 'packs': return [m.sticks, m.cups].flatMap(row => numbers(...row.sizes.map(d => row.total / d)));
    case 'oranges': {
      const n = m.total / m.parts;
      return [[[n, n]], ...Array.from({ length: n }, (_, i) => [[i + 1, i + 1]]), [withUnit(product(n, m.parts), '个')]];
    }
    case 'corn': {
      const n = m.total / m.each, k = m.moreTotal / m.each;
      return [[[n]], [withUnit(n + '+' + (k - n) + '=' + k, '袋')]];
    }
    case 'wheels': return [[[m.parts, m.total / m.parts]], [[m.total / m.parts]]];
    case 'cubes': return numbers(m.each, m.total / m.each, m.total / m.parts);
    case 'peaches': return [[[m.total / m.each]], [[m.total / m.parts]], [[m.example[1], m.example[0] / m.example[1]]]];
    case 'lanterns': return [[[m.total / 2]], [withUnit(m.total / 2 + '+' + m.total / 2 + '=' + m.total, '个')], [[m.total / m.each]]];
    case 'counters': return m.sizes.map(n => [[n, m.total / n]]);
    case 'shoots': return [[withUnit(subtract(m.total, m.each), '个')], [[m.total / m.each]],
      [repeated(m.total, m.each)], [read(m.total, m.each)], [quotient(m.total, m.each)]];
    case 'dots': return [[[m.total]], ...m.sizes.map(n => [[m.total / n], quotient(m.total, n)])];
    case 'read': return m.rows.map(row => [read(...row)]);
    case 'plates': {
      const q = quotient(m.total, m.parts);
      return [[[1]], [repeated(m.total, m.parts)], [withUnit(q, '个')], [q], [q], [q]];
    }
    case 'fish': return [[[m.total / m.parts]], [quotient(m.total, m.parts)]];
    case 'terms': return m.rows.map(row => [quotient(...row)]);
    case 'stools': return [[[m.total]], [quotient(m.total, m.parts)]];
    case 'carrots': {
      const n = m.each * m.bundles;
      return [[withUnit(product(m.each, m.bundles), '根')], [withUnit(quotient(n, m.each), '捆')], [withUnit(quotient(n, m.bundles), '根')]];
    }
    case 'divideDots': return m.grids.map(g => [quotient(g.rows * g.cols, g[g.by])]);
    case 'draw': return numbers(m.total / m.each, m.total / m.parts);
    case 'sign': return [[null], [withUnit(quotient(m.total, m.parts), '块')]];
    case 'monkeys': {
      const q = withUnit(quotient(m.total, m.each), '只');
      return [[q], [q], [q], [quotient(m.total, m.other)]];
    }
    case 'balloons': return [[[m.total / m.parts]], [withUnit(quotient(m.total, m.parts), '个')]];
    case 'recall': {
      const q = quotient(...m.division), [a, b] = m.array;
      return [[withUnit(q, '组')], [withUnit(q, '个')], [product(a, b), product(b, a)],
        [withUnit(quotient(a * b, a), '列')], [withUnit(quotient(a * b, b), '个')]];
    }
    case 'map': {
      const [x, y] = m.sum, [a, b] = m.inverse, [u, v] = m.example;
      return [[subtract(x + y, x)], [product(...m.product)], [quotient(...m.division)], [quotient(a * b, a)], [subtract(u + v, v)]];
    }
    case 'fruit': case 'bones': {
      const board = sharingBoard(m);
      return sharingLayouts[task].fields.map(([row], i) => {
        if (row === undefined && task === 'fruit') {
          const extra = fruitExtras(m)[i - board.sources.length * 2];
          return [extra.expression.split('÷').map(Number)];
        }
        const a = board.sources[row], b = board.targets[board.column(row)];
        return task === 'fruit' ? [a, b] : [b, a];
      });
    }
    case 'translate': return m.rows.map((row, i) => [i === 1 ? quotient(...row) : withUnit(quotient(...row), i ? '个' : '份')]);
    case 'operators': return m.rows.map(row => [row[0] + operatorFor(row) + row[1] + '=' + row[2]]);
    case 'covered': return m.expressions.map(s => [s.replace('□', String(coveredNumber(s)))]);
    case 'rabbits': return [[[m.total / m.each]], [withUnit(quotient(m.total, m.each), '个')]];
    case 'flowers': return flowerEquations(m).map(s => [withUnit(s, '枝')]);
    case 'stories': {
      const [a, b] = m.example;
      return [[product(a, b)], [quotient(a * b, a), quotient(a * b, b)]];
    }
    case 'journal': return [[null], [[m.total, m.parts, m.total / m.parts]]];
  }
}

export function sharingCounts(p: SharingData, follow: BookFollow) {
  return follow.entries.every((entry, i) => {
    if (entry.kind !== 'lesson' || !entry.frames.some(f => f.counts)) return true;
    const { picture } = sharingLessonLayoutSteps(p, i);
    if (picture.kind !== 'sharingLesson' || (picture.display !== 'sets' && picture.display !== 'formula')) return false;
    const start = picture.display === 'sets' ? picture.first : 0;
    const counts = entry.frames.flatMap(f => f.counts ?? []);
    return counts.every((s, j) => s === picture.labels[start + j]);
  });
}

// 主讲中同一张图可以反复摆。检查每次发放采用的总数和分法，不限制讲几遍。
function deals({ task, material: m }: SharingData): { each?: number; parts?: number; total: number }[] {
  const each = ([total, each]: Pair) => ({ total, each });
  const parts = ([total, parts]: Pair) => ({ total, parts });
  switch (task) {
    case 'candy': return [{ total: m.piles.reduce((a, b) => a + b), parts: m.piles.length }];
    case 'biscuits': return m.rows.map(each);
    case 'packs': return [m.sticks, m.cups].flatMap(row => row.sizes.map(d => each([row.total, d])));
    case 'corn': return [m.total, m.moreTotal].map(total => each([total, m.each]));
    case 'carrots': return [{ total: m.bundles * m.each, parts: m.bundles, each: m.each }];
    case 'dots': return m.sizes.map(d => each([m.total, d]));
    case 'translate': return [each(m.rows[0]), each(m.rows[2])];
    case 'recall': return [each(m.division), parts(m.division)];
    case 'flowers': return [parts([m.total, m.parts])];
    default: return 'total' in m ? [m] : [];
  }
}

const compact = (s: string) => s.normalize('NFKC').replace(/\s/g, '').replaceAll('−', '-');
const labels = (xs: string[]) => xs.map(compact).sort().join('|');

// 同一题的主讲可以只写其中几式，或把两式并排写。单位和措辞可不同，数字与运算符须吻合。
function samePaper({ task, material: m }: SharingData, demos: Demonstration[], paper: string[]) {
  const equations = (s: string) => s.normalize('NFKC').match(/\d+(?:\s*[+×÷−-]\s*\d+)+\s*=\s*\d+/g)?.map(compact) ?? [];
  const valid = new Set(demos.flatMap(row => row.flatMap(s => typeof s === 'string' ? equations(s) : [])));
  if (task === 'draw' || task === 'journal') valid.add(compact(quotient(m.total, m.parts)));
  if (task === 'stories') valid.add(compact(product(m.example[1], m.example[0])));
  if (task === 'map') valid.add(m.example.join('+') + '=' + (m.example[0] + m.example[1]));
  return paper.every(s => {
    const lines = equations(s);
    return (lines.length > 0 || !compact(s).includes('=')) && lines.every(eq => valid.has(eq));
  });
}

export function sameSharingBoard(p: SharingData, steps: BookExplanation['methods'][number]['steps'], demos: Demonstration[]) {
  const { task, material: m } = p;
  const paper = steps.flatMap(s => s.paper ?? []);
  if (paper.length && !samePaper(p, demos, paper)) return false;
  const choices = deals(p);
  let grid = 0;
  return steps.every(({ tool, share, groups }) => {
    if (share && !choices.some(c => c.total === share.total)) return false;
    if (tool?.kind === 'share' && !choices.some(c => (!share || c.total === share.total) &&
        ('each' in tool ? c.each === tool.each : c.parts === tool.parts))) return false;
    if (task === 'flowers' && groups && (groups.each !== m.each || groups.to > m.vases)) return false;
    if (tool?.kind !== 'work' || tool.board.mode !== 'cards') return true;
    const layout = tool.board.layout;
    if (task === 'divideDots' && layout.kind === 'dots') {
      const g = m.grids[grid++];
      return g && layout.w === g.cols && layout.h === g.rows;
    }
    if (task === 'fruit' && layout.kind === 'connect') return labels(layout.right) === labels(m.expressions);
    if (task === 'bones' && layout.kind === 'connect')
      return labels(layout.left) === labels(sharingBoard(m).sources.map(s => s.split('（')[0]));
    return true;
  });
}
