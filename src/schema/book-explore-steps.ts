/**
 * 探究题的摆放位置和手势轨迹。图示和点击命中共用坐标。准备动作只看条件，
 * 孩子亲手摆过第一份才继续分，竖式则按商、乘积、余数逐行揭开。
 */
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';
import type { ExploreTool } from './book-explore-source.ts';
import { columnFacts, columnX } from './book-explore-column.ts';
import { cardX, digitX, rankFacts } from './book-explore-rank.ts';
import { abacusFacts, abacusX, beadY } from './book-explore-abacus.ts';
import { axisFacts, axisX } from './book-explore-axis.ts';
import { countWidth, placeFacts, placeX } from './book-explore-place.ts';
import { ratioFacts } from './book-explore-ratio.ts';
import { clockFacts, clockPoint, clockTrack } from './book-explore-clock.ts';
import { distribution, type DivisionTool } from './book-explore-math.ts';

export type ExplorePicture = { kind: 'explore'; tool: ExploreTool };

export function sourcePoint(t: DivisionTool, i: number): Point {
  const rows = Math.ceil(t.total / 22), cols = Math.ceil(t.total / rows);
  return [400 + (i % cols - (cols - 1) / 2) * Math.min(59, 688 / cols), 68 + (Math.floor(i / cols) - (rows - 1) / 2) * 104 / rows];
}
export function trayPoint(t: DivisionTool, i: number): Point {
  const { groups } = distribution(t);
  return [400 + (i - (groups - 1) / 2) * 712 / groups, 219];
}

export function cluePoint(n: number, i: number): Point {
  const cols = n > 4 ? 3 : n > 2 ? 2 : n;
  const row = Math.floor(i / cols), count = Math.min(cols, n - row * cols);
  return [400 + (i % cols - (count - 1) / 2) * 740 / cols, n <= 2 ? 155 : 90 + row * 135];
}

