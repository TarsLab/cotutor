/**
 * 课本停窗后的 PDF 高清层。只记屏上这一张的来源和取景，复用相同的画面。
 * 每页先画可见裁片，等整窗成功再一次贴好，防止翻页、缩放或中途取消时露出半张图。
 */
import type { RenderTask } from 'pdfjs-dist';
import { BOOK_W } from '../../chalk/kit/book-size.ts';
import type { Box, Geo } from './book-geometry.ts';

/** 窗那一块重画时最多多少像素(iOS 一块画布的上限是 1677 万) */
const SHARP_MAX_PX = 6_000_000;
type Source = Pick<Geo, 'pdf' | 'basePx' | 'sheets'>;
interface Frame { g: Source; cv: HTMLCanvasElement; box: Box; need: number }
interface Clip { canvas: HTMLCanvasElement; x: number; y: number }
interface Pending { frame: Frame; current(): boolean; clips: Clip[]; task?: RenderTask }

function same(a: Frame | undefined, b: Frame): boolean {
  return !!a && a.g === b.g && a.cv === b.cv && a.need === b.need && a.box.every((v, i) => v === b.box[i]);
}

function discard(clips: Clip[]) {
  for (const { canvas } of clips) canvas.width = canvas.height = 0;
  clips.length = 0;
}

function hide(cv: HTMLCanvasElement) {
  cv.style.display = 'none';
  cv.width = cv.height = 0;
}

export class SharpLayer {
  private painted?: Frame;
  private pending?: Pending;

  cancel() {
    const p = this.pending;
    if (!p) return;
    this.pending = undefined;
    if (p.task) p.task.cancel(); // PDF.js 还在用这张裁片，等 promise 收尾再清。
    else discard(p.clips); // 等下一页时就能放掉前面的裁片。
  }

  cancelStale() {
    if (this.pending && !this.pending.current()) this.cancel();
  }

  release() {
    this.cancel();
    // React 卸载时 ref 可能已经清空，仍从上次贴图记录中取回真正持有像素的画布。
    if (this.painted) hide(this.painted.cv);
    this.painted = undefined;
  }

  async draw(read: () => Frame | undefined): Promise<void> {
    const frame = read();
    if (!frame) return;
    const { g, cv, box, need } = frame;
    const doc = g.pdf;
    if (!doc || need * BOOK_W <= g.basePx * 1.15) { this.release(); return; }
    if (this.pending?.current() && same(this.pending.frame, frame)) return;
    this.cancel();
    if (same(this.painted, frame)) return;
    if (this.painted && this.painted.cv !== cv) this.release();
    const [x0, y0, x1, y1] = box;
    let k = need;
    const w = (x1 - x0) * k, h = (y1 - y0) * k;
    if (w * h > SHARP_MAX_PX) k *= Math.sqrt(SHARP_MAX_PX / (w * h));
    const width = Math.max(1, Math.round((x1 - x0) * k));
    const height = Math.max(1, Math.round((y1 - y0) * k));
    // 窗口只变高度或屏幕像素比时，镜头中心和倍率可能都没变，也要作废上一窗。
    const p: Pending = { frame, current: () => same(read(), frame), clips: [] };
    this.pending = p;
    const valid = () => this.pending === p && p.current();
    try {
      for (const sh of g.sheets) {
        const ix0 = Math.max(x0, 0), iy0 = Math.max(y0, sh.top), ix1 = Math.min(x1, BOOK_W), iy1 = Math.min(y1, sh.top + sh.height);
        if (ix1 <= ix0 || iy1 <= iy0) continue;
        const page = await doc.getPage(sh.n);
        if (!valid()) return;
        const canvas = cv.ownerDocument.createElement('canvas');
        p.clips.push({ canvas, x: Math.round((ix0 - x0) * k), y: Math.round((iy0 - y0) * k) });
        canvas.width = Math.max(1, Math.round((ix1 - ix0) * k));
        canvas.height = Math.max(1, Math.round((iy1 - iy0) * k));
        const vp = page.getViewport({ scale: sh.s * k });
        p.task = page.render({ canvas, viewport: vp, transform: [1, 0, 0, 1, -ix0 * k, (sh.top - iy0) * k], background: '#ffffff', annotationMode: 0 });
        p.task.onContinue = (resume: () => void) => {
          if (valid()) resume();
          else if (this.pending === p) this.cancel();
        };
        await p.task.promise;
        p.task = undefined;
        if (!valid()) return;
      }
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      this.painted = undefined;
      // 直接从裁片贴到高清层，省去整窗中转画布。同尺寸平移只需清掉旧图，留出透明页缝。
      if (cv.width === width && cv.height === height) ctx.clearRect(0, 0, width, height);
      else {
        if (cv.width !== width) cv.width = width;
        if (cv.height !== height) cv.height = height;
      }
      for (const { canvas, x, y } of p.clips) ctx.drawImage(canvas, x, y);
      Object.assign(cv.style, { display: 'block', left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
      this.painted = frame;
    } catch {
      // 取页或渲染失败仍能沿用旧图。已经清过屏才出错，则丢掉贴了一半的像素。
      if (this.pending === p && !this.painted && cv.width) hide(cv);
    } finally {
      if (this.pending === p) this.pending = undefined;
      discard(p.clips);
    }
  }
}
