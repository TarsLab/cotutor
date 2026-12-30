/**
 * 把已校验的图元挂在本行。格号、SVG 引用和手势坐标只在本行解析。
 * 试做、听录音、裁图与手写区由宿主管理，不把这些对象交给程序。
 */
import { createElement, Fragment, useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import type { SheetEvent, SheetNode } from '../../schema/book-sheet-frame.ts';
import type { GridVoice } from './book-grid-voice.ts';

export function SheetListen({ zone, start, voice, disabled }: {
  zone: string; start: number; voice?: GridVoice; disabled: boolean;
}) {
  const [busy, set] = useState(false);
  useEffect(() => () => voice?.endNumber(), [voice]);
  return <div className="bk-math-options">
    {voice && <button type="button" disabled={disabled || busy} onClick={() => {
      set(true);
      void voice.listenNumber(zone, start).finally(() => set(false));
    }}>{busy ? '听一听…' : '听老师读数'}</button>}
    <small>也可以请家人照书读</small>
  </div>;
}

type Props = {
  prefix: string; ids: string[]; scratch: string; disabled: boolean; refs: Map<string, Element>;
  emit(event: SheetEvent): void;
  field(i: number): ReactNode;
  crop: ReactNode; trial: ReactNode; listen: ReactNode; draft(): ReactNode;
};
const handlers: Record<string, string> = {
  click: 'onClick', keydown: 'onKeyDown', change: 'onChange', blur: 'onBlur', pointerdown: 'onPointerDown',
  pointermove: 'onPointerMove', pointerup: 'onPointerUp', pointercancel: 'onPointerCancel', lostpointercapture: 'onLostPointerCapture',
};
function matrix(node: Element) {
  const m = node instanceof SVGGraphicsElement && node.getScreenCTM();
  if (m) return [m.a, m.b, m.c, m.d, m.e, m.f];
}
function eventFor(e: SyntheticEvent<Element>, target: string, type: string, props: Props, capture: boolean) {
  if (props.disabled) return;
  const el = e.currentTarget;
  const out: SheetEvent = { target, type };
  // 同时支持拖动和键盘激活的按钮，要能识别指针松开后紧跟的 click。
  if (type === 'click') out.detail = (e.nativeEvent as MouseEvent).detail;
  if (type === 'change' && (el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) out.value = el.value;
  if (type === 'keydown') {
    const key = e.nativeEvent as KeyboardEvent;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape', 'Backspace', 'Delete'].includes(key.key)) return;
    out.key = key.key; out.repeat = key.repeat;
    if (!(el instanceof HTMLInputElement)) e.preventDefault();
  }
  if (type.includes('pointer') || type === 'click') {
    const p = e.nativeEvent as PointerEvent;
    if (type === 'pointermove' && !p.buttons && !el.hasPointerCapture(p.pointerId)) return;
    const surface = !capture && type === 'pointerdown' && el instanceof SVGElement && el.ownerSVGElement || el;
    if (type === 'pointerdown' && (capture || surface !== el) && p.isPrimary && !p.button) {
      try { surface.setPointerCapture(p.pointerId); } catch { return; }
      if (el instanceof SVGElement) el.focus({ preventScroll: true });
    }
    const { left, top, width, height } = surface.getBoundingClientRect();
    const refs: Record<string, number[]> = Object.create(null);
    for (const [id, element] of props.refs) {
      const m = matrix(element);
      if (m) refs[id] = m;
    }
    Object.assign(out, { pointer: p.pointerId, x: p.clientX, y: p.clientY, button: p.button, primary: p.isPrimary,
      matrix: matrix(el), pointerType: p.pointerType, inside: e.target instanceof Element && e.target.hasAttribute('data-inside'), rect: [left, top, width, height], refs });
  }
  e.stopPropagation();
  props.emit(out);
}

export function sheetView(tree: SheetNode, props: Props) {
  const { prefix, refs } = props;
  function view(node: SheetNode | string, index: number): ReactNode {
    if (typeof node === 'string') return node;
    const { tag, attrs, events, ref } = node, key = node.key ?? index;
    if (tag === 'field' || tag === 'draft' || tag === 'crop' || tag === 'trial' || tag === 'listen')
      return <Fragment key={key}>{tag === 'field' ? props.field(node.index!) : tag === 'draft' ? props.draft() : props[tag]}</Fragment>;
    if (tag === 'fragment') return <Fragment key={key}>{node.children?.map(view)}</Fragment>;
    const values: Record<string, unknown> = { key };
    if (attrs) for (const k of Object.keys(attrs)) {
      const v = attrs[k];
      if (k === 'data-paper-cell' || k === 'data-cell') values[k] = v === '$note' ? props.scratch : props.ids[+String(v).slice(1)];
      else if (k === 'id') values.id = prefix + '-' + v;
      else if (typeof v === 'string' && v.startsWith('url(#')) values[k] = 'url(#' + prefix + '-' + v.slice(5);
      else values[k] = v;
    }
    if (tag === 'button' || tag === 'input') {
      values.type = tag === 'button' ? 'button' : 'range';
      values.disabled = props.disabled || !!values.disabled;
    }
    if (tag === 'select') values.disabled = props.disabled || !!values.disabled;
    if (ref) values.ref = (el: Element | null) => { if (el) refs.set(ref, el); else refs.delete(ref); };
    if (events) for (const type of Object.keys(events)) {
      const target = events[type];
      values[handlers[type]] = (e: SyntheticEvent<Element>) => eventFor(e, target, type, props, !!(events.pointermove || events.pointerup));
    }
    return createElement(tag, values, node.children?.map(view));
  }
  return view(tree, 0);
}
