/**
 * 孩子课本的动景插画和原字层。贴在 PDF 高清画布和标记之间，不接收指针，横滑由书页判定。
 * 每次只装一张原画，朗读进度和远近留在这一层，更新时不重排整本书。
 */
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { BOOK_W, type BookSheet, type ReadPart } from '../../chalk/index.ts';
import type { LandscapeDesign } from '../../schema/index.ts';
import { loadLib } from './pdf.ts';
import type { LandscapeEvent, LandscapeFrame } from './protocol.ts';
import { createLandscapePainter } from './lushan-background.ts';
import { createTowerPainter } from './tower-background.ts';

export interface LandscapeHandle {
  update(frame: LandscapeFrame): void;
  framing(): [number, number] | undefined;
  begin(x: number, y: number, scale: number, parts: ReadPart[]): ((dx: number) => void) | undefined;
}

interface Props {
  page: string;
  pdf: PDFDocumentProxy;
  sheets: (BookSheet & { h: number })[];
  notify(event: LandscapeEvent): void;
}

// 家庭服务已校验整份稿。舞台再检查首帧用到的时间与手势边界，旧窗口传来的残缺消息不能接管横滑。
function usableDesign(design: LandscapeDesign | undefined): design is LandscapeDesign {
  const rect = (v: number[]) => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite) && v[0] < v[2] && v[1] < v[3];
  return (design?.renderer === 'waterfall' || design?.renderer === 'tower') && Number.isFinite(design.clock?.end) && design.clock.end > 0 &&
    Number.isFinite(design.slider?.dragWidth) && design.slider.dragWidth >= .05 && design.slider.dragWidth <= 1 &&
    rect(design.slider.area) && rect(design.slider.exclude);
}

