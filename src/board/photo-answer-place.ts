/**
 * 检查作业时给老师的短答案找落点。认字的题框可能连图和手写一起框住，所以还要看缩图里的笔画。
 * 一张照片用同一个排版函数，已经写过的地方留给前面的答案。找不到近处的空白就交给白纸条。
 */
import type { Box } from '../schema/index.ts';
import type { PhotoText } from '../chalk/index.ts';
import { lineInQuestion, photoQuestionId } from '../shared/photo-box.ts';

export type PhotoAnswerPlace = (text: string, at: [number, number], area?: Box) => { box: Box; font: number } | null;

/** 认字和讲题同时进行。有题框时用它防止串题，没认完也能按老师从原图指出的空白写。
 * 没给位置时只认唯一的空格或以等号收尾的单行算式。多空、重号不猜先后。 */
export function placePhotoAnswer(place: PhotoAnswerPlace, words: (PhotoText & { questionsPending?: boolean }) | undefined,
  answer: { question: string; text: string; at?: [number, number] | null }) {
  const { question, text, at } = answer;
  if (at === null) return null;
  const id = photoQuestionId(question) ?? photoQuestionId(question.replace(/-\d+$/, ''));
  if (!words || !id) return at ? place(text, at) : null;
  const matches = words.questions.filter(q => q.no === id.no && (!id.section || q.section === id.section));
  if (!matches.length) {
    // 认字也许还缺这道题，但落点若在另一题里，就不能在那里写。
    if (!at || words.questions.some(q => lineInQuestion([...at, ...at], q.box))) return null;
    return place(text, at);
  }
  if (at) {
    const inside = words.questions.filter(q => lineInQuestion([...at, ...at], q.box));
    if (inside.length && !inside.some(q => matches.includes(q))) return null;
    const cell = words.cells?.find(c => lineInQuestion([...at, ...at], c.box));
    if (cell && matches.some(q => lineInQuestion(cell.box, q.box))) return cell.wrote ? null : place(text, at, [...cell.box]);
    // 题框可能只包住印刷字，给旁边和上下的留白一点余量。
    const areas = matches.map(({ box: [l, t, r, b] }): Box =>
      [Math.max(0, l - 40), Math.max(0, t - 20), Math.min(1000, r + 90), Math.min(1000, b + 20)])
      .filter(([l, t, r, b]) => at[0] >= l && at[0] <= r && at[1] >= t && at[1] <= b);
    return areas.length === 1 ? place(text, at, areas[0]) : null;
  }
  if (words.questionsPending || matches.length !== 1 || /-\d+$/.test(question)) return null;
  const area: Box = [...matches[0].box];
  const cells = words.cells?.filter(c => lineInQuestion(c.box, area));
  if (cells?.length) {
    if (cells.length !== 1 || cells[0].wrote) return null;
    const [l, t, r, b] = cells[0].box;
    return place(text, [(l + r) / 2, (t + b) / 2], [l, t, r, b]);
  }
  const lines = words.lines.filter(line => lineInQuestion(line.box, area));
  if (lines.length !== 1 || !/[=＝]\s*$/.test(lines[0].text)) return null;
  const [, t, r, b] = lines[0].box;
  return place(text, [r + 40, (t + b) / 2], [r, area[1], area[2], area[3]]);
}

/** 纸面可能有阴影。用附近更亮的纸找浅铅笔和细线，太暗、有明显颜色、透明的地方都不写。
 * 把这些像素数累加起来，试不同字号和位置时，每个矩形只需查四个角。 */
function inkMap(w: number, h: number, rgba: Uint8ClampedArray | Uint8Array): Uint32Array {
  const light = new Uint8Array(w * h);
  for (let i = 0; i < light.length; i++) {
    const j = i * 4, r = rgba[j], g = rgba[j + 1], b = rgba[j + 2];
    if (rgba[j + 3] >= 248 && Math.max(r, g, b) - Math.min(r, g, b) <= 40) light[i] = (r + 2 * g + b) >> 2;
  }
  const sum = new Uint32Array((w + 1) * (h + 1));
  const d = Math.max(2, Math.round(w * 0.007));
  for (let y = 0; y < h; y++) {
    let row = 0;
    const up = Math.max(0, y - d) * w, down = Math.min(h - 1, y + d) * w;
    for (let x = 0; x < w; x++) {
      const v = light[y * w + x];
      if (v < 150 || v + 20 < Math.max(light[up + x], light[down + x],
        light[y * w + Math.max(0, x - d)], light[y * w + Math.min(w - 1, x + d)])) row++;
      const i = y * (w + 1) + x + 1;
      sum[i + w + 1] = sum[i] + row;
    }
  }
  return sum;
}

/** 以字号为单位给不同字体留宽度。数字常写在小括号里，宽字母和数学符号按全角预留。 */
function textWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    if (ch === ' ') width += 0.4;
    else if (/[0-9a-z]/.test(ch) && ch !== 'w' && ch !== 'm') width += 0.68;
    else if (/[A-Z]/.test(ch) && ch !== 'W' && ch !== 'M') width += 0.86;
    else width += 1.05;
  }
  return width;
}

/** at 和 area 分别按原图宽、高的千分比。返回框含留白，按照片页的宽 1000 等比换算，原点在这张照片左上角。 */
export function photoAnswerPlacer(width: number, height: number, rgba: Uint8ClampedArray | Uint8Array): PhotoAnswerPlace {
  // 照片太小时，最小字号在缩图上连四个像素都不到，无法判断空格里有没有笔画。
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 128 || height < 1 || rgba.length !== width * height * 4) return () => null;
  const scale = width / 1000, ratio = height / width, stride = width + 1;
  const ink = inkMap(width, height, rgba);
  const taken: Box[] = [];
  return (text, at, area = [0, 0, 1000, 1000]) => {
    if (!text.trim() || /[\r\n\t]/.test(text) || ![...at, ...area].every(v => v >= 0 && v <= 1000)) return null;
    const x = Math.round(at[0]), y = Math.round(at[1] * ratio), em = textWidth(text);
    // 纵向少挪，避免写到邻行。字号略小也比离开老师指的位置更好。
    let best: ReturnType<PhotoAnswerPlace> = null, cost = 60 ** 2;
    for (const font of [40, 35, 30]) {
      const halfW = Math.ceil(font * em / 2) + 4, halfH = Math.ceil(font * 0.6) + 3;
      if (2 * halfW > area[2] - area[0] || 2 * halfH > (area[3] - area[1]) * ratio) continue;
      for (let dy = -24; dy <= 24; dy += 2) {
        const top = y + dy - halfH, bottom = y + dy + halfH;
        if (top < area[1] * ratio || bottom > area[3] * ratio) continue;
        const a = Math.floor(top * scale) * stride, b = Math.ceil(bottom * scale) * stride;
        for (let dx = -60; dx <= 60; dx += 2) {
          const score = dx ** 2 + (dy * 2.5) ** 2 + (40 - font) ** 2;
          if (score >= cost) continue;
          const left = x + dx - halfW, right = x + dx + halfW;
          if (left < area[0] || right > area[2]) continue;
          const l = Math.floor(left * scale), r = Math.ceil(right * scale);
          if (ink[b + r] - ink[b + l] !== ink[a + r] - ink[a + l]) continue;
          if (taken.some(box => left < box[2] && box[0] < right && top < box[3] && box[1] < bottom)) continue;
          cost = score;
          best = { box: [left, top, right, bottom], font };
        }
      }
    }
    if (best) taken.push([...best.box]);
    return best;
  };
}
