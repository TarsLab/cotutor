/**
 * 优先使用「自己写」的完整答卷。旧舞台未提交卷图时，按原笔合成白纸与答数。
 * 两条路径都要检查每个必要的手写区，防止空白或误触也能靠题面推算通过。
 */
import type { AnswerSheet } from './book-hand-in.ts';
import type { BookInk } from '../../schema/index.ts';

type Ink = BookInk['ink'];

export function inkBounds(ink: Ink) {
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  let moved = false;
  for (const stroke of ink) for (const [x, y] of stroke) {
    if (x !== stroke[0][0] || y !== stroke[0][1]) moved = true;
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
  }
  return { l, r, t, b, moved };
}

export async function workImage(work: Ink, answers: Ink[], paper?: AnswerSheet) {
  const areas = [work, ...answers];
  const boxes = areas.map(inkBounds);
  if (boxes.some(({ l, r, t, b, moved }, i) => !moved || r - l < 25 || b - t < (i ? 40 : 15))) return;
  if (paper) return paper.image;
  const { createCanvas } = await import('@napi-rs/canvas');
  const canvas = createCanvas(1080, answers.length ? 720 : 560), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (answers.length) {
    ctx.fillStyle = '#bbb';
    ctx.fillRect(0, 440, canvas.width, 2);
    ctx.fillRect(540, 440, 2, 280);
  }
  const mid = answers.length ? 220 : canvas.height / 2;
  // 白纸保留行间和左右关系。两个格子各自等比居中，字的大小不受另一格影响。
  areas.forEach((ink, i) => {
    const { l, r, t, b } = boxes[i];
    const pen = i ? 22 : 5;
    const k = Math.min((i ? 460 : 1000) / (r - l + pen), (i ? 220 : mid * 2 - 60) / (b - t + pen));
    ctx.save();
    ctx.translate(i === 0 ? 540 : i === 1 ? 270 : 810, i ? 580 : mid);
    ctx.scale(k, k);
    ctx.translate(-(l + r) / 2, -(t + b) / 2);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = pen;
    for (const stroke of ink) {
      ctx.beginPath();
      ctx.moveTo(...stroke[0]);
      for (const pt of stroke) ctx.lineTo(...pt);
      ctx.stroke();
    }
    ctx.restore();
  });
  return { data: canvas.toBuffer('image/png'), mime: 'image/png' };
}
