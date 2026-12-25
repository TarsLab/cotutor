/**
 * 制包时按单元练习的材料验算跟学示范。独立答卷和提问只取得原题，
 * 提问示例中的购买数量不当作孩子自拟问题的条件。
 */
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, withMaterial, type Demonstration } from './book-exercise-material.ts';
import { legacyRouteGrid, routeMove, routeStart } from './book-route-moves.ts';
import { product, quotient } from './book-lesson-story.ts';
import { cardRanking, rectangles, discCount, reversedDividend } from './book-review.ts';

type Source = Extract<GuideActivity, { layout: 'review' }>;
type Script = Partial<Pick<BookExplanation, 'follow' | 'methods'>>;

// 主讲的蓝点、移卡和答卷在不同入口打开。核对最终隔开的行列，允许换顺序连线。
function checkBoard(op: NonNullable<Source['operation']>, script: Script) {
  const steps = script.methods?.[0].steps ?? [];
  const clean = (text: string) => text.normalize('NFKC').replace(/\s/g, '').replaceAll('−', '-');
  const ranked = op.kind === 'order' && op.direction && cardRanking(op.cards, op.direction);
  const starts = steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  return starts.every((from, i) => {
    const tool = steps[from].tool, part = steps.slice(from, starts[i + 1]);
    const moves = part.flatMap(s => s.workMoves ?? []);
    if (op.kind === 'order') {
      if (!ranked) return false;
      if (tool?.kind === 'work') {
        const { board } = tool;
        if (board.mode !== 'cards' || board.layout.kind !== 'order' || board.layout.cards.join() !== op.cards.join()) return false;
      }
      const index = i < op.cards.length ? i : ranked.order[i - op.cards.length];
      const equation = op.cards[index] + '=' + ranked.values[index];
      return moves.every(([action, k, value]) => action !== 1 || ranked.values[k] === value) &&
        part.every(s => !s.paper || !/[＝=]/.test(s.paper) || clean(s.paper) === clean(equation));
    }
    if (tool?.kind !== 'work') return true;
    const { board } = tool;
    if (board.mode !== 'route' || board.map.kind !== 'split' || board.map.parts !== op.parts[i]) return false;
    const { cols, rows } = board.map.grid ?? legacyRouteGrid;
    if (cols !== op.cols || rows !== op.rows) return false;
    let state = routeStart(board);
    for (const move of moves) {
      const next = routeMove(board, state, move);
      if (!next) return false;
      state = next;
    }
    const cuts = state.slice(3);
    return rectangles(op, op.parts[i]).some(({ across, down }) => cuts.length === across + down - 2 &&
      cuts.every(k => k < cols - 1 ? !((k + 1) * across % cols) : !((k + 2 - cols) * down % rows)));
  });
}

export function publicReview(a: Source, script: Script) {
  const op = a.operation;
  if (op && !checkBoard(op, script)) return;
  if (a.task === 'partition') {
    if (a.material || op?.kind !== 'partition' || !op.boxes || op.boxes.length !== op.parts.length) return;
    const rows = op.parts.map(n => {
      const shape = rectangles(op, n)[0];
      if (!shape) return [];
      const square = op.cols / shape.across === op.rows / shape.down;
      return [{ numbers: [n], terms: [square ? '正方形' : '长方形'] }];
    });
    if (rows.every(r => r.length) && checkDemos(script, rows)) return { ...a, task: a.task, operation: { ...op, boxes: op.boxes } };
    return;
  }
  if (a.task === 'order') {
    if (a.material || op?.kind !== 'order' || !op.direction) return;
    const ranked = cardRanking(op.cards, op.direction);
    if (!ranked) return;
    const lines = op.cards.map((card, i) => [card + '=' + ranked.values[i]]);
    if (checkDemos(script, [...lines, ...ranked.order.map(i => lines[i])]))
      return { ...a, task: a.task, operation: { ...op, direction: op.direction } };
    return;
  }
  const plan = withMaterial(a, a.task);
  if (!plan) return;
  const { task, material: m } = plan;
  const measure = (unit: string) => '（' + unit + '）';
  const answer = (n: number, ...terms: string[]) => ({ numbers: [n], terms });
  let rows: (Demonstration | null)[];
  switch (task) {
    case 'facts': {
      const { cols, rows: n } = m;
      rows = [[product(cols, n)], [product(n, cols)], [quotient(n * cols, cols)], [quotient(n * cols, n)]];
      break;
    }
    case 'discs': {
      const { each, total } = discCount(m);
      const layer = m.layers.join('+') + '=' + each;
      const { item, units: [unit] } = m.words;
      rows = [[layer], [layer], [product(each, m.sets)],
        [each + '×' + m.sets + '+' + m.extra + '=' + total + measure(unit), answer(total, unit + item)]];
      break;
    }
    case 'books': {
      const n = m.total / m.teams;
      const { units: [unit], group, member } = m.words;
      rows = [[quotient(m.total, m.teams) + measure(unit), answer(n, group, unit)],
        [quotient(n, m.people) + measure(unit), answer(n / m.people, member, unit)]];
      break;
    }
    case 'frame': {
      // 正方体每层四个顶点，两层共八个。顶点与搭出的实物可用不同的量词。
      const { jointUnit, units: [unit], item } = m.words;
      rows = [['2+2=4' + measure(jointUnit)], ['4+4=8' + measure(jointUnit)],
        [quotient(m.connectors, 8) + measure(unit), answer(m.connectors / 8, unit + item)]];
      break;
    }
    case 'cube': {
      const per = m.side ** 2, { tileUnit, tile, money: [unit] } = m.words;
      rows = [[{ numbers: [m.faces, per], terms: ['面', tileUnit] }],
        [product(per, m.faces) + measure(tileUnit), answer(per * m.faces, tileUnit + tile)],
        [product(m.price, m.buy) + measure(unit), answer(m.price * m.buy, unit)]];
      break;
    }
    case 'reverse': {
      const { original, quotient: answer } = reversedDividend(m), line = product(m.divisor, m.misread);
      rows = [[line], [line, [original]], [quotient(original, m.divisor), [answer]]];
      break;
    }
    case 'balls': {
      const total = m.football * m.footballs;
      const { source, common, target } = m.words;
      const label = (w: typeof source) => w.units[0] + w.item;
      rows = [[{ numbers: [1, m.football], terms: [label(source), label(common)] }],
        [product(m.football, m.footballs) + measure(common.units[0]), answer(total, label(common))],
        [{ numbers: [1, m.basket], terms: [label(target), label(common)] }],
        [quotient(total, m.basket) + measure(target.units[0]), answer(total / m.basket, label(target))]];
      break;
    }
    case 'reflection':
      rows = [null, [product(m.football, m.footballs), quotient(m.football * m.footballs, m.football)], null];
      break;
  }
  return checkDemos(script, rows) ? plan : undefined;
}
