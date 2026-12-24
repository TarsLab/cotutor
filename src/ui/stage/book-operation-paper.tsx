/**
 * 操作答卷只在完成一次动作后交给原书保存，手势预览、临时拖动和取消都不改变原笔。
 * 画线接受从任一端起笔，算式卡既能直接点入空位也能拖动换位。纸面外仍可上下滚动。
 */
import { useRef, useState } from 'react';
import { cardInk, cutInk, readCard, readCuts, type Cut, type Operation, type OperationInk } from '../../schema/book-operations.ts';
import { capturePencil, usePencilCancel, type Pencil } from './pencil.tsx';
import { eraseStrokes, type PencilPoint } from './pencil-stroke.ts';
import './book-operation-paper.css';

type Props = {
  ids: string[]; pencil: Pencil; blocked: boolean; active: string; correction?: string;
  at(id: string): OperationInk; save(id: string, strokes: OperationInk): void; select(id: string): void;
};
type Grid = Extract<Operation, { kind: 'partition' }>;
type Point = [number, number];
type BoardPointer = React.PointerEvent<HTMLDivElement>;

// 点在边线上，手指稍偏到纸外也要能起笔。外层接管手势，坐标仍按内层原框换算。
function bounds(surface: HTMLDivElement) {
  return surface.querySelector('svg')!.getBoundingClientRect();
}

function boardPoint(grid: Grid, e: BoardPointer): Point {
  const rect = bounds(e.currentTarget);
  const snap = (v: number, n: number) => Math.max(0, Math.min(n, Math.round(v * n)));
  return [snap((e.clientX - rect.left) / rect.width, grid.cols), snap((e.clientY - rect.top) / rect.height, grid.rows)];
}

function segment([x, y]: Point, [u, v]: Point, grid: Grid): Cut | undefined {
  if (Math.abs(u - x) > Math.abs(v - y)) {
    if (y > 0 && y < grid.rows) return [Math.min(x, u), y, Math.max(x, u), y];
  } else if (y !== v && x > 0 && x < grid.cols) return [x, Math.min(y, v), x, Math.max(y, v)];
}

function Partition({ ids, pencil, blocked, correction, at, save, grid, parts }: Props & { grid: Grid; parts: readonly number[] }) {
  const [preview, show] = useState<{ id: string; strokes: OperationInk }>();
  const pen = useRef<{ pointer: number; surface: HTMLDivElement; id: string; start: Point; ink: OperationInk;
    next: OperationInk; previous?: PencilPoint; erasing: boolean }>();
  const cancel = () => { pen.current = undefined; show(undefined); pencil.lift(); };
  usePencilCancel(pen, cancel);
  const move = (e: BoardPointer) => {
    const p = pen.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (p.erasing) {
      pencil.point(e);
      const { left, top, width, height } = bounds(p.surface);
      const point = { x: (e.clientX - left) * 1000 / width, y: (e.clientY - top) * 1000 / height,
        sx: width / 1000, sy: height / 1000 };
      p.next = eraseStrokes(p.next, point, p.previous);
      p.previous = point;
    } else {
      const cut = segment(p.start, boardPoint(grid, e), grid);
      const cuts = readCuts(p.ink, grid);
      p.next = cut && !cuts.some(c => c.join() === cut.join()) ? cutInk([...cuts, cut], grid) : p.ink;
    }
    show({ id: p.id, strokes: p.next });
  };
  const start = (e: BoardPointer, id: string) => {
    if (blocked || e.button !== 0 || (pen.current && e.pointerType !== 'pen')) return;
    capturePencil(e);
    const ink = at(id);
    pen.current = { pointer: e.pointerId, surface: e.currentTarget, start: boardPoint(grid, e), id,
      erasing: pencil.erasing, ink, next: ink };
    move(e);
  };
  const finish = (e: BoardPointer) => {
    const p = pen.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (!blocked && e.type === 'pointerup') {
      move(e);
      if (p.ink !== p.next) save(p.id, p.next);
    }
    cancel();
  };
  const { cols, rows } = grid;
  const points = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => [i % (cols + 1), Math.floor(i / (cols + 1))]);
  return <div className="bk-cut-boards" style={{ '--boards': Math.min(parts.length, 3) } as React.CSSProperties}>
    {ids.map((id, i) => {
      const label = '平均分成 ' + parts[i] + ' 个';
      return <div className="bk-paper-row" key={id} data-group={i} data-focus={correction === id}>
        <div className="bk-cut-surface" data-paper-ink="" onPointerDown={e => start(e, id)}
          onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
          <svg viewBox={'0 0 ' + cols * 100 + ' ' + rows * 100} data-cell={id} aria-label={label}>
            <rect width={cols * 100} height={rows * 100} stroke="#2089af" strokeWidth={3} fill="#ffffff"/>
            {points.map(([x, y]) => {
              const outer = x === 0 || x === cols || y === 0 || y === rows;
              const r = outer ? 6 : 4;
              return <rect key={x + '-' + y} x={x * 100 - r} y={y * 100 - r} width={r * 2} height={r * 2} rx={r}
                fill={outer ? '#1089b1' : '#cbdfe5'}/>;
            })}
            {readCuts(preview?.id === id ? preview.strokes : at(id), grid).map(([x, y, u, v], j) =>
              <path key={j} d={`M${100 * x} ${100 * y}L${100 * u} ${100 * v}`} stroke="#144e91" strokeWidth={6} strokeLinecap="round"/>)}
          </svg>
        </div>
        <span>{label}</span>
      </div>;
    })}
  </div>;
}

