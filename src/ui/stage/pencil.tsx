/**
 * 原书和答卷共用的笔。工具只跟着眼前的纸，抬笔前固定本次操作，切纸或擦完自动回笔。
 * 纸面负责坐标和落盘，笔尖在视口内独立移动，不跟着纸张缩放或触发整页重绘。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { ERASER_RADIUS } from './pencil-stroke.ts';
import './pencil.css';

export function usePencil(scope: string | undefined, busy: () => boolean) {
  const [selected, select] = useState<string>();
  const tip = useRef<HTMLDivElement>();
  const erasing = !!scope && selected === scope;
  const write = () => select(undefined);
  const lift = () => {
    tip.current?.remove();
    tip.current = undefined;
  };
  useLayoutEffect(() => {
    write();
    return lift;
  }, [scope]);
  const point = (e: React.PointerEvent) => {
    if (!tip.current) {
      const el = document.createElement('div');
      el.className = 'ct-pencil-tip';
      el.style.width = el.style.height = ERASER_RADIUS * 2 + 'px';
      el.setAttribute('aria-hidden', 'true');
      document.body.append(el);
      tip.current = el;
    }
    tip.current.style.transform = `translate(${e.clientX - ERASER_RADIUS}px,${e.clientY - ERASER_RADIUS}px)`;
  };
  return { available: !!scope, erasing, write, point, lift,
    toggle() { if (!busy()) select(erasing ? undefined : scope); } };
}

export type Pencil = ReturnType<typeof usePencil>;

export function PencilButton({ pencil, disabled }: { pencil: Pencil; disabled?: boolean }) {
  return pencil.available ? <button type="button" className="bk-page-erase ct-pencil-button" disabled={disabled}
    aria-label="橡皮擦" aria-pressed={pencil.erasing} onClick={pencil.toggle}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M9 20 3 14a2 2 0 0 1 0-3l8-8a2 2 0 0 1 3 0l7 7a2 2 0 0 1 0 3l-7 7H9ZM7 7l10 10M9 20h12"/>
      {pencil.erasing && <path d="m7 7 10 10-3 3H9l-6-6a2 2 0 0 1 0-3Z" fill="currentColor"/>}
    </svg>
    橡皮擦
  </button> : null;
}

// 让笔尖划过相邻按钮时仍然归起笔区域。
export function capturePencil(e: React.PointerEvent) {
  e.preventDefault();
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 系统未授予捕获时由窗外抬笔兜底。 */ }
}

export function usePencilCancel(active: React.RefObject<{ pointer: number; surface: Element } | undefined | null>, cancel: () => void) {
  const latest = useRef(cancel);
  latest.current = cancel;
  useLayoutEffect(() => {
    const stop = () => latest.current();
    const outside = (e: PointerEvent) => {
      const p = active.current;
      if (p?.pointer === e.pointerId && !e.composedPath().includes(p.surface)) stop();
    };
    const hidden = () => { if (document.hidden) stop(); };
    window.addEventListener('pointerup', outside, true);
    window.addEventListener('pointercancel', outside, true);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pointerup', outside, true);
      window.removeEventListener('pointercancel', outside, true);
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [active]);
}
