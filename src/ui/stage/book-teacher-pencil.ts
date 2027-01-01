/**
 * 老师的朱橙彩铅。舞台、旧作业和窗图共用落笔轨迹。浅边和铅芯共用一个记号，擦除、变淡时一起走。
 * 笔宽以屏幕像素计，点随字放大。孩子蓝笔和遮盖的纸条另画。
 */
import { dotSpots, el, pathD, ringPath, seedOf, TEACHER_INK, underPath } from './book-annotations.ts';
import type { Box } from './book-geometry.ts';

export type Pencil = { path: string } | { dots: ReturnType<typeof dotSpots> };

export function pencilShape(k: string, text: string, box: Box): Pencil | undefined {
  if (k === '圈') return { path: pathD(ringPath(box, seedOf(text))) };
  if (k === '划') return { path: pathD(underPath(box)) };
  if (k === '加点') return { dots: dotSpots(box, text) };
}

const strokes = [
  { color: '#ffb653', width: 5, alpha: .32 },
  { color: '#ff9833', width: 3.4, alpha: .72 },
  { color: TEACHER_INK, width: 2.1, alpha: 1 },
];
const pointEdge = '#ffa844';

export function pencilElement(shape: Pencil, text: string, past = false) {
  const group = el('g', { class: 'bk-mark', 'data-text': text });
  if ('path' in shape) {
    for (const { color, width, alpha } of strokes) {
      group.append(el('path', { d: shape.path, fill: 'none', stroke: color, opacity: String(alpha),
        'stroke-width': String(width), 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        'vector-effect': 'non-scaling-stroke', pathLength: '1',
        class: past ? '' : color === TEACHER_INK ? 'bk-pencil bk-ring' : 'bk-pencil', 'data-text': text }));
    }
  } else {
    group.classList.add('bk-dots');
    for (const { cx, cy, r } of shape.dots) group.append(el('circle', {
      cx: String(cx), cy: String(cy), r: String(r), fill: TEACHER_INK, stroke: pointEdge, 'stroke-width': String(r * .35),
    }));
  }
  return group;
}

// 当前这一轮以已落到舞台的记号为准，避免把还没讲到的圈带进窗图。
export function visiblePencil(mark: SVGElement): Pencil {
  const path = mark.querySelector('path');
  if (path) return { path: path.getAttribute('d')! };
  return { dots: Array.from(mark.querySelectorAll('circle'), d => ({
    cx: d.cx.baseVal.value, cy: d.cy.baseVal.value, r: d.r.baseVal.value,
  })) };
}

export function drawPencil(ctx: CanvasRenderingContext2D, shape: Pencil, scale: number) {
  ctx.save();
  if ('path' in shape) {
    const path = new Path2D(shape.path), opacity = ctx.globalAlpha;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const { color, width, alpha } of strokes) {
      ctx.globalAlpha = opacity * alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width / scale;
      ctx.stroke(path);
    }
  } else {
    ctx.fillStyle = TEACHER_INK;
    ctx.strokeStyle = pointEdge;
    for (const { cx, cy, r } of shape.dots) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = r * .35;
      ctx.stroke();
    }
  }
  ctx.restore();
}
