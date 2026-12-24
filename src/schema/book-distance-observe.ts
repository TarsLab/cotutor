/**
 * 量桌子、跨步和实测记录。图中身长和动作只说明量的方向与接法，
 * 不给孩子自己的教室、身高、鞋、绳子或文具编造数值。
 */
import { after, drag, measure, label, line, piece, range, red, ruler, swipe, tap, teal,
  type Item, type Move, type Point } from './book-distance-board.ts';
import { unitSymbol } from './book-distance-material.ts';
import type { DistanceMaterial as M } from './book-distance-source.ts';

function footprints(i: number, { feet: length, pencils }: Pick<M['footprints'], 'feet' | 'pencils'>) {
  const feet = i < 2;
  const items: Item[] = feet ? [piece('木棍', 100, 25, 600, 111)] : [piece('课桌', 120, 38, 348, 268)];
  const n = feet ? length : pencils, gap = (feet ? 600 : 268) / n;
  range(n).forEach(j => items.push(feet ? piece('脚印', 100 + gap * j, 164, gap, 96) : piece('铅笔', 552, 306 - gap * j, gap, 16, -90)));
  const moves: Move[] = [];
  if (!(i % 2)) moves.push([feet ? tap(100 + gap / 2, 203) : tap(560, 306 - gap / 2)]);
  moves.push([feet ? swipe([100, 281], [700, 281]) : swipe([604, 306], [604, 38]), n]);
  return measure(items, moves);
}

function spans(i: number, m: M['spans'] | M['reflection']) {
  if (!i) return measure([piece('平伸双臂', 43, 53, 242, 198), piece('一拃', 327, 78, 160, 150), piece('脚印', 561, 107, 163, 111)],
    [[tap(162, 125)], [swipe([342, 149], [664, 149])]]);
  if (i === 1) return measure([piece('平伸双臂', 145, 17, 510, 304)],
    [[swipe([145, 133], [655, 133])]]);
  if (i === 2) return measure([piece('一拃', 235, 54, 330, 271)],
    [[swipe([235, 89], [565, 64])]]);
  if (i === 3 && 'feet' in m) return footprints(0, { feet: m.feet, pencils: m.feet });
  const items: Item[] = [], moves: Move[] = [];
  const row = (y: number, n: number, title: string) => {
    const w = 570 / n;
    items.push(label(80, y - 20, title, 30), line([165, y], [735, y]));
    range(n).forEach(j => items.push(piece(i === 7 ? '纸条' : '一拃', 165 + j * w, y - 95, w, 92)));
    if (i === 4) {
      moves.push([swipe([165, y], [165 + w, y])], [swipe([165 + w, y], [165 + w * 2, y])]);
    } else moves.push([swipe([165, y], [735, y]), n]);
  };
  const counts = i === 7 || !('counts' in m) ? [m.paper, m.paper] : m.counts;
  row(i < 6 ? 213 : 130, counts[0], m.people[0]);
  if (i >= 6) row(291, counts[1], m.people[1]);
  return measure(items, moves);
}

function pace(i: number, { steps, labels }: M['pace']) {
  if (!i) return measure([piece('平伸双臂', 62, 56, 290, 254), piece('平伸双臂', 352, 56, 290, 254), line([62, 133], [732, 133]), line([352, 108], [352, 175], red)],
    [[swipe([62, 133], [352, 133])], [swipe([352, 133], [642, 133])]]);
  const gap = 610 / steps;
  return measure([label(98, 75, labels[0]), label(703, 75, labels[1]),
    ...range(steps).map(j => piece('脚印', 94 + j * gap, 101 + j % 2 * 86, gap - 4, 73))],
    [[swipe([94, 284], [700, 284])]]);
}

function board(i: number, { counts, questions }: M['board']) {
  const items: Item[] = [piece('黑板', 82, 29, 636, 162)];
  const moves: Move[] = [];
  if (!i) moves.push([swipe([82, 191], [718, 191])]);
  if (i === 1 || i === 2) {
    const n = counts[i - 1], w = 636 / n;
    range(n).forEach(j => items.push(piece('纸条', 82 + j * w, 194, w, 47, 0, j % 2 ? '#a6d7de' : '#ffcf7e')));
    moves.push([swipe([82, 249], [718, 249])]);
  }
  if (i === 3) {
    const gap = 636 / counts[1], x = 82 + gap;
    const scale = ruler([x, 191], gap / 4, 4, 'blank');
    scale.move = { from: [82, 191], angle: 0, step: 1 };
    items.push(scale, after(1, line([x, 148], [x, 191], red)));
    moves.push([swipe([82, 191], [x, 191])], [drag([82, 191], [x, 191]), undefined, false]);
  }
  if (i === 4) {
    const { options } = questions[2];
    const x = (j: number) => 401 + (j - (options.length - 1) / 2) * 644 / options.length;
    options.forEach((s, j) => items.push(label(x(j), 276, s, 50)));
    const plan = measure(items, [[tap(x(0), 255), undefined, false]]);
    plan.frames[0].actionFor = demo => tap(x(options.indexOf(unitSymbol(demo.join('')) ?? '')), 255);
    return plan;
  }
  return measure(items, moves);
}

