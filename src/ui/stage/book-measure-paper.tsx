/**
 * 「自己写」的图内厘米尺。尺面和各条线在同一坐标系里，旋屏时同步缩放。
 * 只保留孩子写下的读数。拖动尺子不能代填、改卷或撤回勋章。
 */
import { useRef, useState } from 'react';
import type { PracticeMaterial } from '../../schema/book-practice-source.ts';
import { segmentRows } from '../../schema/book-practice-lines.ts';
import { capturePencil, usePencilCancel } from './pencil.tsx';

// 横向每厘米 100，纵向按可用高度的百分比排。尺的 0 刻度离尺边半厘米。
const width = 1300, start = 100, zero = 50, ruler = 1100;
const horizontal = (value: number) => value * 100 / width + '%';
const ticks = Array.from({ length: 101 }, (_, i) =>
  'M' + (zero + i * 10) + ' 2v' + (i % 10 === 0 ? 46 : i % 5 === 0 ? 32 : 19)).join('');

type Drag = {
  pointer: number; surface: HTMLButtonElement;
  left: number; top: number; dx: number; dy: number;
};
type Pointer = React.PointerEvent<HTMLButtonElement>;

export function MeasurePaper({ field, blocked, material }: {
  material: PracticeMaterial['measure'];
  field(i: number): React.ReactNode;
  blocked: boolean;
}) {
  const { segments, guides } = material;
  const { rows, top, nearest, height } = segmentRows(segments.length);
  const rest = { x: 186, y: top(-1) };
  const [row, select] = useState(-1);
  const [moving, move] = useState<typeof rest>();
  const drag = useRef<Drag>();
  const cancel = () => { drag.current = undefined; move(undefined); };
  usePencilCancel(drag, cancel);
  const position = moving ?? (row < 0 || row >= rows.length ? rest : { x: start - zero, y: top(row) });
  const next = () => select((row + 1) % rows.length);
  const shift = (e: Pointer, done: boolean) => {
    const p = drag.current;
    if (!p || p.pointer !== e.pointerId) return;
    if (blocked) return cancel();
    const dx = e.clientX - p.left, dy = e.clientY - p.top;
    if (!moving && Math.hypot(dx, dy) < 7) {
      if (done) { cancel(); next(); }
      return;
    }
    const rect = p.surface.parentElement!.getBoundingClientRect();
    const x = p.dx + dx * width / rect.width, y = p.dy + dy * 100 / rect.height;
    if (done) {
      // 靠近线段就摆正，允许小手偏到线的上方或下方。拖到空处归位。
      select(nearest(y));
      cancel();
    } else {
      move({ x: Math.max(0, Math.min(width - ruler, x)), y: Math.max(0, Math.min(rest.y, y)) });
    }
  };

  return <div className="bk-measure" style={{ minHeight: (rows.length + 1) * 78 }}>
    <div className="bk-measure-track">
      {guides.map(({ label }, i) => <span key={label} className="bk-measure-label" aria-hidden
        style={{ left: horizontal(start), top: rows[i] + '%' }}>{label}</span>)}
      {segments.map((cm, i) => {
        const end = start + cm * 100;
        return <svg key={i} className="bk-measure-segment" role="img" aria-label={guides[i].label + '线段'}
          style={{ top: rows[i] + '%' }} viewBox={'0 0 ' + width + ' 12'} preserveAspectRatio="none">
          <path d={'M' + start + ' 6H' + end + 'M' + start + ' 2v8M' + end + ' 2v8'} stroke="#163d47" strokeWidth="3" fill="none"/>
        </svg>;
      })}
      <button type="button" className="bk-measure-ruler" disabled={blocked} data-row={row} data-moving={!!moving}
        aria-label="厘米尺，拖到线段下方，或轻点换一条线段" style={{
          left: horizontal(position.x), top: position.y + '%', width: horizontal(ruler), height: height + '%',
        }}
        onPointerDown={e => {
          if (blocked || drag.current || !e.isPrimary || e.button !== 0) return;
          capturePencil(e);
          drag.current = { pointer: e.pointerId, surface: e.currentTarget,
            left: e.clientX, top: e.clientY, dx: position.x, dy: position.y };
        }}
        onPointerMove={e => shift(e, false)} onPointerUp={e => shift(e, true)}
        onLostPointerCapture={cancel} onPointerCancel={cancel}
        onClick={e => { if (!e.detail) next(); }}>
        <svg viewBox={'0 0 ' + ruler + ' 100'} preserveAspectRatio="none" aria-hidden="true">
          <rect x="1" y="1" width={ruler - 2} height="98" rx="8" fill="#d8f2ed" stroke="#67b4ad" strokeWidth="2"/>
          <path d={ticks} fill="none" stroke="#216f73" strokeWidth="2"/>
          <path d={'M' + zero + ' 2v46'} fill="none" stroke="#d66824" strokeWidth="4"/>
        </svg>
        {Array.from({ length: 11 }, (_, i) => <span key={i} style={{ left: (zero + i * 100) * 100 / ruler + '%' }}>{i}</span>)}
      </button>
    </div>
    {rows.map((y, i) => <div key={i} className="bk-measure-gap" style={{ top: y + '%' }}>
      <span className="bk-lesson-gap">（{field(i)}）</span>厘米
    </div>)}
  </div>;
}