export function exploreSteps(tool: ExploreTool) {
  const plan = layout({ kind: 'explore', tool });
  const { add, show } = plan;
  switch (tool.kind) {
    case 'divide': {
      const { groups, used } = distribution(tool);
      if (tool.mode === 'column') {
        add('ready', tap(282, 124));
        add('count', drag([597, 60], [411, 46]));
        add('multiply', swipe([332, 190], [438, 190]));
        add('result', tap(410, 267));
      } else if (tool.mode === 'limit') {
        add('ready', tap(555, 78));
        add('count', swipe([98, 210], [698, 210]));
      } else {
        add('ready', tap(...(tool.mode === 'deal' ? trayPoint(tool, 0) : sourcePoint(tool, 0))));
        add('move', drag(sourcePoint(tool, 0), trayPoint(tool, 0)));
        const end = trayPoint(tool, groups - 1);
        if (used > tool.by) add('group', swipe([74, 220], [Math.max(284, end[0]), 220]));
        add('count', tap(...(used < tool.total ? sourcePoint(tool, used) : end)));
      }
      break;
    }
    case 'ratio': {
      const { part, unit, left, span } = ratioFacts(tool);
      const x = left + unit / 2;
      add('ready', tap(part ? left + span / 2 : x, part ? 211 : 84));
      if (part) {
        add('group', swipe([left, 211], [left + span, 211]));
        add('move', drag([x, 211], [x, 84]));
      } else {
        add('move', drag([x, 84], [x, 211]));
        add('count', swipe([left, 211], [left + span, 211]));
      }
      break;
    }
    case 'column': {
      const { changes, result } = columnFacts(tool);
      if (tool.unit) {
        add('ready', tap(76, 92));
        const down = tool.op === 'subtract';
        const pos = down ? result / tool.unit : tool.left / tool.unit;
        const upper: Point = [76 + (pos % 10) * 72, 92 + Math.floor(pos / 10) * 60];
        const lower: Point = [76, 214];
        add('move', down ? drag(upper, lower) : drag(lower, upper));
        add('group', swipe([70, 306], [720, 306]));
      } else {
        add('ready', drag([667, 165], [columnX(0), 165]));
        for (const step of changes) {
          const x = columnX(step.place), prev = columnX(step.place + 1);
          if (step.kind === 'borrow') add('move', drag([prev, 81], [x, 81]));
          else if (step.kind === 'carry') add('move', drag([x, 247], [prev + 21, 157]));
          else add('result', tap(x, 252));
        }
      }
      break;
    }
    case 'rank': {
      const { width, place, order } = rankFacts(tool);
      if (tool.mode === 'compare') {
        add('ready', tap(digitX(0), 103));
        add('count', swipe([digitX(width - 1) - 39, 166], [digitX(0) + 39, 166]));
        add('group', tap(digitX(Math.max(0, place)), 224));
      } else {
        const n = tool.numbers.length;
        order.forEach((from, i) => add('move', drag([cardX(n, from), 83], [cardX(n, i), 246])));
      }
      break;
    }
    case 'abacus': {
      const { moves } = abacusFacts(tool);
      add('ready', tap(abacusX(tool.offset), 29));
      for (const { place, count, half } of moves) {
        const x = abacusX(tool.offset + place);
        if (half) add('move', drag([x, beadY(half, count, false)], [x, beadY(half, count, true)]));
        else add('count', tap(x, 143));
      }
      break;
    }
    case 'axis': {
      const { tick, start, count } = axisFacts(tool);
      add('ready', tap(axisX(start), 202));
      add('count', swipe([axisX(start), 169], [axisX(10 - start), 169]));
      if (tool.mode !== 'unit') {
        const a = axisX(start), b = axisX(tick);
        add('move', count < 1.5 ? tap(b, 169) : drag([a, 169], [b, 169]));
      }
      break;
    }
    case 'place': {
      const { size, column, trades, counts, origin } = placeFacts(tool);
      const x = (i: number) => placeX(size, i);
      if (tool.mode === 'exchange') {
        add('ready', tap(x(column), 34));
        for (let i = 0; i < trades.length - 1; i++) add('move', drag([x(column + i), 130], [x(column + i + 1), 130]));
      } else if (tool.mode === 'count') {
        add('ready', tap(x(column), 268));
        const width = countWidth(counts.length);
        for (let i = 0; i < counts.length; i += width) {
          const n = Math.min(width, counts.length - i);
          add('count', swipe([132, 314], [668, 314]), n);
        }
      } else {
        for (let i = size - 1; i >= 0; i--) {
          const n = origin[i];
          add('count', tool.mode === 'build' && n ? drag([x(i), 39], [x(i), 221])
            : tap(x(i), n ? 231 - n * 10 : 142));
        }
      }
      break;
    }
    case 'clock': {
      const { start } = clockFacts(tool);
      if (tool.mode === 'read' || tool.mode === 'parts') {
        add('ready', tap(...clockPoint(start / 43200, 66)));
        add('count', tap(...clockPoint(start / 3600, 100)));
        if (tool.mode === 'parts') add('group', tap(...clockPoint(start / 60, 126)));
        else add('group', swipe([440, 242], [721, 242]));
      } else if (tool.mode === 'ticks') {
        add('ready', tap(...clockPoint(1 / 24, 137)));
        add('count', swipe([442, 156], [728, 156]));
        add('group', tap(581, 271));
      } else {
        add('ready', tap(...clockPoint(start / 43200, 62)));
        const [a, b, c] = clockTrack(tool).xs;
        add('move', drag([a, 239], [b, 239]));
        add('count', drag([b, 239], [c, 239]));
      }
      break;
    }
    case 'cycle': {
      const n = tool.pattern.length, dx = Math.min(82, 688 / (2 * n));
      add('ready', swipe([400 - (n - .5) * dx, 64], [400 - .5 * dx, 64]));
      add('count', tap(400, 157));
      add('group', swipe([400 - (n - 1) * 34, 256], [400 + (n - 1) * 34, 256]));
      break;
    }
    case 'clues': {
      const size = tool.cards.length;
      add('ready', tap(...cluePoint(size, 0)));
      add('move', drag(cluePoint(size, size - 1), cluePoint(size, 0)));
      break;
    }
  }
  show();
  return plan;
}
