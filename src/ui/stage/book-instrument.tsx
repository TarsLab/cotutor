/**
 * 随书教具共用的跟学图和答卷试做。加载按当前题、主讲起点和用途隔离，卸载会中止请求和 Worker。
 * 拖动只更新有限的 SVG 变换。答卷松手后才提交滑杆值，试做不接触原笔、讲评或示范。
 */
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { TeachingToolRef } from '../../schema/book-teaching-tool.ts';
import type { TeachingAction, TeachingFrame, TeachingShape, TeachingTransform } from '../../schema/teaching-frame.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { watchGesture } from './book-guide-gesture.ts';
import type { Display, toolRuntime } from './book-tool-runtime.ts';
import { loadTool } from './book-tool-source.ts';
import { OpenTools, useToolScope } from './book-resources.tsx';

type Mode = 'guide' | 'paper';
type Props = { spec: TeachingToolRef; mode: Mode; start: number; step?: number; beat?: number; fraction?: number;
  disabled?: boolean; voice?: GridVoice };

export function useInstrument(spec: TeachingToolRef | undefined, mode: Mode, start: number, beat = 0, step = 0) {
  const scope = useToolScope(), prepared = useContext(OpenTools)?.get(start);
  const key = useMemo(() => ({ spec, mode, start, scope }), [spec, mode, start, scope]);
  const [out, set] = useState<{ key: typeof key; frame: TeachingFrame | null; position?: Display }>();
  const active = useRef<ReturnType<typeof toolRuntime>>();
  const target = useRef({ beat, step });
  useLayoutEffect(() => {
    const abort = new AbortController(), { signal } = abort;
    if (!spec) return;
    const fail = () => { if (!signal.aborted) set({ key, frame: null }); };
    if (!scope || !spec.modes.some(m => mode === m)) { fail(); return; }
    const item = { mode, start, id: spec.id, slot: spec.slot };
    void Promise.all([prepared ?? loadTool(scope, item, signal), import('./book-tool-runtime.ts')]).then(([file, module]) => {
      if (signal.aborted) return;
      if (!file) return fail();
      active.current = module.toolRuntime(file.source, spec, mode, (frame, position) => {
        if (!signal.aborted) set({ key, frame, position });
      }, invalid => {
        if (invalid && !signal.aborted && file.ticket) void fetch('/api/kid/textbook/program-failure', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: file.ticket }),
        }).catch(() => undefined);
        fail();
      });
      active.current.display(target.current);
    }).catch(fail);
    return () => { abort.abort(); active.current?.close(); active.current = undefined; };
  }, [key, mode, prepared, scope, spec, start]);
  useLayoutEffect(() => {
    target.current = { beat, step };
    active.current?.display(target.current);
  }, [beat, step]);
  const frame = out?.key === key && (!out.position || out.position.beat === beat && out.position.step === step)
    ? out.frame : undefined;
  return { frame, send: (action: TeachingAction) => active.current?.act(action) };
}

function transforms(items: TeachingTransform[], inputs: Map<string, number>) {
  const read = (v: Extract<TeachingTransform, { kind: 'rotate' }>['angle']) =>
    typeof v === 'number' ? v : v.from + (v.to - v.from) * (inputs.get(v.input) ?? 0);
  return items.map(t => t.kind === 'rotate'
    ? 'rotate(' + read(t.angle) + ' ' + t.cx + ' ' + t.cy + ')'
    : 'translate(' + read(t.x) + ' ' + read(t.y) + ')').join(' ');
}

type Drag = { id: string; value: number };

