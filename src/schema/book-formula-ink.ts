/**
 * 数字和算符的共用矢量字形。算式卡把原题印成这些笔画落回书上，家庭服务按同一字形辨认卡片。
 * 字形不包含题目或答数。跟学示范另按每段长度播放。
 */
type Point = [number, number];
type Ink = Point[][];

// 按书写方向取样。数字高约 32，括号略高，乘号、等号落在数字的腰线上。
const glyphs: Record<string, Ink> = {
  '0': [[[11, 0], [5, 2], [2, 7], [1, 17], [2, 26], [5, 31], [10, 32], [16, 30], [19, 24], [20, 14], [19, 7], [16, 2], [11, 0]]],
  '1': [[[8, 4], [12, 0], [12, 12], [11, 24], [11, 32]]],
  '2': [[[1, 7], [4, 3], [9, 0], [15, 1], [19, 5], [18, 11], [13, 18], [4, 27], [0, 32], [10, 31], [21, 31]]],
  '6': [[[17, 0], [10, 6], [5, 12], [2, 19], [2, 25], [5, 30], [10, 32], [16, 30], [19, 26], [20, 20], [17, 15], [12, 13], [6, 15], [2, 20]]],
  '7': [[[0, 1], [6, .5], [19, 0], [21, .5], [16, 9], [12, 17], [9, 25], [7, 32]]],
  '8': [[[12, 0], [5, 1], [2, 6], [4, 11], [12, 16], [18, 21], [20, 26], [17, 30], [10, 32], [4, 31], [1, 27],
    [2, 22], [7, 18], [15, 13], [19, 8], [18, 3], [12, 0]]],
  ':': [[[4, 8], [4, 10]], [[4, 23], [4, 25]]],
  '.': [[[4, 30], [4, 32]]],
  '÷': [[[11, 6], [11, 7]], [[0, 16], [11, 15.5], [22, 15.5]], [[11, 25], [11, 26]]],
  '×': [[[1, 7], [9, 15], [20, 25]], [[20, 6], [14, 12], [0, 25]]],
  '−': [[[0, 16], [11, 15], [22, 15]]],
  '-': [[[0, 16], [11, 15], [22, 15]]],
  '+': [[[0, 16], [11, 15], [22, 15]], [[11, 5], [11, 16], [11, 26]]],
  '=': [[[0, 11], [10, 10.5], [22, 10]], [[0, 21], [9, 21], [22, 20]]],
  '4': [[[14, 0], [10, 6], [0, 21], [8, 21], [22, 20]], [[16, 7], [15, 23], [15, 32]]],
  '9': [[[18, 5], [16, 2], [13, 0], [9, 0], [5, 2], [2, 5], [0, 10], [0, 14], [2, 17], [6, 18],
    [10, 17], [14, 14], [17, 9], [18, 5], [18, 10], [17, 16], [15, 22], [11, 28], [7, 32]]],
  '5': [[[3, 1], [1, 14], [6, 12], [11, 12], [15, 13], [18, 16], [19, 20], [18, 25], [15, 29],
    [11, 31], [6, 32], [2, 31], [0, 29]], [[3, 1], [11, 1], [19, 0]]],
  '3': [[[1, 4], [4, 2], [8, 0], [13, 0], [17, 2], [18, 5], [17, 9], [14, 12], [7, 15], [12, 15],
    [16, 16], [19, 19], [19, 23], [17, 27], [14, 30], [9, 32], [5, 32], [2, 31], [0, 29]]],
  '（': [[[11, -2], [7, 2], [3, 8], [1, 14], [1, 20], [3, 27], [6, 31], [10, 35]]],
  '个': [[[16, 1], [13, 6], [7, 13], [0, 18]], [[16, 3], [22, 10], [27, 14], [32, 17]], [[16, 14], [15.5, 22], [16, 32]]],
  '）': [[[0, -2], [4, 2], [8, 9], [9, 15], [9, 21], [7, 27], [4, 31], [0, 35]]],
};

// 圆弧在线段交接处略收笔，保留起落笔和直线字的转折。
function curve(stroke: Point[]): Point[] {
  const points = [stroke[0]];
  for (let i = 1; i < stroke.length; i++) {
    const [x, y] = stroke[i - 1], [u, v] = stroke[i];
    points.push([(3 * x + u) / 4, (3 * y + v) / 4], [(3 * u + x) / 4, (3 * v + y) / 4]);
  }
  return [...points, stroke.at(-1)!];
}

export function writeFormula(text: string, left: number[], top: number, scale: number, slant: number) {
  const ink = [...text].flatMap((c, i) => {
    const strokes = '0235689（）'.includes(c) ? glyphs[c].map(curve) : glyphs[c];
    const y0 = top + [1, 0, -2, 1, -1][i % 5];
    return strokes.map(stroke => stroke.map(([x, y]): Point => [
      Math.round(left[i] + scale * (x + slant * (16 - y))), Math.round(y0 + scale * y),
    ]));
  });
  const lengths = ink.map(stroke => stroke.slice(1).map(([x, y], i) => Math.hypot(x - stroke[i][0], y - stroke[i][1])));
  const lift = 30;
  const total = lengths.flat().reduce((sum, d) => sum + d, ink.length * lift);
  return { ink, lengths, lift, total };
}

type DemoMark = { width: number; height: number; ink: Point[][] };

/** 两层数字居中。先写分数线和分母，再写分子，旁边的运算符仍对着分数线。 */
function fractionInk(text: string): DemoMark | undefined {
  const parts = text.split(/(\d+\/[1-9]\d*)/);
  if (parts.length === 1) return;
  const ink: Point[][] = [];
  let x = 3;
  const place = (mark: DemoMark, left: number, top: number) => {
    for (const line of mark.ink) ink.push(line.map(([u,v]) => [u + left, v + top]));
  };
  for (const part of parts) {
    if (!part) continue;
    if (/^\d+\/[1-9]\d*$/.test(part)) {
      const [a, b] = part.split('/').map(v => demoInk(v)!);
      const span = Math.max(a.width, b.width) + 8;
      ink.push([[x,43],[x+span,42]]);
      place(b, x + (span - b.width) / 2, 44);
      place(a, x + (span - a.width) / 2, 0);
      x += span + 6;
    } else {
      if (part.includes('/')) return;
      const plain = demoInk(part);
      if (!plain) return;
      place(plain, x, 21);
      x += plain.width + 6;
    }
  }
  return { width: x - 3, height: 86, ink };
}

/** 算式中相邻数字挨近，运算符两侧稍留白。单位和答句里的汉字保留印刷体。 */
export function demoInk(text: string): DemoMark | undefined {
  const chars = text.replaceAll(' ', '');
  if (chars.includes('/')) return fractionInk(chars);
  if (!/^[0-9÷×+=−:.-]+$/.test(chars) || /(?:^|\D)[:.]|[:.](?!\d)/.test(chars)) return;
  let width = 4;
  const offsets = [...chars].map((c, i) => {
    const left = width;
    width += /[:.]/.test(c) ? 13 : /\d/.test(c) && /[\d:.]/.test(chars[i + 1]) ? 26 : 35;
    return left;
  });
  const { ink } = writeFormula(chars, offsets, 5, 1, .05);
  return { width: width - 9, height: 42, ink };
}
