/** 加长和加宽是两种独立假设。答卷拖到任一方向，只画这一条新增面积，保留原边，不在图上写待求值。 */
import { useRef, useState } from 'react';
import type { BookInk } from '../../schema/index.ts';
import { plot, stripProgress, type AreaStrip } from '../../schema/book-math-area-strip.ts';
import './book-math-area-strip.css';

function Land({ tool, position, trace = false }: { tool: AreaStrip; position: number; trace?: boolean }) {
  const { left: x, right, top: y, bottom, strip } = plot;
  const w = right - x, h = bottom - y, gap = Math.abs(position) * strip;
  const horizontal = position > 0, wide = position < 0;
  const color = '#995008';
  return <g textAnchor="middle" fontSize="39" fill="#17554a">
    <rect x={x} y={y} width={w} height={h} fill="#d9efe4" stroke="#29816d" strokeWidth="4"/>
    <text x="330" y="55">原长</text><text x="66" y="169">原宽</text>
    <text x="330" y="168">原来的绿地</text>
    {position !== 0 && <g stroke={color} strokeWidth="4">
      <rect x={horizontal ? right : x} y={wide ? bottom : y} width={wide ? w : gap}
        height={horizontal ? h : gap} fill="#ffdf9a"/>
      <path d={horizontal ? 'M525 76V232' : 'M135 232H525'} stroke={trace ? '#bf4306' : '#17554a'}
        strokeWidth={trace ? 10 : 5} strokeDasharray={trace ? undefined : '9 6'}/>
    </g>}
    {gap === strip && <g fill={color} fontSize="37">
      <text x={horizontal ? 562 : 70} y={horizontal ? 55 : 281}>{tool.add}米</text>
      <path d={horizontal ? 'M562 154H624' : 'M498 270H694V240'} fill="none" stroke={color} strokeWidth="4"/>
      <text x="701" y="113">增加</text>
      <text x="701" y="164" fontSize="47">{horizontal ? tool.rightArea : tool.bottomArea}</text>
      <text x="701" y="216">平方米</text>
    </g>}
    {position === 0 && <g stroke="#37756c" strokeWidth="6" fill="none" strokeLinecap="round">
      <path d="M549 154H606m-17 -17 17 17 -17 17M330 252V304m-17 -17 17 17 17 -17"/>
    </g>}
  </g>;
}

export function AreaStripPicture({ tool, step, fraction }: { tool: AreaStrip; step: number; fraction: number }) {
  return <Land tool={tool} position={stripProgress(step, fraction)} trace={step === 2 || step === 5}/>;
}

type Ink = BookInk['ink'];
export function AreaStripLab({ tool, disabled, ink, onChange }: {
  tool: AreaStrip; disabled: boolean; ink: Ink; onChange(ink: Ink): void;
}) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<number>();
  const n = ink[0]?.[0]?.[0], current = n === 1 ? 1 : n === 2 ? -1 : 0;
  const show = (value: number) => onChange(value ? [[[value > 0 ? 1 : 2, 1]]] : []);
  const clear = () => { start.current = null; setPreview(undefined); };
  return <div className="bk-area-strip" data-paper-nav>
    <small>从绿地向右或向下拖，也可以按下面的按钮。图不按比例。</small>
    <svg viewBox="0 0 800 322" aria-label="同一块绿地加长或加宽的示意图"
      onPointerDown={e => {
        if (disabled || !e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerMove={e => {
        const a = start.current;
        if (disabled || !a || a.id !== e.pointerId) return;
        const dx = e.clientX - a.x, dy = e.clientY - a.y;
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        if (distance < 5) { setPreview(undefined); return; }
        const t = Math.min(1, distance / (e.currentTarget.getBoundingClientRect().width * plot.strip / 800));
        setPreview(Math.max(dx, dy) === distance ? (dx > dy ? t : -t) : current * (1 - t));
      }}
      onPointerUp={e => {
        if (start.current?.id !== e.pointerId) return;
        if (!disabled && preview !== undefined) show(Math.round(preview));
        clear();
      }}
      onLostPointerCapture={clear} onPointerCancel={clear}>
      <Land tool={tool} position={preview ?? current}/>
    </svg>
    <div>{[0, 1, -1].map((v, i) => <button key={v} type="button" disabled={disabled}
      aria-pressed={v === current} onClick={() => show(v)}>{['原图', '加长', '加宽'][i]}</button>)}</div>
  </div>;
}
