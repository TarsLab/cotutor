/**
 * 随书换乘面板给孩子点选、拖动和用数字键上车。按钮覆盖在画好的舱、车上，转屏仍与图对应。
 * 选舱只是本次操作的起点，只有真的换乘、添车和下车才记入课状态。
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { rideLeft } from '../../chalk/kit/book-cut.ts';
import type { BookCutAction } from '../../schema/index.ts';
import { W, H, cabins, cars, drawRide, queue, waiting, type Tool, type Pose, type Box } from './book-ride-draw.ts';

type Props = { tool: Tool; pose: Pose; onAction: (action: BookCutAction) => void };

export function RideControls({ tool, pose, onAction }: Props) {
  return <>
    <button type="button" className="bk-ride-gather" disabled={pose.gathered || !rideLeft(tool, pose).some(Boolean)}
      onClick={() => onAction({ op: 'gather' })}>一起下车</button>
    <button type="button" className="bk-ride-add" disabled={pose.cars.length >= 10}
      onClick={() => onAction({ op: 'car' })}>添辆车</button>
  </>;
}

function position(b: Box) {
  return { left: b.x / W * 100 + '%', top: b.y / H * 100 + '%', width: b.w / W * 100 + '%', height: b.h / H * 100 + '%' };
}

export function RideCanvas({ tool, pose, readonly, onAction }: Props & { readonly?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; source: number; x: number; y: number }>();
  const [chosen, choose] = useState<number>();
  const left = rideLeft(tool, pose), available = left.findIndex(n => n > 0);
  const targets = cars(pose.cars.length), packed = pose.cars.map(c => c.join(',')).join('|');
  const source = !pose.gathered && chosen !== undefined && left[chosen] ? chosen : available;

  function paint() {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) drawRide(ctx, tool, pose, 0, 0, W);
  }
  useLayoutEffect(() => {
    drag.current = undefined;
    if (pose.gathered || packed === '' || (chosen !== undefined && !left[chosen])) choose(undefined);
    paint();
  }, [tool.cabins, tool.each, tool.seats, pose.gathered, packed, readonly]);

  function select(i: number) {
    if (!readonly && !pose.gathered && left[i]) choose(chosen === i ? undefined : i);
  }
  function board(car: number, cabin = source) {
    if (readonly || !left[cabin] || !pose.cars[car] || pose.cars[car].length >= tool.seats) return;
    onAction({ op: 'ride', cabin, car });
  }
  function key(e: KeyboardEvent) {
    if (readonly || drag.current || e.altKey || e.ctrlKey || e.metaKey) return;
    const digit = /^(Digit|Numpad)[0-9]$/.test(e.code) ? e.code.slice(-1) : e.key;
    if (/^[0-9]$/.test(digit)) {
      const i = (Number(digit) || 10) - 1;
      if (e.shiftKey) select(i);
      else board(i);
    } else if (e.key === 'Escape') choose(undefined);
    else if ((e.key === '+' || e.key === '=') && pose.cars.length < 10) onAction({ op: 'car' });
    else return;
    e.preventDefault();
  }

  function point(e: PointerEvent) {
    const b = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - b.left) * W / b.width, y: (e.clientY - b.top) * H / b.height };
  }
  function down(e: PointerEvent, index?: number) {
    if (readonly || drag.current || e.button !== 0) return;
    if (index === undefined) {
      const { x, y } = point(e);
      index = queue(left).find(p => Math.abs(p.x - x) <= p.size / 2 && Math.abs(p.y - y) <= p.size / 2)?.source;
    }
    if (index === undefined || !left[index]) return;
    drag.current = { id: e.pointerId, source: index, x: e.clientX, y: e.clientY };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
  }
  function cancel(e: PointerEvent) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = undefined;
    paint();
  }
  function follow(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const { x, y } = point(e);
    const car = targets.findIndex(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    const tap = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9;
    if (e.type === 'pointerup') {
      cancel(e);
      if (tap) select(d.source);
      else if (car >= 0) board(car, d.source);
    } else {
      const ctx = canvas.current?.getContext('2d');
      if (ctx) drawRide(ctx, tool, pose, 0, 0, W, tap ? undefined : { source: d.source, x, y });
    }
  }

  return <div className="bk-math-board" onKeyDown={key} onPointerMove={follow} onPointerUp={follow}
    onPointerCancel={cancel} onLostPointerCapture={cancel}>
    <canvas className="bk-cut-grid" ref={canvas} width={W} height={H} tabIndex={readonly ? -1 : 0}
      data-mode="ride" data-cars={packed} data-gathered={pose.gathered}
      aria-label={readonly ? '换乘' : '按数字键选车，0 是第十辆。按住 Shift 和数字键选轿厢，加号添车。'} />
    {!readonly && <>
      {pose.gathered ? <div className="bk-ride-wait" style={position(waiting)} onPointerDown={e => down(e)} /> :
        cabins(tool.cabins).map((b, i) => <button type="button" key={i} className="bk-ride-cabin" data-cabin={i}
          style={position(b)} aria-label={'选第' + (i + 1) + '个轿厢'} aria-pressed={chosen === i} disabled={!left[i]}
          onPointerDown={e => down(e, i)} onClick={e => { if (!e.detail) select(i); }} />)}
      {targets.map((b, i) => <button type="button" key={i} className="bk-ride-car" data-car={i}
        style={position(b)} aria-label={'坐第' + (i + 1) + '辆车'} disabled={available < 0 || pose.cars[i].length >= tool.seats}
        onClick={() => board(i)} />)}
    </>}
  </div>;
}
