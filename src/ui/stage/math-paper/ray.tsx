/**
 * 宿主的射线格。尺面只给起始方向，孩子自己在刻度上标点、连边。拖动层不进交卷图，
 * 标点和连边分别写回原格，重开只按原笔还原，撤销栈不跨卷保存。
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { BookInk } from '../../../schema/index.ts';
import type { RaySlot, RayView } from '../../../schema/book-answer.ts';
import { polar } from '../../../schema/book-math-angle.ts';
import { bearing, rayInk, readRay } from '../../../schema/book-math-protractor.ts';
import { capturePencil, usePencilCancel } from '../pencil.tsx';
import { Numbers, Scale } from '../book-math-scale.tsx';

type Ink = BookInk['ink'];
type Pen = PointerEvent<SVGSVGElement>;
interface Props {
  id: string; slot: RaySlot; view: RayView; ink: Ink;
  disabled: boolean; edit?(): void;
  change(ink: Ink): void;
}

export const complete = (ink: Ink) => !!readRay(ink)?.joined;

const center: [number, number] = [290, 285];
const scale = { x: center[0], y: center[1], r: 250, base: 0 };
const line = (degrees: number) => 'M' + center.join(' ') + 'L' + polar(center, 273, degrees).join(' ');

// 用实际尺面坐标取整。零线两端留少许触摸余量，点顶点或尺外留白都不改笔。
function tick(e: Pen) {
  const matrix = e.currentTarget.getScreenCTM();
  if (!matrix) return;
  const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
  const distance = Math.hypot(x - center[0], y - center[1]);
  if (!(distance >= 50 && distance <= 278 && y <= center[1] + 15)) return;
  return bearing(center, [x, Math.min(y, center[1])]);
}

function Dot({ direction, preview }: { direction: number; preview?: boolean }) {
  const [x, y] = polar(center, 250, direction);
  return <circle data-paper-nav={preview} cx={x} cy={y} r={preview ? 12 : 8}
    fill={preview ? '#157366' : '#bd4a19'} stroke="white" strokeWidth="2"/>;
}

export function Control({ id, slot, view, ink, disabled, edit, change }: Props) {
  const ray = readRay(ink), direction = ray?.direction;
  const blocked = disabled || !!edit;
  const [history, remember] = useState<Ink[]>([]);
  const [preview, show] = useState<number>();
  const held = useRef<{ pointer: number; surface: SVGSVGElement }>();
  const cancel = () => { held.current = undefined; show(undefined); };
  usePencilCancel(held, cancel);
  useLayoutEffect(() => {
    cancel();
    window.addEventListener('resize', cancel);
    return () => window.removeEventListener('resize', cancel);
  }, [id, blocked, direction, ray?.joined]);

  const write = (next?: number, joined = false) => {
    if (blocked || held.current || (next === direction && joined === !!ray?.joined)) return;
    remember(old => [...old, ink]);
    change(next === undefined ? [] : rayInk(next, joined));
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    if (blocked) return;
    if (e.key === 'Escape') cancel();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const next = direction === undefined ? 90 : direction + (e.key === 'ArrowLeft' ? 1 : -1);
      if (next >= 0 && next <= 180) write(next);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) write(direction ?? 90, !!ray);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const down = (e: Pen) => {
    if (blocked || held.current || !e.isPrimary || e.button !== 0) return;
    const angle = tick(e);
    if (angle === undefined) return;
    capturePencil(e);
    e.currentTarget.focus({ preventScroll: true });
    held.current = { pointer: e.pointerId, surface: e.currentTarget };
    show(angle);
  };
  const end = (e: Pen) => {
    if (held.current?.pointer !== e.pointerId) return;
    cancel();
    const angle = e.type === 'pointerup' ? tick(e) : undefined;
    if (angle !== undefined) write(angle);
  };
  const message = !ray ? '在刻度上点一点，也可以拖动选点' : !ray.joined ? '调好位置，再连到顶点' : '再点刻度可以改画';
  return <div className="bk-meter bk-ray" data-paper-cell={id} role="group" aria-label={slot.label}
    data-direction={direction} data-joined={ray?.joined} data-preview={preview}>
    {!edit && <div data-paper-nav>{message}</div>}
    <svg viewBox="0 0 580 315" className="bk-meter-dial" data-cell={id} data-paper-ink=""
      tabIndex={blocked ? -1 : 0} onKeyDown={key} onBlur={cancel}
      style={blocked ? { touchAction: 'pan-y', cursor: 'default' } : undefined}
      aria-label={view.clockwise ? '从左边的零刻度起顺时针画角' : '从右边的零刻度起逆时针画角'}
      onPointerDown={down} onPointerMove={e => { if (held.current?.pointer === e.pointerId) show(tick(e)); }}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <Scale {...scale}/>
      <path d={line(slot.start)} stroke="#163e51" strokeWidth="5" strokeLinecap="round"/>
      {ray?.joined && <path d={line(ray.direction)} stroke="#bd4a19" strokeWidth="4" strokeLinecap="round"/>}
      <Numbers {...scale}/>
      <circle cx={center[0]} cy={center[1]} r="5" fill="#163e51"/>
      {ray && <Dot direction={ray.direction}/>}
      {preview !== undefined && <Dot direction={preview} preview/>}
    </svg>
    {ray && !ray.joined && <div data-paper-nav aria-live="polite">
      内圈 {ray.direction}°　外圈 {180 - ray.direction}°
    </div>}
    <div className="bk-math-options" data-paper-nav>
      {edit ? <button type="button" disabled={disabled} onClick={edit}>改画</button> : <>
        {direction === undefined ? <button type="button" disabled={disabled} onClick={() => write(90)}>从中间选点</button>
          : [1, -1].map(step => <button key={step} type="button" aria-label={step > 0 ? '往左一小格' : '往右一小格'}
            disabled={disabled || direction + step < 0 || direction + step > 180}
            onClick={() => write(direction + step)}>{step > 0 ? '←' : '→'} 1°</button>)}
        <button type="button" className="bk-meter-join" disabled={disabled || !ray || ray.joined}
          onClick={() => write(direction, true)}>连到顶点</button>
        <button type="button" disabled={disabled || !history.length} onClick={() => {
          if (held.current) return;
          change(history[history.length - 1]);
          remember(old => old.slice(0, -1));
        }}>撤销</button>
        <button type="button" disabled={disabled || !ray} onClick={() => write()}>重画</button>
      </>}
    </div>
  </div>;
}
