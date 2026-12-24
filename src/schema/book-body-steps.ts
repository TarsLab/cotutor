/**
 * 身体尺跟学复用量长课的逐帧动作和图尺。头长只读书上的人物格线；
 * 古文中的步和日常数步分开说明。实测和举例在 book-body-records.ts。
 */
import { after, measure, label, line, piece, range, red, swipe, tap, teal, type Item, type Move } from './book-distance-board.ts';
import { ancientX, body, endpoints, headBottom, headX, headY, roadStops, unitNames } from './book-body-points.ts';
import { circleMoves, records } from './book-body-records.ts';
import { fitMatch, fitTargets } from './book-distance-material.ts';

function bodyUnits(i: number) {
  if (!i) return measure([body('手', 0, 80, .5), body('脚', 400, 80, .5)],
    [[tap(202, 92)], [tap(202, 227)]]);
  const name = unitNames[i - 1];
  const [a, b] = endpoints[name];
  return measure([body(name)],
    [[swipe(a, b)]]);
}

function fit(i: number) {
  const names = ['弯路', '树干', '福字'];
  if (!i) {
    const column = (n: number) => 134 + 266 * n;
    return measure([
      body('弯路', 10, 30, .31), piece('大树', 331, 14, 138, 126), body('福字', 542, 30, .31),
      ...names.map((name, j) => label(column(j), 183, name)),
      ...fitTargets.map((name, j) => label(column(j), 312, name, 40)),
      after(1, line([column(0), 201], [column(fitMatch.column(0)), 265], teal, 7)),
    ], [[tap(column(0), 54), undefined, false]]);
  }
  const index = i - 1;
  const items: Item[] = [], moves: Move[] = [];
  if (index === 0) {
    items.push(body('弯路'));
    for (let j = 1; j < roadStops.length; j++) moves.push([swipe(roadStops[j - 1], roadStops[j]), undefined, false]);
  } else if (index === 1) {
    items.push(body('树干'));
    moves.push(...circleMoves());
  } else {
    items.push(body('福字'));
    moves.push([swipe([82, 170], [258, 170])],
      [swipe([542, 170], [718, 170])]);
  }
  return measure(items, moves);
}

function heads(i: number) {
  if (!i) return measure([body('头长图')],
    [[tap(headX(2), headY(6) + 17)]]);
  const index = Math.max(0, i - 2), count = index + 4, x = headX(index), top = headY(count);
  const items: Item[] = [body('头长图', 0, 0, 1, index)];
  if (i === 1) return measure(items, [[tap(x, top)], [tap(x, headY(count - 1))]]);
  const down = i === 5;
  return measure(items, [[swipe([x + 48, down ? top : headBottom], [x + 48, down ? headBottom : top]), count]]);
}

function ancient(i: number) {
  if (!i) return measure([body('拃', 0, 83, .5), body('古步', 400, 83, .5)],
    [[tap(212, 156)], [tap(619, 154)]]);
  if (i === 1) return measure([body('拃'), line(...endpoints.拃), ...range(11).map(j => line([155 + j * 49, 240], [155 + j * 49, 268], red, 3))],
    [[swipe(...endpoints.拃)]]);
  const [p, q, r] = range(3).map(ancientX);
  const items: Item[] = [body('古步'), line([q, 259], [r, 259])];
  const moves: Move[] = [[swipe([r, 259], [q, 259])]];
  if (i === 3) {
    items.push(line([p, 304], [r, 304]), after(1, line([q, 293], [q, 316], red)));
    moves.push([swipe([r, 304], [p, 304]), 2]);
  }
  return measure(items, moves);
}

export const bodyLessons = { ...records, bodyUnits, fit, heads, ancient };