function height(i: number, { horizontal, vertical, mark }: M['height']) {
  const items: Item[] = [piece(horizontal, 68, 57, 392, 186), piece(vertical, 553, 34, 122, 264), line([505, 298], [742, 298])];
  const across: Move = [swipe([68, 243], [460, 243])];
  const up: Move = [swipe([706, 298], [706, 34])];
  const moves: Move[] = !i ? [across, up] : i === 1 ? [across] : i === 2 ? [up] : [[swipe([706, mark], [706, 34])]];
  if (i >= 2) items.push(line([671, mark], [740, mark], red));
  return measure(items, moves);
}

function rope(i: number, { metres }: M['rope']) {
  const scale = ruler([i ? 400 : 100, 151], 75, 4, 'blank');
  const moves: Move[] = [[swipe([100, 151], [400, 151])]];
  if (i) {
    scale.move = { from: [100, 151], angle: 0, step: 1 };
    moves.push([drag([100, 151], [400, 151]), undefined, false], [swipe([400, 151], [700, 151])]);
  }
  return measure([piece('绳子', 100, 80, 629, 76), scale, after(1, line([400, 66], [400, 139], red)), label(250, 288, metres + ' 米'), ...(i ? [after(3, label(549, 288, metres + ' 米'))] : [])],
    moves);
}

function survey(vertical: boolean) {
  const a: Point = vertical ? [400, 92] : [216, 171], b: Point = vertical ? [400, 252] : [567, 171];
  const arrow = vertical ? swipe([400, 123], [400, 196]) : swipe([a[0], 191], [b[0], 191]);
  return measure([label(...a, '估计'), label(...b, '测量')],
    [[arrow]]);
}

function estimate(i: number, m: M['estimate']) {
  if (!i) return survey(false);
  const n = i <= 2 ? 0 : i <= 4 ? 1 : i <= 6 ? 2 : 3;
  const name = m.items[n], h = [100, 48, 172, 57][n];
  const rest = i === 8 || i === 10;
  const items: Item[] = [piece(name, 104, 205 - h, 592, h)];
  if (n === 3) items.push(line([m.mark, 159], [m.mark, 239], red));
  const x = rest ? m.mark : 104, u = n === 3 && !rest ? m.mark : 696;
  const guess = [1, 3, 5, 7, 8].includes(i);
  items.push(label(400, 301, guess ? '先估计' : '实物测量'));
  return measure(items, [[swipe([x, 218], [u, 218])]]);
}

function practice(i: number, m: M['practice']) {
  if (!i) return survey(true);
  const j = Math.floor((i - 1) / 2), guess = i % 2;
  const name = m.items[j], w = [436, 192, 513][j];
  const x = 400 - w / 2, y = [217, 244, 123][j];
  return measure([piece(name, x, [67, 19, 26][j], w, [158, 225, 255][j]), label(400, 321, guess ? '估计' : '测量', 30)],
    [[swipe([x, y], [x + w, y])]]);
}

function edges(i: number, { item, width, height }: M['edges']) {
  const x = 400 - width / 2, y = 170 - height / 2;
  const a: Point = [x, y], b: Point = i === 2 ? [x, y + height] : [x + width, y];
  return measure([piece(item, x, y, width, height), line(a, b, red, 8)], [[swipe(a, b)]]);
}

function chain(i: number, m: M['chain']) {
  const items: Item[] = [line([104, 204], [696, 204]), line([104, 182], [104, 233]), line([696, 182], [696, 233]), label(400, 284, m.metres + ' 米')];
  const moves: Move[] = [[swipe([104, 204], [696, 204])]];
  if (i) {
    const name = m.items[i - 1];
    items.push(piece(name, 104, 106, 116, 38), piece(name, 220, 106, 116, 38), label(432, 129, '……'), line([630, 156], [730, 156], teal), line([696, 80], [696, 200], red, 4, true));
    moves.push([swipe([630, 156], [730, 156])]);
  }
  return measure(items, moves);
}

export const observe = { spans, pace, board, height, rope, footprints, estimate, practice, edges, chain };
