/**
 * 孩子课本的动景插画和原字层。贴在 PDF 高清画布和标记之间，不接收指针，横滑由书页判定。
 * 连页共用一张图集和一个时钟，只重绘视口里的插画，更新时不重排整本书。
 */
import { Fragment, forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { BOOK_W, type BookSheet, type ReadPart } from '../../chalk/index.ts';
import type { LandscapeDesign } from '../../schema/index.ts';
import { loadLib } from './pdf.ts';
import type { LandscapeEvent, LandscapeFrame } from './protocol.ts';
import { createLandscapePainter } from './lushan-background.ts';
import { createTowerPainter } from './tower-background.ts';
import { createPeaksPainter } from './peaks-background.ts';
import { createWellPainter } from './well-background.ts';
import { createHazePainter } from './haze-background.ts';

type Paint = (time: number, elapsed: number, distance: number, manual: boolean) => void;
function painter(canvas: HTMLCanvasElement, ink: HTMLImageElement, d: LandscapeDesign, offset: number): Paint {
  switch (d.renderer) {
    case 'waterfall': return createLandscapePainter(canvas, ink, d.art);
    case 'tower': return createTowerPainter(canvas, ink, d.art);
    case 'peaks': return createPeaksPainter(canvas, ink, d.art, offset);
    case 'well': return createWellPainter(canvas, ink, d.art);
    case 'haze': return createHazePainter(canvas, ink, d.art, offset);
  }
}

export interface LandscapeHandle {
  update(frame: LandscapeFrame): void;
  framing(): [number, number] | undefined;
  ending(top: number): boolean;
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
  return !!design && ['waterfall', 'tower', 'peaks', 'well', 'haze'].includes(design.renderer) && Number.isFinite(design.clock?.end) && design.clock.end > 0 &&
    Number.isFinite(design.slider?.dragWidth) && design.slider.dragWidth >= .05 && design.slider.dragWidth <= 1 &&
    rect(design.slider.area) && rect(design.slider.exclude);
}

export const BookLandscape = forwardRef<LandscapeHandle, Props>(function BookLandscape({ page, sheets, pdf, notify }, ref) {
  const group = useRef<HTMLDivElement>(null);
  const latest = useRef(-1);
  const active = useRef<{ session: number; ink: string; design: LandscapeDesign; time: number; distance: number; ready: boolean; manual?: boolean; frame?: boolean }>();
  const [target, setTarget] = useState<{ session: number; sheet: number; count: number }>();
  const session = target?.session;
  const pages = target ? sheets.filter(sh => sh.n >= target.sheet && sh.n < target.sheet + target.count) : [];
  const sheet = pages[0];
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
        const count = m.design?.renderer === 'peaks' || m.design?.renderer === 'haze' ? 2 : 1;
        if (sheets.filter(sh => sh.n >= m.sheet && sh.n < m.sheet + count).length !== count || typeof m.ink !== 'string' || !m.ink.startsWith('data:image/png;base64,') || !usableDesign(m.design)) {
          active.current = undefined;
          setTarget(undefined);
          notify({ type: 'landscapeReady', page, session: m.session, ok: false });
          return;
        }
        active.current = { session: m.session, ink: m.ink, design: m.design, time: Math.min(m.design.clock.end, time), distance, ready: false };
        setTarget({ session: m.session, sheet: m.sheet, count });
      } else if (active.current?.session === m.session) {
        active.current.time = Math.min(active.current.design.clock.end, time);
        active.current.distance = distance;
        active.current.frame = m.frame;
        active.current.manual = m.manual;
      }
    },
    framing() {
      const scene = active.current, frame = scene?.frame && scene.design.clock.frame;
      if (sheet && frame && frame.top >= 0 && frame.top < frame.bottom && frame.bottom <= sheet.height)
        return [sheet.top + frame.top, sheet.top + frame.bottom];
    },
    ending(top) {
      // 故事的末句印在下一张纸上。让上一页底部的插图留在窗内。
      const last = pages.at(-1);
      return !!active.current?.ready && !!last && top >= last.top + last.height && top < last.top + last.height + 440;
    },
    begin(x, y, scale, parts) {
      const scene = active.current;
      const hit = pages.find(sh => y >= sh.top && y < sh.top + sh.height);
      if (!scene?.ready || !hit) return;
      const local = y - hit.top;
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
    const scene = active.current, root = group.current;
    if (session === undefined || scene?.session !== session || !root || !sheet) return;
    let frame = 0, last = -Infinity, away = 0;
    const visible = new Set<Element>();
    const canvases = Array.from(root.querySelectorAll<HTMLCanvasElement>('.bk-landscape'));
    const texts = root.querySelectorAll<HTMLCanvasElement>('.bk-landscape-text');
    const renders: RenderTask[] = [];
    let paints: Paint[] | undefined;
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
      if (!valid() || !paints || document.hidden || !visible.size) return;
      if (now - last >= 32) {
        last = now;
        try {
          for (const [i, paint] of paints.entries()) {
            if (!visible.has(canvases[i])) continue;
            paint(scene.time, (now - start) / 1000, scene.distance, !!scene.manual);
            canvases[i].style.visibility = texts[i].style.visibility = 'visible';
          }
        } catch { finish(true); return; }
        if (!scene.ready) {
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
      if (visible.size) frame = requestAnimationFrame(draw);
      // 转屏重排时有机会短暂移出视口；确实滚到了另一页再让孩子端收起环境声。
      else away = window.setTimeout(finish, 350);
    };
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      sync();
    });
    for (const cv of canvases) observer.observe(cv);
    document.addEventListener('visibilitychange', sync);
    const ink = new Image();
    ink.src = scene.ink;
    // 这份原书在第一段文字之前印插图，之后还可能叠有衬字白底。只印原字、拼音和页码，
    // 和课本一样不画批注。显式传入透明 context，直接传 canvas 时 pdf.js 会关闭 alpha。
    const print = async (sheet: BookSheet, i: number) => {
      const glyphs = texts[i];
      const [pg, { OPS }] = await Promise.all([pdf.getPage(sheet.n), loadLib()]);
      if (!valid()) return;
      const viewport = pg.getViewport({ scale: 2048 / pg.getViewport({ scale: 1 }).width });
      glyphs.width = Math.round(viewport.width);
      glyphs.height = Math.round(viewport.height);
      const ctx = glyphs.getContext('2d', { alpha: true });
      if (!ctx) throw new Error('canvas');
      let first = -1;
      const render = pg.render({ canvas: null, canvasContext: ctx, viewport, annotationMode: 0, background: 'transparent',
        operationsFilter: (i, ops) => {
          if (first < 0 && ops.fnArray[i] === OPS.beginText) first = i;
          // 井壁和云海的白底夹在课号、正文和注脚间。雾的次页仍需保留保护页码的衬底。
          if (ops.fnArray[i] === OPS.paintImageXObject && (scene.design.renderer === 'well' || scene.design.renderer === 'peaks')) return false;
          return first >= 0 && i >= first;
        },
      });
      renders.push(render);
      await render.promise;
      if (first < 0) throw new Error('text');
    };
    void Promise.all([ink.decode(), ...pages.map(print)]).then(() => {
      if (!valid()) return;
      paints = canvases.map((cv, i) => painter(cv, ink, scene.design, i));
      sync();
    }).catch(() => finish(true));
    return () => {
      observer.disconnect();
      for (const task of renders) task.cancel();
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
  return <div ref={group} key={session} style={{ display: 'contents' }} aria-hidden="true">{pages.map(sh => {
    const height = sh.h * sh.s;
    const style = { position: 'absolute', left: 0, top: sh.top, width: BOOK_W, height, pointerEvents: 'none', visibility: 'hidden',
      clipPath: 'inset(0 0 ' + Math.max(0, height - sh.height) + 'px 0)' } as const;
    return <Fragment key={sh.n}>
      <canvas className="bk-landscape" style={style} />
      <canvas className="bk-landscape-text" style={style} />
    </Fragment>;
  })}</div>;
});
