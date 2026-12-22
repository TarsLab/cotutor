/**
 * 原页圈画经过镜头缩放，保存的是整课坐标。一次擦除只针对起笔所在的 PDF 页。
 * 预览只隐藏原笔。抬笔交出命中的原始点列，取消、翻页或课堂状态刷新都能丢弃本次预览。
 */
import { inkSheet } from '../../board/lesson.ts';
import type { BookInk, LessonPage } from '../../schema/index.ts';
import { eraseStrokes, type PencilPoint } from './pencil-stroke.ts';

export function bookRub(page: Extract<LessonPage, { kind: 'book' }>, y: number, ink: BookInk['ink'], svg: SVGSVGElement) {
  const target = inkSheet(page, y);
  const layer = svg.querySelector('.bk-ink');
  const lines = ink.filter(line => inkSheet(page, line[0][1]) === target);
  let kept = lines;
  let previous: PencilPoint | undefined;
  return {
    page: page.id, target: String(target), ink,
    move(x: number, y: number, scale: number) {
      const point = { x, y, sx: scale, sy: scale };
      const next = eraseStrokes(kept, point, previous);
      previous = point;
      if (kept === next) return;
      const left = new Set(next);
      for (const line of kept) {
        if (!left.has(line)) layer?.children[ink.indexOf(line)]?.setAttribute('visibility', 'hidden');
      }
      kept = next;
    },
    removed() {
      const left = new Set(kept);
      return lines.filter(line => !left.has(line));
    },
  };
}
