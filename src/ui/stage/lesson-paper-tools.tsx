/** 课页和随书答卷只从原书裁图。讲解示范、圈画及孩子已写的内容不进底图。 */
import { useLayoutEffect, useRef } from 'react';

type Box = [number, number, number, number];
export interface PaperImage { crop?: HTMLCanvasElement; sy: number }

export function PaperCrop({ crop, sy, box: [l, t, r, b], label, exclude }: PaperImage & {
  box: Box; label: string; exclude?: Box;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    delete canvas.dataset.ready;
    if (!crop?.width || !crop.height) return;
    const k = crop.width / 1000;
    canvas.width = Math.round((r - l) * k);
    canvas.height = Math.round((b - t) * k * sy);
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.width || !canvas.height) return;
    ctx.drawImage(crop, l * k, t * k * sy, (r - l) * k, (b - t) * k * sy,
      0, 0, canvas.width, canvas.height);
    // 原图的一角可能还印了别题的文字或相邻数轴。交卷图也直接用这幅干净的裁图。
    if (exclude) {
      const [x, y, u, v] = exclude;
      ctx.clearRect((x - l) * k, (y - t) * k * sy, (u - x) * k, (v - y) * k * sy);
    }
    canvas.dataset.ready = '';
  }, [crop, sy, l, t, r, b, exclude]);
  return <canvas ref={ref} aria-label={label} className="bk-lesson-crop" />;
}
