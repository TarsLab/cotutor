/**
 * 量桌子、跨步和实测记录。图中身长和动作只说明量的方向与接法，
 * 不给孩子自己的教室、身高、鞋、绳子或文具编造数值。
 */
import { after, drag, measure, label, line, piece, range, red, ruler, swipe, tap, teal,
  type Article, type Item, type Move, type Point } from './book-distance-board.ts';

function footprints(i: number) {
  const feet = i < 2;
  const items: Item[] = feet ? [piece('木棍', 100, 25, 600, 111)] : [piece('课桌', 120, 38, 348, 268)];
  range(4).forEach(j => items.push(feet ? piece('脚印', 100 + 150 * j, 164, 150, 96) : piece('铅笔', 552, 306 - 67 * j, 67, 16, -90)));
  const moves: Move[] = [];
  if (!(i % 2)) moves.push([feet ? tap(176, 203) : tap(560, 275)]);
  moves.push([feet ? swipe([100, 281], [700, 281]) : swipe([604, 306], [604, 38]), 4]);
  return measure(items, moves);
}

function spans(i: number) {
  if (!i) return measure([piece('平伸双臂', 43, 53, 242, 198), piece('一拃', 327, 78, 160, 150), piece('脚印', 561, 107, 163, 111)],
    [[tap(162, 125)], [swipe([342, 149], [664, 149])]]);
  if (i === 1) return measure([piece('平伸双臂', 145, 17, 510, 304)],
    [[swipe([145, 133], [655, 133])]]);
  if (i === 2) return measure([piece('一拃', 235, 54, 330, 271)],
    [[swipe([235, 89], [565, 64])]]);
  if (i === 3) return footprints(0);
  const items: Item[] = [], moves: Move[] = [];
  const row = (y: number, n: number, title: string) => {
    const w = 570 / n;
    items.push(label(80, y - 20, title, 30), line([165, y], [735, y]));
    range(n).forEach(j => items.push(piece(i === 7 ? '纸条' : '一拃', 165 + j * w, y - 95, w, 92)));
    if (i === 4) {
      moves.push([swipe([165, y], [165 + w, y])], [swipe([165 + w, y], [165 + w * 2, y])]);
    } else moves.push([swipe([165, y], [735, y]), n]);
  };
  row(i < 6 ? 213 : 130, 5, '孩子');
  if (i >= 6) row(291, i === 7 ? 5 : 3, '老师');
  return measure(items, moves);
}

function pace(i: number) {
  if (!i) return measure([piece('平伸双臂', 62, 56, 290, 254), piece('平伸双臂', 352, 56, 290, 254), line([62, 133], [732, 133]), line([352, 108], [352, 175], red)],
    [[swipe([62, 133], [352, 133])], [swipe([352, 133], [642, 133])]]);
  return measure([label(98, 75, '起点'), label(703, 75, '终点'), ...range(5).map(j => piece('脚印', 94 + j * 122, 101 + j % 2 * 86, 118, 73))],
    [[swipe([94, 284], [700, 284])]]);
}

function board(i: number) {
  const items: Item[] = [piece('黑板', 82, 29, 636, 162)];
  const moves: Move[] = [];
  if (!i) moves.push([swipe([82, 191], [718, 191])]);
  if (i === 1 || i === 2) {
    const n = i === 1 ? 8 : 3, w = 636 / n;
    range(n).forEach(j => items.push(piece('纸条', 82 + j * w, 194, w, 47, 0, j % 2 ? '#a6d7de' : '#ffcf7e')));
    moves.push([swipe([82, 249], [718, 249])]);
  }
  if (i === 3) {
    const scale = ruler([294, 191], 53, 4, 'blank');
    scale.move = { from: [82, 191], angle: 0, step: 1 };
    items.push(scale, after(1, line([294, 148], [294, 191], red)));
    moves.push([swipe([82, 191], [294, 191])], [drag([82, 191], [294, 191]), undefined, false]);
  }
  if (i === 4) {
    items.push(label(240, 276, 'cm', 50), label(562, 276, 'm', 50));
    moves.push([tap(562, 255)]);
  }
  return measure(items, moves);
}

