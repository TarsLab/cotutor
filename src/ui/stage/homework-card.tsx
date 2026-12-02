/** 作业本一张已排好的字卡。舞台、录像与给老师的窗图共用同一支画笔，框取自课状态。 */
import { useLayoutEffect, useRef } from 'react';
import type { Box, HomeworkCard } from '../../schema/lesson.ts';

export function drawHomeworkCard(ctx: CanvasRenderingContext2D, card: HomeworkCard, b: Box): void {
  const [x, y, x2, y2] = b, w = x2 - x, h = y2 - y;
  const side = Math.min(w * 0.74, h * 0.52), gap = h * 0.035, py = h * 0.11, word = h * 0.095;
  const cx = x + w / 2, top = y + (h - py - gap - side - (card.word ? gap + word : 0)) / 2;
  const gy = top + py + gap, gx = cx - side / 2;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8c3c50'; ctx.font = `500 ${py}px Arial,sans-serif`;
  ctx.fillText(card.reading, cx, top + py / 2, w);
  ctx.fillStyle = '#fffefb'; ctx.fillRect(gx, gy, side, side);
  ctx.strokeStyle = '#84a499'; ctx.lineWidth = 1.5; ctx.strokeRect(gx, gy, side, side);
  ctx.setLineDash([3, 3]); ctx.strokeStyle = '#c1d0c6'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, gy); ctx.lineTo(cx, gy + side); ctx.moveTo(gx, gy + side / 2); ctx.lineTo(gx + side, gy + side / 2); ctx.stroke();
  ctx.fillStyle = '#302e29'; ctx.font = `${side * 0.78}px "Kaiti SC",STKaiti,KaiTi,serif`;
  ctx.fillText(card.char, cx, gy + side / 2);
  ctx.fillStyle = '#655f55'; ctx.font = `${word}px "Songti SC",serif`;
  if (card.word) ctx.fillText(card.word, cx, gy + side + gap + word / 2, w);
  ctx.restore();
}

export function PrintedCard({ card, box, again }: { card: HomeworkCard; box: Box; again: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [x, y, x2, y2] = box, w = x2 - x, h = y2 - y;
  useLayoutEffect(() => {
    const cv = canvas.current, ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const k = 2 * (window.devicePixelRatio || 1);
    cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
    ctx.scale(cv.width / w, cv.height / h);
    drawHomeworkCard(ctx, card, [0, 0, w, h]);
  }, [card.char, card.reading, card.word, w, h]);
  const label = [card.reading, card.char, card.word].filter(Boolean).join('／');
  return <canvas ref={canvas} className={`bk-pinyin-card${again ? ' again' : ''}`} style={{ left: x, top: y, width: w, height: h }} role="img" aria-label={label}>{label}</canvas>;
}
