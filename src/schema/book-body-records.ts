/**
 * 身体测量与记录。格子只示意上下两行、列名和单位。电视和课桌的数都附带假设，
 * 孩子的两次实测仍留在书上。量一圈时让带尺回到原点，不在图上画穿过身体的弦。
 */
import { after, measure, label, line, piece, range, red, ruler, swipe, tap,
  type Item, type Move } from './book-distance-board.ts';
import { body, endpoints, loopFar, loopStart, spanX } from './book-body-points.ts';
import type { DistanceMaterial as M } from './book-distance-source.ts';

export function circleMoves(): Move[] {
  return [[tap(...loopFar), undefined, false],
    [tap(...loopStart), undefined, false]];
}

function clothing(i: number, { parts }: M['clothing'] | M['bodyRecord'], recording = false) {
  if (!i) {
    if (recording) return measure([piece('小朋友', 115, 43, 123, 242),
      piece('小朋友', 547, 43, 123, 242), piece('软尺', 304, 40, 183, 128), piece('课本', 337, 179, 132, 122)],
      [[tap(396, 103)], [tap(410, 231)]]);
    return measure([body('衣裤'), piece('鞋', 276, 227, 171, 82)],
      [[swipe([276, 309], [447, 309])]]);
  }
  const part = parts[i - 1];
  const moves: Move[] = part === '头围' || part === '腰围' ? circleMoves()
    : [[swipe(...endpoints[part])]];
  return measure([body(part)], moves);
}

function table(names: string[]) {
  const items: Item[] = [label(102, 118, '名称'), label(102, 243, '结果')];
  const w = 576 / names.length;
  names.forEach((name, i) => {
    const x = 188 + i * w;
    items.push(label(x + w / 2, 118, name, 32), label(x + w / 2, 243, '？'), line([x, 44], [x, 288], '#92bbca', 3));
  });
  items.push(line([30, 168], [764, 168], '#92bbca', 3));
  return measure(items, [[swipe([188 + w / 2, 137], [188 + w / 2, 201])]]);
}

function bodyRecord(i: number, m: M['bodyRecord']) {
  if (i < 5) return clothing(i, m, true);
  if (i === 5) return table([m.extra, '……']);
  if (i === 6) return table([...m.parts, m.extra]);
  return clothing(1, { ...m, parts: [m.choice] }, true);
}

export function spans(n: number, y: number): Item[] {
  const size = 600 / n / 490;
  return range(n).map(j => body('拃', spanX(j, n) - 155 * size, y - 240 * size, size));
}
const spanMove = (n: number, i: number, y: number) => swipe([spanX(i, n), y], [spanX(i + 1, n), y]);

function stride(i: number, m: M['stride']) {
  if (!i) return measure([body('上衣'), ...spans(m.spans, 188)],
    range(m.spans).map(j => [spanMove(m.spans, j, 188)]));
  if (i === 1) return measure([{ ...body('锥桶'), steps: m.steps }],
    [[swipe([100, 288], [400, 288]), m.steps],
      [swipe([400, 288], [700, 288]), m.steps]]);
  return measure([body('拃', 0, 80, .5), body('步', 400, 80, .5)],
    [[tap(201, 173)], [tap(591, 179)]]);
}

function partners(i: number, m: M['partners']) {
  if (!i) return measure([body('拃', 92, 2, .74), ruler([207, 180], 73, 5, 'blank')],
    [[swipe([207, 180], [570, 180])]]);
  if (i <= 2) {
    const items: Item[] = [body('拃')];
    if (i === 1) items.push(ruler([155, 240], 70, 8, 'blank'));
    else items.push(line(...endpoints.拃, '#e7a521', 16), label(155, 299, '0'));
    return measure(items,
      [[tap(...endpoints.拃[0])], [swipe(...endpoints.拃)]]);
  }
  if (i === 3) return measure([body('庹', 0, 67, .51), body('步', 414, 68, .46), piece(m.tool, 327, 201, 123, 102)],
    [[swipe([39, 144], [369, 144])], [swipe([671, 173], [495, 173])]]);
  if (i <= 5) return table(i === 4 ? m.columns : m.extra);
  if (i === 6) return measure([body('庹', 55, 94, .44), body('身高', 175, 0, 1)],
    [[swipe([89, 160], [373, 160])], [swipe([725, 308], [725, 25])]]);
  return measure([body('站姿'), line([334, 112], [319, 169], red, 6)],
    [[swipe([334, 112], [319, 169])], [swipe([400, 25], [400, 101])]]);
}

function objectRecord(i: number, m: M['objectRecord']) {
  const example = '假如一拃约 ' + m.span + ' 厘米';
  if (i === 0 || i === 2 || i === 3) {
    const items: Item[] = [piece('课桌', 100, 189, 600, 132), ...spans(m.desk, 189)];
    if (i === 3) items.push(label(400, 38, example, 29));
    const moves: Move[] = range(m.desk).map(j => [spanMove(m.desk, j, 189)]);
    return measure(items, moves);
  }
  if (i === 1) return measure([label(210, 94, '量什么'), label(593, 94, '用什么量'), line([400, 45], [400, 285]),
    after(1, label(210, 239, m.example)), after(2, label(593, 239, '拃'))],
    [[tap(210, 173)], [tap(593, 173)]]);
  if (i === 4) {
    const items: Item[] = [body('电视'), ...spans(m.screen, 180), after(1, label(400, 58, example, 32))];
    const moves: Move[] = [[tap(401, 223)]];
    const groups = m.screen / 2;
    range(groups).forEach(j => moves.push([spanMove(groups, j, 180)]));
    return measure(items, moves);
  }
  const items: Item[] = [];
  for (const [j, n] of m.counts.entries()) {
    const y = !j ? 115 : 264;
    items.push(piece('黑板', 100, y, 600, 35));
    range(n).forEach(j => items.push(body('庹', spanX(j, n) - 77 * (600 / n / 646), y - 151 * (600 / n / 646), 600 / n / 646)));
  }
  return measure(items, [[swipe([100, 115], [700, 115]), m.counts[0]],
    [swipe([100, 264], [700, 264]), m.counts[1]]]);
}

export const records = { clothing, bodyRecord, stride, partners, objectRecord };