function height(i: number) {
  const items: Item[] = [piece('黑板', 68, 57, 392, 186), piece('小朋友', 553, 34, 122, 264), line([505, 298], [742, 298])];
  const across: Move = [swipe([68, 243], [460, 243])];
  const up: Move = [swipe([706, 298], [706, 34])];
  const moves: Move[] = !i ? [across, up] : i === 1 ? [across] : i === 2 ? [up] : [[swipe([706, 104], [706, 34])]];
  if (i >= 2) items.push(line([671, 104], [740, 104], red));
  return measure(items, moves);
}

function rope(i: number) {
  const scale = ruler([i ? 400 : 100, 151], 75, 4, 'blank');
  const moves: Move[] = [[swipe([100, 151], [400, 151])]];
  if (i) {
    scale.move = { from: [100, 151], angle: 0, step: 1 };
    moves.push([drag([100, 151], [400, 151]), undefined, false], [swipe([400, 151], [700, 151])]);
  }
  return measure([piece('绳子', 100, 80, 629, 76), scale, after(1, line([400, 66], [400, 139], red)), label(250, 288, '1 米'), ...(i ? [after(3, label(549, 288, '1 米'))] : [])],
    moves);
}

function survey(vertical: boolean) {
  const a: Point = vertical ? [400, 92] : [216, 171], b: Point = vertical ? [400, 252] : [567, 171];
  const arrow = vertical ? swipe([400, 123], [400, 196]) : swipe([a[0], 191], [b[0], 191]);
  return measure([label(...a, '估计'), label(...b, '测量')],
    [[arrow]]);
}

function estimate(i: number) {
  if (!i) return survey(false);
  const n = i <= 2 ? 0 : i <= 4 ? 1 : i <= 6 ? 2 : 3;
  const name: Article = (['橡皮', '铅笔', '课本', '绳子'] as const)[n], h = [100, 48, 172, 57][n];
  const rest = i === 8 || i === 10;
  const items: Item[] = [piece(name, 104, 205 - h, 592, h)];
  if (n === 3) items.push(line([521, 159], [521, 239], red));
  const x = rest ? 521 : 104, u = n === 3 && !rest ? 521 : 696;
  const guess = [1, 3, 5, 7, 8].includes(i);
  items.push(label(400, 301, guess ? '先估计' : '实物测量'));
  return measure(items, [[swipe([x, 218], [u, 218])]]);
}

function practice(i: number) {
  if (!i) return survey(true);
  const j = Math.floor((i - 1) / 2), guess = i % 2;
  const name: Article = (['鞋', '门', '平伸双臂'] as const)[j], w = [436, 192, 513][j];
  const x = 400 - w / 2, y = [217, 244, 123][j];
  return measure([piece(name, x, [67, 19, 26][j], w, [158, 225, 255][j]), label(400, 321, guess ? '估计' : '测量', 30)],
    [[swipe([x, y], [x + w, y])]]);
}

function edges(i: number) {
  const a: Point = [210, 71], b: Point = i === 2 ? [210, 272] : [568, 71];
  return measure([piece('课本', 210, 71, 358, 201), line(a, b, red, 8)], [[swipe(a, b)]]);
}

function chain(i: number) {
  const items: Item[] = [line([104, 204], [696, 204]), line([104, 182], [104, 233]), line([696, 182], [696, 233]), label(400, 284, '1 米')];
  const moves: Move[] = [[swipe([104, 204], [696, 204])]];
  if (i) {
    const name = i === 1 ? '铅笔' : '筷子';
    items.push(piece(name, 104, 106, 116, 38), piece(name, 220, 106, 116, 38), label(432, 129, '……'), line([630, 156], [730, 156], teal), line([696, 80], [696, 200], red, 4, true));
    moves.push([swipe([630, 156], [730, 156])]);
  }
  return measure(items, moves);
}

export const observe = { spans, pace, board, height, rope, footprints, estimate, practice, edges, chain };
