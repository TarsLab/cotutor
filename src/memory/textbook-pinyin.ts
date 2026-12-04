/** 一上拼音材料的文字层。字头上的小注音继续由索引配字，单独印的拼音要有自己的点读位置。
 * 2026-12-04 核对这一印次的字形。部分 k 及一个 ü 是画图指令，同一位置重复的整体认读音节则是描边。
 */
import type { BookLine, PdfItem, PdfPage } from '../schema/index.ts';

export const FIRST_CHINESE = 'e00717adad51e15a';

export function firstGradePinyin(page: PdfPage, decode: (text: string) => string | null): { page: PdfPage; lines: BookLine[] } {
  const printed = page.n - 5,
    lines: BookLine[] = [];
  if (printed < 20 || printed > 58) return { page, lines };
  const ink = (i: PdfItem) => /HanyuXi/.test(i.f) && (i.z >= 13 || (printed === 58 && i.z === 12 && Math.abs(i.y - 296) < 2));
  const ordinary = { ...page, items: page.items.filter((i) => !ink(i)) };
  const put = (s: string, x: number, y: number, w: number, z: number, f = 'HanyuXi-JZ') => {
    if (lines.some((l) => l.text === s && Math.abs(l.x1 - x) < 1.5 && Math.abs(l.y2 - (y + 0.12 * z)) < 1.5)) return;
    const chars = [...s].map((c, i, cs) => ({ c, x1: x + (w * i) / cs.length, x2: x + (w * (i + 1)) / cs.length }));
    lines.push({ pinyin: true, text: s, x1: x, x2: x + w, y1: y - 0.88 * z, y2: y + 0.12 * z, z, f, chars });
  };
  for (const i of page.items.filter(ink)) {
    const width = (c: string) => (/[ilJIKU]/.test(c) ? 0.28 : /[mw]/.test(c) ? 0.81 : /\s/.test(c) ? 0.37 : 0.55);
    const units = [...i.s].map(width),
      sum = units.reduce((a, b) => a + b, 0);
    for (const m of i.s.matchAll(/[a-zA-Züɑɡāáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜ]+/gu)) {
      let token = decode(m[0]);
      if (!token) continue;
      const offset = m.index!,
        ratio = i.w / sum;
      let x = i.x + units.slice(0, offset).reduce((a, b) => a + b, 0) * ratio;
      let w = units.slice(offset, offset + m[0].length).reduce((a, b) => a + b, 0) * ratio;
      if (
        (printed === 32 && Math.abs(i.y - 543) < 2 && ['ǎ', 'ē', 'ǔ', 'uā', 'uò'].includes(token)) ||
        (printed === 45 && x > 114 && x < 128 && i.y > 551 && i.y < 596 && ['āi', 'uài'].includes(token)) ||
        (printed === 52 && Math.abs(i.x - 286) < 2 && Math.abs(i.y - 101) < 2 && token === 'ěn')
      ) {
        const prefix = i.z * 0.48;
        x -= prefix;
        w += prefix;
        token = 'k' + token;
      }
      if (printed === 52 && Math.abs(i.x - 328) < 2 && Math.abs(i.y - 263) < 2 && token === 'n') {
        x -= i.z * 0.6;
        w += i.z * 0.6;
        token = 'ün';
      }
      put(token, x, i.y, w, i.z, i.f);
    }
  }
  if (printed === 32) {
    put('k', 237, 139, 33, 70);
    put('k', 226, 652, 14, 30);
    put('k', 256, 652, 14, 30);
  }
  if (printed === 57) put('k', 307, 456, 9, 18);
  return { page: ordinary, lines };
}
