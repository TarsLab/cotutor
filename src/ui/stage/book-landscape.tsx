/**
 * 孩子课本的《望庐山瀑布》插画层。贴在 PDF 高清画布和标记之间，不接收指针，横滑由书页判定。
 * 每次只装一张原画，朗读进度和远近留在这一层，更新时不重排整本书。
 */
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { BOOK_W, type BookSheet, type ReadPart } from '../../chalk/index.ts';
import type { LandscapeEvent, LandscapeFrame } from './protocol.ts';
import { createLandscapePainter } from './lushan-background.ts';

export interface LandscapeHandle {
  update(frame: LandscapeFrame): void;
  begin(x: number, y: number, scale: number, parts: ReadPart[]): ((dx: number) => void) | undefined;
}

interface Props {
  page: string;
  sheet: BookSheet & { h: number };
  notify(event: LandscapeEvent): void;
}

export const BookLandscape = forwardRef<LandscapeHandle, Props>(function BookLandscape({ page, sheet, notify }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(-1);
  const active = useRef<{ session: number; ink: string; time: number; distance: number; ready: boolean }>();
  const [session, setSession] = useState<number>();
  useImperativeHandle(ref, () => ({
    update(m) {
      if (m.page !== page || !Number.isSafeInteger(m.session) || m.session < latest.current) return;
      if (m.off) {
        latest.current = m.session;
        active.current = undefined;
        setSession(undefined);
        return;
      }
      if (!Number.isFinite(m.distance) || !Number.isFinite(m.time)) return;
      const distance = Math.min(1, Math.max(0, m.distance)), time = Math.min(18, Math.max(0, m.time));
      if (m.session > latest.current && m.ink?.startsWith('data:image/png;base64,')) {
        latest.current = m.session;
        active.current = { session: m.session, ink: m.ink, time, distance, ready: false };
        setSession(m.session);
      } else if (active.current?.session === m.session) {
        active.current.time = time;
        active.current.distance = distance;
      }
    },
    begin(x, y, scale, parts) {
      const scene = active.current, local = y - sheet.top;
      if (!scene?.ready || x < 48 || x > BOOK_W - 48 || local < 65 || local > 1300) return;
      // 页宽 1000。给中间整列题名、作者、诗句和拼音留出空隙，另避开分块包中实际的点读框。
      if (x >= 295 && x <= 695 && local >= 240 && local <= 825) return;
      if (parts.some(p => p.says.some(rows => rows.some(([l, t, r, b]) => x >= l - 10 && x <= r + 10 && y >= t - 10 && y <= b + 10)))) return;
      const start = scene.distance;
      return dx => {
        if (active.current !== scene) return;
        const distance = Math.min(1, Math.max(0, start + dx / (BOOK_W * scale * 0.42)));
        if (distance === scene.distance) return;
        scene.distance = distance;
        notify({ type: 'landscapeSlide', page, session: scene.session, distance });
      };
    },
  }));

  useLayoutEffect(() => {
    const scene = active.current, cv = canvas.current;
    if (session === undefined || scene?.session !== session || !cv) return;
    let frame = 0, last = -Infinity, away = 0, visible = false;
    let paint: ReturnType<typeof createLandscapePainter> | undefined;
    const start = performance.now();
    const valid = () => active.current === scene;
    const finish = (error = false) => {
      if (!valid()) return;
      active.current = undefined;
      setSession(undefined);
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
    void ink.decode().then(() => {
      if (!valid()) return;
      paint = createLandscapePainter(cv, ink);
      sync();
    }).catch(() => finish(true));
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.clearTimeout(away);
      cancelAnimationFrame(frame);
      if (valid()) {
        active.current = undefined;
        notify({ type: 'landscapeOff', page, session });
      }
    };
  }, [session, page, notify]);

  if (session === undefined) return null;
  // 插画按未裁底的整页定位。和 PDF 在同一处裁去页底，不能把整幅图压进剩下的高度。
  const height = sheet.h * sheet.s;
  return <canvas key={session} className="bk-landscape" aria-hidden="true" ref={canvas}
    style={{ position: 'absolute', left: 0, top: sheet.top, width: BOOK_W, height, pointerEvents: 'none',
      clipPath: 'inset(0 0 ' + Math.max(0, height - sheet.height) + 'px 0)' }} />;
});