export const BookLandscape = forwardRef<LandscapeHandle, Props>(function BookLandscape({ page, sheets, pdf, notify }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = useRef<HTMLCanvasElement>(null);
  const latest = useRef(-1);
  const active = useRef<{ session: number; ink: string; design: LandscapeDesign; time: number; distance: number; ready: boolean; frame?: boolean }>();
  const [target, setTarget] = useState<{ session: number; sheet: number }>();
  const session = target?.session, sheet = target && sheets.find(sh => sh.n === target.sheet);
  useImperativeHandle(ref, () => ({
    update(m) {
      if (m.page !== page || !Number.isSafeInteger(m.session) || m.session < latest.current) return;
      if (m.off) {
        latest.current = m.session;
        active.current = undefined;
        setTarget(undefined);
        return;
      }
      if (!Number.isFinite(m.distance) || !Number.isFinite(m.time)) return;
      const distance = Math.min(1, Math.max(0, m.distance)), time = Math.max(0, m.time);
      if (m.session > latest.current && m.ink !== undefined) {
        latest.current = m.session;
        if (!sheets.some(sh => sh.n === m.sheet) || typeof m.ink !== 'string' || !m.ink.startsWith('data:image/png;base64,') || !usableDesign(m.design)) {
          active.current = undefined;
          setTarget(undefined);
          notify({ type: 'landscapeReady', page, session: m.session, ok: false });
          return;
        }
        active.current = { session: m.session, ink: m.ink, design: m.design, time: Math.min(m.design.clock.end, time), distance, ready: false };
        setTarget({ session: m.session, sheet: m.sheet });
      } else if (active.current?.session === m.session) {
        active.current.time = Math.min(active.current.design.clock.end, time);
        active.current.distance = distance;
        active.current.frame = m.frame;
      }
    },
    framing() {
      const scene = active.current, frame = scene?.frame && scene.design.clock.frame;
      if (sheet && frame && frame.top >= 0 && frame.top < frame.bottom && frame.bottom <= sheet.height)
        return [sheet.top + frame.top, sheet.top + frame.bottom];
    },
    begin(x, y, scale, parts) {
      const scene = active.current;
      if (!scene?.ready || !sheet) return;
      const local = y - sheet.top;
      // 页宽 1000。只在稿上指定的画面范围横滑，另避开分块包中实际的点读框。
      const { area, exclude, dragWidth } = scene.design.slider;
      const inside = ([l, t, r, b]: typeof area) => x >= l && x <= r && local >= t && local <= b;
      if (!inside(area) || inside(exclude)) return;
      if (parts.some(p => p.says.some(rows => rows.some(([l, t, r, b]) => x >= l - 10 && x <= r + 10 && y >= t - 10 && y <= b + 10)))) return;
      const start = scene.distance;
      return dx => {
        if (active.current !== scene) return;
        const distance = Math.min(1, Math.max(0, start + dx / (BOOK_W * scale * dragWidth)));
        if (distance === scene.distance) return;
        scene.distance = distance;
        notify({ type: 'landscapeSlide', page, session: scene.session, distance });
      };
    },
  }));

  useLayoutEffect(() => {
    const scene = active.current, cv = canvas.current, glyphs = text.current;
    if (session === undefined || scene?.session !== session || !cv || !glyphs || !sheet) return;
    let frame = 0, last = -Infinity, away = 0, visible = false;
    let paint: ReturnType<typeof createLandscapePainter> | undefined;
    const start = performance.now();
    const valid = () => active.current === scene;
    const finish = (error = false) => {
      if (!valid()) return;
      active.current = undefined;
      setTarget(undefined);
      if (error && !scene.ready) notify({ type: 'landscapeReady', page, session, ok: false });
      else notify({ type: 'landscapeOff', page, session });
    };
    const draw = (now: number) => {
      frame = 0;
      if (!valid() || !paint || document.hidden || !visible) return;
      if (now - last >= 32) {
        last = now;
        try { paint(scene.time, (now - start) / 1000, scene.distance); }
        catch { finish(true); return; }
        if (!scene.ready) {
          // 两层在同一帧出现，慢速设备不会先看到没有字的山水。
          glyphs.style.visibility = 'visible';
          scene.ready = true;
          notify({ type: 'landscapeReady', page, session, ok: true });
        }
      }
      frame = requestAnimationFrame(draw);
    };
    const sync = () => {
      window.clearTimeout(away);
      cancelAnimationFrame(frame);
      if (!valid() || document.hidden) return;
      if (visible) frame = requestAnimationFrame(draw);
      // 转屏重排时有机会短暂移出视口；确实滚到了另一页再让孩子端收起环境声。
      else away = window.setTimeout(finish, 350);
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(cv);
    document.addEventListener('visibilitychange', sync);
    const ink = new Image();
    ink.src = scene.ink;
    let render: RenderTask | undefined;
    // 这份原书在第一段文字之前依次印山水、柔边白底。只印后面的原字、拼音和页码，
    // 和课本一样不画批注。显式传入透明 context，直接传 canvas 时 pdf.js 会关闭 alpha。
    const print = async () => {
      const [pg, { OPS }] = await Promise.all([pdf.getPage(sheet.n), loadLib()]);
      if (!valid()) return;
      const viewport = pg.getViewport({ scale: 2048 / pg.getViewport({ scale: 1 }).width });
      glyphs.width = Math.round(viewport.width);
      glyphs.height = Math.round(viewport.height);
      const ctx = glyphs.getContext('2d', { alpha: true });
      if (!ctx) throw new Error('canvas');
      let first = -1;
      render = pg.render({ canvas: null, canvasContext: ctx, viewport, annotationMode: 0, background: 'transparent',
        operationsFilter: (i, ops) => {
          if (first < 0 && ops.fnArray[i] === OPS.beginText) first = i;
          return first >= 0 && i >= first;
        },
      });
      await render.promise;
      if (first < 0) throw new Error('text');
    };
    void Promise.all([ink.decode(), print()]).then(() => {
      if (!valid()) return;
      paint = scene.design.renderer === 'tower' ? createTowerPainter(cv, ink, scene.design.art)
        : createLandscapePainter(cv, ink, scene.design.art);
      sync();
    }).catch(() => finish(true));
    return () => {
      observer.disconnect();
      render?.cancel();
      document.removeEventListener('visibilitychange', sync);
      window.clearTimeout(away);
      cancelAnimationFrame(frame);
      if (valid()) {
        active.current = undefined;
        notify({ type: 'landscapeOff', page, session });
      }
    };
  }, [session, page, notify, pdf, sheet?.n]);

  if (session === undefined || !sheet) return null;
  // 插画按未裁底的整页定位。和 PDF 在同一处裁去页底，不能把整幅图压进剩下的高度。
  const height = sheet.h * sheet.s;
  const style = { position: 'absolute', left: 0, top: sheet.top, width: BOOK_W, height, pointerEvents: 'none',
    clipPath: 'inset(0 0 ' + Math.max(0, height - sheet.height) + 'px 0)' } as const;
  return <>
    <canvas key={session} className="bk-landscape" aria-hidden="true" ref={canvas} style={style} />
    <canvas key={'text' + session} className="bk-landscape-text" aria-hidden="true" ref={text} style={{ ...style, visibility: 'hidden' }} />
  </>;
});
