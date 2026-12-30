/**
 * 数学答卷随手指浏览，白板只在选中原题的一空时浮起。原笔留在题面，浏览时不自动换格。
 * 视口和浮层各自测量，转屏或系统键盘收起后重算，不能在每次落笔时重新定位。
 */
import { useLayoutEffect, useRef, useState } from 'react';

/** 答卷点题号时留下的位置。讲解可以连续换组，收起仍回到求助的地方，原笔仍由课本保存。 */
export interface PaperPlace {
  cell: string;
  editing: boolean;
  top?: number;
  zoom?: string;
  correction?: string;
  retry?: string[];
}

type Bounds = { top: number; bottom: number };

/** 长表的列号悬在卷面上方。向上重选和转屏时不能把目标格放到列号下面。 */
function paperTop(view: HTMLElement, field: Element) {
  const head = field.closest('[data-paper-table]')?.querySelector(':scope > [data-paper-head]');
  const reserve = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().height : 0;
  return view.getBoundingClientRect().top + reserve;
}

/** 整行能放下时尽量保留图、算式和相邻空，长题只移动到能看清当前格的位置。 */
export function revealShift(view: Bounds, row: Bounds, field: Bounds, fromPencil = false) {
  const space = view.bottom - view.top;
  if (space <= 0) return 0;
  const fits = row.bottom - row.top <= space - 12;
  const box = fits ? row : field;
  const room = space - (box.bottom - box.top);
  const margin = Math.max(0, Math.min(14, room / 2));
  // 从页边铅笔直达附卷时，上方留四分之一看问句。高行优先保住整行或当前格。
  if (fromPencil && fits) return Math.round(row.top - view.top - Math.min(space / 4, room - margin));
  if (box.bottom + margin > view.bottom) return Math.ceil(box.bottom + margin - view.bottom);
  if (box.top - margin < view.top) return Math.floor(box.top - margin - view.top);
  return 0;
}

/** 白板挡住题面时，题面只看得见白板上沿以上。横着拿手机时语文的白板在旁边，不挡 */
function covers(desk: Element | null | undefined, view: HTMLElement) {
  if (!desk) return false;
  const v = view.getBoundingClientRect(), d = desk.getBoundingClientRect();
  return d.left < v.right - 1 && d.right > v.left + 1;
}
const paperFloor = (view: HTMLElement, desk?: Element | null) => covers(desk, view) ? desk!.getBoundingClientRect().top : view.getBoundingClientRect().bottom;

export function usePaperDesk(start: string | undefined, busy: () => boolean, dismiss: () => void, top?: number) {
  const question = useRef<HTMLDivElement>(null);
  const [zoom, open] = useState(start);
  const savedTop = useRef(top);
  const gesture = useRef<{ id: number; x: number; y: number; top: number }>();
  const current = useRef(busy);
  current.current = busy;
  const close = () => open(undefined);
  const reveal = (id: string, fromPencil = false) => {
    const view = question.current;
    const field = view?.querySelector<HTMLElement>('[data-cell="' + CSS.escape(id) + '"],[data-paper-cell="' + CSS.escape(id) + '"]');
    if (!view || !field) return;
    const box = field.getBoundingClientRect();
    const row = field.closest('.bk-paper-row')?.getBoundingClientRect();
    const top = paperTop(view, field);
    const desk = view.parentElement?.querySelector('.bk-blank-desk');
    const dy = revealShift({ top, bottom: paperFloor(view, desk) }, row ?? box, box, fromPencil);
    if (dy) view.scrollTop += dy;
  };
  useLayoutEffect(() => {
    const view = question.current!;
    const restore = () => {
      if (savedTop.current === undefined) return;
      view.scrollTop = savedTop.current;
      savedTop.current = undefined;
    };
    if (!zoom) return restore();
    const desk = view.parentElement!.querySelector<HTMLElement>('.bk-blank-desk');
    if (!desk) return;
    const measure = () => {
      if (covers(desk, view)) view.style.setProperty('--tail', Math.ceil(desk.getBoundingClientRect().height + 20) + 'px');
      else view.style.removeProperty('--tail');
      // 最后一格可能在白板撑开的卷尾，先量出这段留白才能回到原位。
      restore();
      if (!current.current()) reveal(zoom);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    observer.observe(desk);
    // 惯性滚动只在停稳后收笔；手指划过其他空时绝不改变正在写的答案。
    let timer: number;
    const scroll = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (current.current()) return;
        const field = view.querySelector('.bk-blank-target[aria-pressed=true]');
        if (!field) return;
        const box = field.getBoundingClientRect();
        if (box.bottom <= paperTop(view, field) || box.top >= paperFloor(view, desk)) close();
      }, 180);
    };
    view.addEventListener('scroll', scroll);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      view.removeEventListener('scroll', scroll);
      view.style.removeProperty('--tail');
    };
  }, [zoom]);

  const handlers: React.HTMLAttributes<HTMLDivElement> = {
    onPointerDownCapture(e) {
      gesture.current = undefined;
      if (e.pointerType === 'pen' || !e.isPrimary || e.button !== 0 || busy() ||
          (e.target as Element).closest('button,input,.bk-blank-desk,[data-paper-ink],.bk-paper-confirm')) return;
      gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, top: question.current!.scrollTop };
    },
    onPointerMoveCapture(e) {
      const p = gesture.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) gesture.current = undefined;
    },
    onPointerCancelCapture() { gesture.current = undefined; },
    onPointerUpCapture(e) {
      const p = gesture.current;
      gesture.current = undefined;
      if (!p || p.id !== e.pointerId || Math.abs(question.current!.scrollTop - p.top) > 3 ||
          Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8 || busy()) return;
      close();
      dismiss();
    },
    onFocusCapture(e) { if (e.target instanceof HTMLInputElement && e.target.type !== 'range') close(); },
    onKeyDown(e) { if (e.key === 'Escape' && !busy()) { close(); dismiss(); } },
  };
  return { zoom, question, handlers, close, reveal, open };
}
