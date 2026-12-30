/**
 * 课页、作业例题和审稿共用原图裁剪及触点。普通阅读只需定位，绘制主讲步骤的模块由例题窗和审稿入口加载。
 */
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { Box, ZonePage } from '../../schema/index.ts';
import type { BookSheet } from '../../chalk/index.ts';
import { bookGuideAreas, type BookGuideArea } from '../../chalk/kit/book-guide.ts';

export interface PageGuide extends BookGuideArea {
  paper?: HTMLCanvasElement;
  pageRatio: number;
  images: Record<string, string>;
  detail(id: string): Promise<string | undefined>;
}
/** 作业例题只渲染一个题框。取方格纹理时按画布对应的原页千分比范围换回画布像素。 */
export function pageGuides(zones: ZonePage[], sheets: (BookSheet & { h: number })[], canvases: Map<number, HTMLCanvasElement>, doc: PDFDocumentProxy | null, crop: Box = [0, 0, 1000, 1000]): PageGuide[] {
  return zones.flatMap(p => {
    const sh = sheets.find(s => s.n === p.page);
    if (!sh) return [];
    const sy = sh.h * sh.s / 1000;
    return bookGuideAreas(p, sh.top, sy).map(g => {
      const images: Record<string, string> = {};
      const paper = canvases.get(p.page);
      if (paper?.width) for (const [id, grid] of Object.entries(g.script.grids ?? {})) {
        const [l, t, r, b] = grid.box, scale = paper.width / (crop[2] - crop[0]);
        const thumb = document.createElement('canvas');
        thumb.width = Math.max(1, Math.round((r - l) * scale));
        thumb.height = Math.max(1, Math.round((b - t) * sy * scale));
        const ctx = thumb.getContext('2d');
        if (ctx) {
          ctx.drawImage(paper, (l - crop[0]) * scale, (t - crop[1]) * scale * sy, (r - l) * scale, (b - t) * scale * sy, 0, 0, thumb.width, thumb.height);
          images[id] = thumb.toDataURL('image/png');
        }
      }
      // 双击放大时只为正在讲的方格重画高清原件。每幅图整课共用一份，转到下一步不再开 PDF。
      const grids = g.script.grids, details = new Map<string, Promise<string | undefined>>();
      const detail = (id: string) => {
        const cached = details.get(id);
        if (cached) return cached;
        const grid = grids?.[id];
        if (!doc || !grid) return Promise.resolve(undefined);
        const [l, t, r, b] = grid.box, w = r - l, h = (b - t) * sy;
        const density = Math.min(3, 1400 / Math.max(w, h));
        const task = doc.getPage(p.page).then(async pg => {
          const crop = document.createElement('canvas');
          crop.width = Math.max(1, Math.round(w * density)); crop.height = Math.max(1, Math.round(h * density));
          const viewport = pg.getViewport({ scale: sh.s * density });
          await pg.render({ canvas: crop, viewport, transform: [1, 0, 0, 1, -l * density, -t * sy * density], annotationMode: 0 }).promise;
          return crop.toDataURL('image/png');
        }).catch(() => undefined);
        details.set(id, task);
        return task;
      };
      return { ...g, images, detail, pageRatio: sy,
        get paper() { return crop[0] || crop[1] || crop[2] !== 1000 || crop[3] !== 1000 ? undefined : canvases.get(p.page); } };
    });
  });
}
