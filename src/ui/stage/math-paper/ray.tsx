/**
 * 宿主的射线格。尺面只给起始方向，孩子自己在刻度上标点、连边。拖动层不进交卷图，
 * 标点和连边分别写回原格，重开只按原笔还原，撤销栈不跨卷保存。
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { BookInk } from '../../../schema/index.ts';
import type { RaySlot, RayView } from '../../../schema/book-answer.ts';
import { polar } from '../../../schema/book-math-angle.ts';
import { degrees, rayBase, rayInk, readRay } from '../../../schema/book-math-protractor.ts';
import { capturePencil, usePencilCancel } from '../pencil.tsx';
import { Numbers, Scale } from '../book-math-scale.tsx';
import { rayBox, rayCenter, rayLength, rayTick } from './ray-layout.ts';

type Ink = BookInk['ink'];
type Pen = PointerEvent<SVGSVGElement>;
interface Props {
  id: string; slot: RaySlot; view: RayView; ink: Ink;
  disabled: boolean; edit?(): void;
  change(ink: Ink): void;
}

export const complete = (ink: Ink) => !!readRay(ink)?.joined;

const origin: [number, number] = [0, 0];
const scale = { x: 0, y: 0, r: 250, base: 0 };
const line = (angle: number) => 'M0 0L' + polar(origin, rayLength, angle).join(' ');

function dialLabel(start: number, clockwise: boolean) {
  const side = start === 0 ? '右边' : start === 180 ? '左边' : start === 90 ? '上方' : start === 270 ? '下方' : '倾斜起始边';
  return '从' + side + '的零刻度起' + (clockwise ? '顺时针' : '逆时针') + '画角';
}

function Dot({ direction, preview }: { direction: number; preview?: boolean }) {
  const [x, y] = polar(origin, 250, direction);
  return <circle data-paper-nav={preview} cx={x} cy={y} r={preview ? 12 : 8}
    fill={preview ? '#157366' : '#bd4a19'} stroke="white" strokeWidth="2"/>;
}

export function Control({ id, slot, view, ink, disabled, edit, change }: Props) {
  // 屏幕、原笔用绝对方向。标点、微调和两圈读数只在尺内的 0..180 之间移动。
  const base = rayBase(slot.start, view.clockwise);
  const ray = readRay(ink), position = ray && degrees(ray.direction - base);
  const dial = useRef<SVGGElement>(null);
  const tick = (e: Pen) => {
    const matrix = dial.current?.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    return rayTick(x, y);
  };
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
  }, [id, blocked, base, position, ray?.joined]);

  const write = (next?: number, joined = false) => {
    if (blocked || held.current || (next === position && joined === !!ray?.joined)) return;
    remember(old => [...old, ink]);
    change(next === undefined ? [] : rayInk(degrees(base + next), joined));
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    if (blocked) return;
    if (e.key === 'Escape') cancel();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const next = position === undefined ? 90 : position + (e.key === 'ArrowLeft' ? 1 : -1);
      if (next >= 0 && next <= 180) write(next);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) write(position ?? 90, !!ray);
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
    data-direction={ray?.direction} data-joined={ray?.joined} data-preview={preview === undefined ? undefined : degrees(base + preview)}>
    {!edit && <div data-paper-nav>{message}</div>}
    <svg viewBox={rayBox(base).join(' ')} data-base={base} className="bk-meter-dial" data-cell={id} data-paper-ink=""
      tabIndex={blocked ? -1 : 0} onKeyDown={key} onBlur={cancel}
      style={blocked ? { touchAction: 'pan-y', cursor: 'default' } : undefined}
      aria-label={dialLabel(slot.start, view.clockwise)}
      onPointerDown={down} onPointerMove={e => { if (held.current?.pointer === e.pointerId) show(tick(e)); }}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <g ref={dial} data-ray-scale="" transform={'translate(' + rayCenter.join(' ') + ') rotate(' + -base + ')'}>
        <Scale {...scale}/>
        <path d={line(view.clockwise ? 180 : 0)} stroke="#163e51" strokeWidth="5" strokeLinecap="round"/>
        {ray?.joined && position !== undefined && <path d={line(position)} stroke="#bd4a19" strokeWidth="4" strokeLinecap="round"/>}
        <Numbers {...scale} dialRotation={base}/>
        <circle r="5" fill="#163e51"/>
        {position !== undefined && <Dot direction={position}/>}
        {preview !== undefined && <Dot direction={preview} preview/>}
      </g>
    </svg>
    {position !== undefined && !ray?.joined && <div data-paper-nav aria-live="polite">
      内圈 {position}°　外圈 {180 - position}°
    </div>}
    <div className="bk-math-options" data-paper-nav>
      {edit ? <button type="button" disabled={disabled} onClick={edit}>改画</button> : <>
        {position === undefined ? <button type="button" disabled={disabled} onClick={() => write(90)}>从中间选点</button>
          : [1, -1].map(step => <button key={step} type="button"
            aria-label={base ? (step > 0 ? '逆时针一小格' : '顺时针一小格') : (step > 0 ? '往左一小格' : '往右一小格')}
            disabled={disabled || position + step < 0 || position + step > 180}
            onClick={() => write(position + step)}>{base ? (step > 0 ? '↺' : '↻') : (step > 0 ? '←' : '→')} 1°</button>)}
        <button type="button" className="bk-meter-join" disabled={disabled || !ray || ray.joined}
          onClick={() => write(position, true)}>连到顶点</button>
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
