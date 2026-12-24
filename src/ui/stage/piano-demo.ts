/**
 * 课本跟做末尾的示范字。琴键题和独立答卷共用纸面坐标，其他题把同一组字形排在算式或答句里。
 * 只在本地画给孩子看，不读也不写孩子的笔迹。
 */
import type { PianoLine } from '../../schema/book-page-steps.ts';

import type { Keyboard } from '../../schema/book-figure-material.ts';
import { writeFormula as write } from '../../schema/book-formula-ink.ts';
export { demoInk } from '../../schema/book-formula-ink.ts';
type Point = [number, number];
type Ink = Point[][];

// 长笔画多留一点时间，换笔时稍停。截到线段中间时补出笔尖，长横和短弧一样连贯。
function trace({ ink, lengths, lift, total }: ReturnType<typeof write>, fraction: number): Ink {
  if (fraction <= 0) return [];
  if (fraction >= 1) return ink;
  let left = fraction * total;
  const drawn: Ink = [];
  for (const [i, stroke] of ink.entries()) {
    const part = [stroke[0]];
    for (const [j, length] of lengths[i].entries()) {
      const [x, y] = stroke[j], [u, v] = stroke[j + 1];
      if (left < length) {
        part.push([x + (u - x) * left / length, y + (v - y) * left / length]);
        return [...drawn, part];
      }
      part.push(stroke[j + 1]);
      left -= length;
    }
    drawn.push(part);
    left -= lift;
    if (left <= 0) break;
  }
  return drawn;
}

// 两到九组的两个积都是两位数，同一题的每一帧共用四份笔迹和笔长。
export function pianoDemo(octaves: number, keys: Keyboard) {
  function row(n: number, xs: number[], y: number, tilt: number) {
    const total = String(n * octaves);
    if (total.length === 1) xs.splice(4, 2, (xs[4] + xs[5]) / 2);
    return write(n + '×' + octaves + '=' + total + '（个）', xs, y, 3, tilt);
  }
  const upper = row(keys.white, [120, 218, 317, 414, 514, 593, 690, 746, 866], 41, .04);
  const lower = row(keys.black.length, [125, 221, 319, 418, 517, 596, 695, 750, 869], 211, .07);
  const whites = String(keys.white * octaves), blacks = String(keys.black.length * octaves);
  const white = write(whites, whites.length === 1 ? [384] : [245, 524], 69, 10.5, .05);
  const black = write(blacks, blacks.length === 1 ? [390] : [252, 527], 72, 10.5, .08);
  return (line: PianoLine, fraction: number): { work: Ink; answers: [Ink, Ink] } => {
    const work = line === 'white' ? trace(upper, fraction) : [...upper.ink, ...trace(lower, line === 'black' ? fraction : 1)];
    const answers: [Ink, Ink] = line === 'answer'
      ? [trace(white, fraction * 2), trace(black, fraction * 2 - 1)] : [[], []];
    return { work, answers };
  };
}
