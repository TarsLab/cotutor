/**
 * 独立答卷上的原图、分物和连线。只从没有讲解标记的书页取图，分物保存当前摆法，
 * 连线保存叶、花的书上序号。孩子可以改接，也可以把几片叶子连到同一朵花。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { eraseStrokes, type PencilPoint } from './pencil-stroke.ts';
import { capturePencil, usePencilCancel, type Pencil } from './pencil.tsx';
import type { BookInk } from '../../schema/index.ts';

type Ink = BookInk['ink'];
type Box = [number, number, number, number];
export interface PaperImage { crop?: HTMLCanvasElement; sy: number }

export function PaperCrop({ crop, sy, box: [l, t, r, b], label }: PaperImage & { box: Box; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas || !crop?.width) return;
    const k = crop.width / 1000;
    canvas.width = Math.round((r - l) * k);
    canvas.height = Math.round((b - t) * k * sy);
    canvas.getContext('2d')?.drawImage(crop, l * k, t * k * sy, (r - l) * k, (b - t) * k * sy,
      0, 0, canvas.width, canvas.height);
  }, [crop, sy, l, t, r, b]);
  return <canvas ref={ref} aria-label={label} className="bk-lesson-crop" />;
}

interface Gesture {
  blocked: boolean;
  onSave(id: string, strokes: Ink): void;
}
type Pointer = React.PointerEvent<HTMLDivElement>;
const local = (e: Pointer) => {
  const rect = e.currentTarget.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
};
/** 先触碰一端再点另一端也能连。未抬笔的预览线不会算作答案。 */
export function LotusLinks({ image, blocked, pencil, ids, at, onSave }: Gesture & {
  image: PaperImage; pencil: Pencil; ids: string[]; at(id: string): Ink;
}) {
  const { erasing } = pencil;
  const [from, setFrom] = useState<number>();
  const [tip, setTip] = useState<{ x: number; y: number }>();
  const drag = useRef<{ pointer: number; start: number; previous?: number }>();
  const rub = useRef<{ surface: HTMLDivElement; pointer: number; leaf: number; previous?: PencilPoint }>();
  const cancel = () => { rub.current = undefined; pencil.lift(); };
  usePencilCancel(rub, cancel);
  // 0..4 是荷叶，5..9 是花。两排保留书上的原始次序和图案。
  const hit = ({ x, y }: ReturnType<typeof local>) => {
    if (x < -.04 || x > 1.04 || (y > .39 && y < .61) || y < -.12 || y > 1.12) return;
    return Math.max(0, Math.min(4, Math.floor(x * 5))) + (y > .5 ? 0 : 5);
  };
  const X = (i: number) => (i % 5 + .5) * 200, Y = (i: number) => i < 5 ? 845 : 287;
  const flower = (i: number) => at(ids[i])[0]?.[0]?.[1];
  const connect = (a: number, b: number) => {
    const leaf = Math.min(a, b), end = Math.max(a, b) - 5;
    if (flower(leaf) !== end) onSave(ids[leaf], [[[leaf, end]]]);
  };
  // 从线外起笔也能擦。交叉位置只选一条，避免顺带删去相邻的答案。
  const sweep = (e: Pointer) => {
    const r = rub.current;
    if (!r || e.pointerId !== r.pointer) return;
    pencil.point(e);
    if (r.leaf >= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top, sx: 1, sy: 1 };
    for (let i = 0; i < ids.length; i++) {
      const f = flower(i);
      if (f === undefined) continue;
      const lines: Ink = [[[X(i) * rect.width / 1000, Y(i) * rect.height / 1000],
        [X(f) * rect.width / 1000, Y(5) * rect.height / 1000]]];
      if (!eraseStrokes(lines, point, r.previous).length) { r.leaf = i; break; }
    }
    r.previous = point;
  };
  const start = (e: Pointer) => {
    if (blocked || drag.current || rub.current || e.button !== 0) return;
    const point = local(e), a = hit(point);
    if (erasing) {
      setFrom(undefined);
      capturePencil(e);
      const leaf = ids.findIndex((_, i) => {
        const f = flower(i);
        return f !== undefined && (a === i || a === 5 + f);
      });
      rub.current = { surface: e.currentTarget, pointer: e.pointerId, leaf };
      sweep(e);
      return;
    }
    if (a === undefined) return;
    capturePencil(e);
    drag.current = { pointer: e.pointerId, start: a, previous: from };
    setFrom(a);
  };
  const finish = (e: Pointer) => {
    if (rub.current?.pointer === e.pointerId) {
      if (e.type === 'pointerup') sweep(e);
      const { leaf } = rub.current;
      cancel();
      if (!blocked && e.type === 'pointerup' && leaf >= 0) onSave(ids[leaf], []);
      return;
    }
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = undefined;
    setTip(undefined);
    if (blocked || e.type !== 'pointerup') { setFrom(undefined); return; }
    const b = hit(local(e));
    const a = b === d.start ? d.previous : d.start;
    if (b !== undefined && a !== undefined && (a < 5) !== (b < 5)) {
      connect(a, b);
      setFrom(undefined);
    } else if (b !== d.start || d.previous === b) setFrom(undefined);
  };
  return <div className="bk-lesson-links" role="group" aria-label="把荷叶和莲花连起来"
    onPointerDown={start} onPointerMove={e => {
      sweep(e);
      if (drag.current?.pointer === e.pointerId) setTip(local(e));
    }}
    onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
    {[true, false].map(top => ids.map((id, i) => {
      const a = top ? i + 5 : i, center = 225 + i * 149.5;
      const box: Box = top ? [center - 56, 469, center + 56, 535] : [center - 73, 592, center + 73, 635];
      const label = (top ? '莲花' : '荷叶') + (i + 1);
      return <button key={a} type="button" disabled={blocked} aria-label={label} data-cell={top ? undefined : id}
        data-leaf={top ? undefined : i} data-flower={top ? i : undefined} data-selected={!erasing && from === a}
        onClick={e => {
          if (e.detail || blocked) return;
          if (erasing) { if (!top) onSave(id, []); return; }
          if (from !== undefined && (from < 5) !== (a < 5)) { connect(a, from); setFrom(undefined); }
          else setFrom(a);
        }}>
        <PaperCrop {...image} box={box} label={label} />
      </button>;
    }))}
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" data-copy-ink="">
      {ids.map((id, i) => {
        const f = flower(i);
        return f === undefined ? null : <path key={id} d={`M${X(i)} ${Y(i)}L${X(f)} ${Y(5)}`} fill="none"
          stroke="#165975" strokeLinecap="round" strokeWidth="5" />;
      })}
      {tip && from !== undefined && <path d={`M${X(from)} ${Y(from)}L${tip.x * 1000} ${tip.y * 1000}`}
        stroke="#0e9388" strokeWidth="6" fill="none" strokeDasharray="11 9" />}
    </svg>
  </div>;
}