function Order({ ids, pencil, blocked, active, correction, at, save, select, cards, direction }: Props & Pick<Extract<Operation, { kind: 'order' }>, 'cards' | 'direction'>) {
  type Pointer = React.PointerEvent<HTMLButtonElement>;
  const [ghost, show] = useState<{ x: number; y: number; card: number; target: number }>();
  const drag = useRef<{ pointer: number; surface: HTMLButtonElement; x: number; y: number; card: number; from: number }>();
  const cancel = () => { drag.current = undefined; show(undefined); pencil.lift(); };
  usePencilCancel(drag, cancel);
  const placed = ids.map(id => readCard(at(id), cards));
  const next = placed[ids.indexOf(active)] < 0 ? ids.indexOf(active) : placed.indexOf(-1);
  const place = (card: number, from: number, to: number) => {
    if (blocked || to === from) return;
    if (from >= 0) save(ids[from], to >= 0 ? cardInk(placed[to], cards) : []);
    if (to >= 0) save(ids[to], cardInk(card, cards));
    const empty = placed.findIndex((value, i) => i !== to && (i === from ? to < 0 || placed[to] < 0 : value < 0));
    if (empty >= 0) select(ids[empty]);
  };
  const tap = (card: number, from: number) => {
    if (blocked) return;
    if (card < 0) { if (!pencil.erasing) select(ids[from]); }
    else if (from >= 0) place(card, from, -1);
    else if (!pencil.erasing && next >= 0) place(card, -1, next);
  };
  const down = (e: Pointer, card: number, from: number) => {
    if (blocked || e.button !== 0 || drag.current) return;
    capturePencil(e);
    drag.current = { pointer: e.pointerId, surface: e.currentTarget, card, from, x: e.clientX, y: e.clientY };
  };
  const target = (e: Pointer) => {
    const node = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-slot]');
    return node ? Number(node.dataset.slot) : -1;
  };
  const moved = (e: Pointer) => !!drag.current && Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) > 8;
  const move = (e: Pointer) => {
    const p = drag.current;
    if (!p || e.pointerId !== p.pointer || p.card < 0) return;
    if (pencil.erasing) pencil.point(e);
    else if (moved(e)) show({ x: e.clientX, y: e.clientY, card: p.card, target: target(e) });
  };
  const finish = (e: Pointer) => {
    const p = drag.current;
    if (!p || e.pointerId !== p.pointer) return;
    if (!blocked && e.type === 'pointerup') {
      if (!moved(e) || pencil.erasing) tap(p.card, p.from);
      else if (p.card >= 0 && target(e) >= 0) place(p.card, p.from, target(e));
    }
    cancel();
  };
  const events = (card: number, from: number) => ({
    onPointerDown: (e: Pointer) => down(e, card, from), onPointerMove: move, onPointerUp: finish,
    onPointerCancel: finish, onLostPointerCapture: finish, onClick: (e: React.MouseEvent) => { if (!e.detail) tap(card, from); },
  });
  return <div className="bk-order-paper bk-paper-row" data-group={0} style={{ '--cards': cards.length } as React.CSSProperties}>
    <div className="bk-card-tray">{cards.map((text, i) =>
      <button type="button" key={text} disabled={blocked || placed.includes(i)} data-card={i} {...events(i, -1)}>{text}</button>)}</div>
    <div className="bk-card-ranks">{ids.map((id, i) => <div key={id} data-slot={i}>
      {i > 0 && <span>{direction === 'ascending' ? '＜' : '＞'}</span>}
      <button type="button" disabled={blocked} data-cell={id} data-filled={placed[i] >= 0} aria-pressed={i === next}
        data-focus={correction === id || ghost?.target === i} aria-label={'第 ' + (i + 1) + ' 位，' + (cards[placed[i]] ?? '空')}
        {...events(placed[i], i)}>{cards[placed[i]]}</button>
    </div>)}</div>
    {ghost && <div className="bk-card-ghost" data-paper-nav="" style={{ left: ghost.x, top: ghost.y }}>{cards[ghost.card]}</div>}
  </div>;
}

export function OperationPaper({ operation, ...props }: Props & { operation: Operation }) {
  return operation.kind === 'partition' ? <Partition grid={operation} parts={operation.parts} {...props}/> : <Order cards={operation.cards} direction={operation.direction} {...props}/>;
}