// WebKit 在捕获指针后不会继续分派原生 range 的 input。拖动时由宿主定位，键盘仍用原生控件。
function slide(c: Extract<TeachingFrame['controls'][number], { kind: 'slider' }>, e: React.PointerEvent<HTMLInputElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (e.clientX - box.left) / Math.max(1, box.width)));
  const span = c.max - c.min;
  if (!c.step) return Math.min(c.max, c.min + fraction * span);
  const end = Math.floor(span / c.step + 1e-7);
  const tick = Math.min(end, Math.round(fraction * span / c.step));
  return Math.min(c.max, c.min + tick * c.step);
}
export function InstrumentArt({ frame, fraction = 0, drag }: { frame: TeachingFrame; fraction?: number; drag?: Drag }) {
  const inputs = new Map([['fraction', Math.max(0, Math.min(1, fraction))]]);
  for (const c of frame.controls) if (c.kind === 'slider') {
    const value = drag?.id === c.id ? drag.value : c.value;
    inputs.set(c.id, (value - c.min) / (c.max - c.min));
  }
  function draw(nodes: TeachingShape[]): React.ReactNode {
    return nodes.map((s, i) => {
      switch (s.kind) {
        case 'line': return <line key={i} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={s.stroke} strokeWidth={s.width}/>;
        case 'circle': return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill ?? 'none'} stroke={s.stroke} strokeWidth={s.width}/>;
        case 'path': return <path key={i} d={s.d} fill={s.fill ?? 'none'} stroke={s.stroke} strokeWidth={s.width}/>;
        case 'text': return <text key={i} x={s.x} y={s.y} fill={s.fill ?? '#193f50'} fontSize={s.size ?? 24} textAnchor={s.anchor ?? 'middle'}>{s.text}</text>;
        case 'group': return <g key={i} transform={transforms(s.transform ?? [], inputs)}>{draw(s.shapes)}</g>;
      }
    });
  }
  // 跟学外层给手势提示留出画幅外的空间，教具本身只能使用画幅内的区域。
  return <svg width="800" height="340" overflow="hidden" pointerEvents="none">
    <g data-instrument-art="" strokeLinecap="round" strokeLinejoin="round">{draw(frame.shapes)}</g>
  </svg>;
}

const subscribe = () => () => {};
const running = () => false;
export function InstrumentHost({ spec, start, mode, step, beat, fraction, disabled, voice }: Props) {
  const { frame, send } = useInstrument(spec, mode, start, beat, step);
  const paused = useSyncExternalStore(voice?.subscribe ?? subscribe, voice?.isPaused ?? running);
  const [drag, move] = useState<Drag>();
  const [busy, lock] = useState(false);
  const contact = useRef<number>();
  const cancel = () => { contact.current = undefined; move(undefined); };
  useLayoutEffect(() => { lock(false); cancel(); }, [frame]);
  useLayoutEffect(() => { if (disabled || paused) cancel(); }, [disabled, paused]);
  useEffect(() => mode === 'paper' ? watchGesture(cancel) : undefined, [mode]);
  if (mode === 'guide') return frame ? <InstrumentArt frame={frame} fraction={fraction}/> : null;
  if (frame === null) return null;
  const blocked = disabled || paused || busy;
  function act(action: TeachingAction) {
    if (!blocked && send(action)) lock(true);
    else cancel();
  }
  return <div className="bk-math-options" data-paper-nav="" style={{ width: '100%', maxWidth: 600 }} aria-busy={!frame || busy}>
    <svg viewBox="0 0 800 340" style={{ width: '100%', overflow: 'hidden' }} role="img" aria-label="试一试">
      {frame && <InstrumentArt frame={frame} drag={drag}/>}
    </svg>
    {frame?.controls.map(c => c.kind === 'button'
      ? <button key={c.id} type="button" disabled={blocked} onClick={() => act({ type: 'tap', target: c.id })}>{c.label}</button>
      : <input key={c.id} type="range" style={{ width: '96%', minHeight: 44, touchAction: 'none' }} aria-label={c.label}
          min={c.min} max={c.max} step={c.step ?? 'any'} disabled={blocked} value={drag?.id === c.id ? drag.value : c.value}
          onPointerDown={e => {
            if (contact.current !== undefined || !e.isPrimary || e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.focus({ preventScroll: true });
            contact.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            move({ id: c.id, value: slide(c, e) });
          }}
          onPointerMove={e => { if (contact.current === e.pointerId) move({ id: c.id, value: slide(c, e) }); }}
          onChange={e => {
            if (contact.current === undefined) act({ type: 'commit', target: c.id, value: e.currentTarget.valueAsNumber });
          }}
          onPointerUp={e => {
            if (contact.current !== e.pointerId) return;
            contact.current = undefined;
            act({ type: 'commit', target: c.id, value: slide(c, e) });
          }}
          onLostPointerCapture={e => { if (contact.current === e.pointerId) cancel(); }}
          onPointerCancel={cancel}/>)}
  </div>;
}