/** 小熊分苹果、圆片分三份。可拖动单个物件，也可点一份，分一个过去。 */
export function ShareObjects({ bears, id, image, marks, blocked, onSave }: Gesture & {
  bears: boolean; id: string; image: PaperImage; marks: Ink;
}) {
  const count = bears ? 6 : 9, parts = bears ? 2 : 3;
  const [held, setHeld] = useState<{ pointer: number; i: number; x: number; y: number }>();
  const targets = Array.from({ length: parts }, (_, i) => i);
  const pieces = Array.from({ length: count }, (_, i) => i);
  const assigned = pieces.map(i => marks[0]?.find(([item]) => item === i)?.[1] ?? -1);
  const place = (i: number, slot: number) => {
    if (i < 0 || assigned[i] === slot) return;
    assigned[i] = slot;
    const next = assigned.flatMap((n, j): [number, number][] => n < 0 ? [] : [[j, n]]);
    onSave(id, next.length ? [next] : []);
  };
  const group = ({ x, y }: ReturnType<typeof local>) => {
    if (bears) return x < .33 ? 0 : x > .67 ? 1 : -1;
    return y > .41 ? Math.max(0, Math.min(2, Math.floor(x * parts))) : -1;
  };
  const end = (e: Pointer) => {
    if (!held || held.pointer !== e.pointerId) return;
    setHeld(undefined);
    if (blocked || e.type !== 'pointerup') return;
    const p = local(e), k = group(p);
    if (p.x < -.05 || p.x > 1.05 || p.y < -.1 || p.y > 1.1) return;
    place(held.i, k === assigned[held.i] ? -1 : k);
  };
  return <div className="bk-lesson-share" data-bears={bears} data-cell={id}
    onPointerDown={e => {
      if (blocked || held || e.button !== 0) return;
      const p = local(e), i = (e.target as HTMLElement).closest<HTMLElement>('[data-piece]')?.dataset.piece;
      capturePencil(e);
      if (i === undefined) {
        const slot = group(p);
        if (slot >= 0) place(assigned.indexOf(-1), slot);
      } else setHeld({ ...p, i: +i, pointer: e.pointerId });
    }}
    onPointerMove={e => { if (held?.pointer === e.pointerId) setHeld({ ...held, ...local(e) }); }}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
    {targets.map(i => <div key={i} data-tray={i}>
      {bears && <PaperCrop {...image} box={i ? [584, 126, 718, 235] : [289, 126, 402, 235]} label="小熊" />}
    </div>)}
    {pieces.map(i => {
      const k = assigned[i];
      const j = assigned.slice(0, i).filter(a => a === k).length;
      const x = k < 0 ? bears ? .39 + (i % 3) * .11 : .1 + i * .1
        : bears ? .066 + .68 * k + j % 3 * .094 : (k + .24 + j % 3 * .26) / 3;
      const y = k < 0 ? bears ? .3 + Math.floor(i / 3) * .37 : .16
        : bears ? .64 + Math.floor(j / 3) * .245 : .5 + Math.floor(j / 3) * .193;
      const move = held?.i === i;
      return <div key={i} data-piece={i} data-slot={k} data-held={move}
        style={{ left: (move ? held.x : x) * 100 + '%', top: (move ? held.y : y) * 100 + '%' }}>
        {bears && <PaperCrop {...image} box={[400, 160, 438, 190]} label="苹果" />}
      </div>;
    })}
  </div>;
}
