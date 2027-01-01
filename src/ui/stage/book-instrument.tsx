/**
 * 随书教具共用的跟学图和答卷试做。加载按当前题、主讲起点和用途隔离，卸载会中止请求并丢弃迟到帧。
 * 拖动合并本拍连续进度。试做不接触原笔、讲评或示范。
 */
import { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { TeachingToolRef } from '../../schema/book-teaching-tool.ts';
import type { LessonFrame, LessonPicture } from '../../schema/book-lesson-steps.ts';
import type { TeachingView } from '../../schema/teaching-tree.ts';
import type { MathPart } from '../../schema/book-lesson-part.ts';
import { needsGuideMat } from './book-guide-mat.ts';
import { TeachingTree } from './book-teaching-tree.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import type { Display, ToolAction, ToolFrame, toolRuntime } from './book-tool-runtime.ts';
import { loadTool, reportInvalidTool } from './book-tool-source.ts';
import { OpenTools, useToolScope } from './book-resources.tsx';

type Mode = 'guide' | 'paper';
type Props = { spec: TeachingToolRef; mode: Mode; start: number; step?: number; beat?: number; fraction?: number;
  disabled?: boolean; voice?: GridVoice; picture?: TeachingView | LessonPicture; part?: MathPart; demo?: string[]; finished?: boolean };

export function frameTool(frame?: LessonFrame) {
  if (!frame) return;
  const p = frame.picture;
  if (p.kind !== 'mathLesson') return frame.instrument;
  return p.instrument ? p.instrument : p.tool.ref;
}

// 逐问数学只公开作图参数。其他讲解的图本身就是完整的公开题面，-1 表示尚未碰到第一件物品。
function viewOf(p?: TeachingView | LessonPicture): TeachingView | undefined {
  return p && (!('kind' in p) || p.kind === 'mathLesson') ? { tool: p.tool, graph: p.graph, piece: p.piece } : p;
}

export function useInstrument(spec: TeachingToolRef | undefined, mode: Mode, start: number, beat = 0, step = 0,
  picture?: TeachingView | LessonPicture, part?: MathPart, demo?: string[]) {
  const scope = useToolScope(), prepared = useContext(OpenTools)?.get(start);
  const key = useMemo(() => ({ spec, mode, start, scope, picture, part }), [spec, mode, start, scope, picture, part]);
  const [out, set] = useState<{ key: typeof key; frame: ToolFrame | null; position?: Display }>();
  const active = useRef<ReturnType<typeof toolRuntime>>();
  const lesson = !!picture && 'kind' in picture && picture.kind !== 'mathLesson';
  const target = useRef<Display>({ beat, step, fraction: 0 });
  useLayoutEffect(() => {
    const abort = new AbortController(), { signal } = abort;
    if (!spec) return;
    const fail = () => { if (!signal.aborted) set({ key, frame: null }); };
    const view = viewOf(picture);
    if (!view || !scope || !spec.modes.some(m => mode === m)) { fail(); return; }
    const item = { mode, start, id: spec.id, slot: spec.slot };
    void Promise.all([prepared ?? loadTool(scope, item, signal), import('./book-tool-runtime.ts')]).then(([file, module]) => {
      if (signal.aborted) return;
      if (!file) return fail();
      active.current = module.toolRuntime(file.source, spec, mode, (frame, position) => {
        if (!signal.aborted) set({ key, frame, position });
      }, invalid => {
        if (invalid && !signal.aborted && file.ticket) reportInvalidTool(file.ticket);
        fail();
      }, view, part);
      active.current.display(target.current);
    }).catch(fail);
    return () => { abort.abort(); active.current?.close(); active.current = undefined; };
  }, [key, mode, prepared, scope, spec, start]);
  useLayoutEffect(() => {
    target.current = lesson ? { beat, step, demo, finished: false, fraction: -1 } : { beat, step, fraction: 0 };
    active.current?.display(target.current);
  }, [beat, step, demo, lesson]);
  const frame = out?.key === key && (!out.position || out.position.beat === beat && out.position.step === step)
    ? out.frame : undefined;
  const move = useCallback((fraction: number, finished = false) => {
    if (!spec) return;
    if (!lesson) fraction = Math.max(0, fraction);
    if (fraction === target.current.fraction && (!lesson || finished === target.current.finished)) return;
    target.current = { ...target.current, fraction, ...(lesson && { finished }) };
    active.current?.display(target.current);
  }, [spec, lesson]);
  const send = useCallback((action: ToolAction) => active.current?.act(action), []);
  return { frame, position: frame ? out?.position : undefined, send, move, completed: !lesson || !spec || !!out?.position?.finished };
}

export function InstrumentArt({ frame, spec }: { frame: ToolFrame; spec?: TeachingToolRef }) {
  // 跟学外层给手势提示留出画幅外的空间，教具本身只能使用画幅内的区域。
  return <svg width="800" height="340" overflow="hidden" pointerEvents="none">
    {needsGuideMat(frame, spec?.params.manualNext === true) && <g data-guide-mat="">
      <rect x="4" y="8" width="792" height="328" rx="24" fill="#c1dacf"/>
      <rect x="4" y="3" width="792" height="328" rx="24" fill="#edf6ef" stroke="#d3e8dc" strokeWidth="2"/>
      <rect x="13" y="11" width="774" height="312" rx="18" fill="#fffef8"/>
    </g>}
    <g data-instrument-art=""><TeachingTree frame={frame}/></g>
  </svg>;
}

const subscribe = () => () => {};
const running = () => false;
export function InstrumentHost({ spec, start, mode, step, beat, fraction, disabled, voice, picture, part, demo, finished }: Props) {
  const view = useMemo(() => picture ?? (part && { tool: part.sheet.params.tool ?? part.tool }), [part, picture]);
  const { frame, send, move: display } = useInstrument(spec, mode, start, beat, step, view, part, demo);
  useLayoutEffect(() => { if (mode === 'guide') display(finished ? 1 : fraction ?? -1, finished); }, [mode, display, beat, step, fraction, finished]);
  const paused = useSyncExternalStore(voice?.subscribe ?? subscribe, voice?.isPaused ?? running);
  if (mode === 'guide') return frame ? <InstrumentArt frame={frame} spec={spec}/> : null;
  if (frame === null) return null;
  return <div data-paper-nav="" data-instrument-trial="" aria-busy={!frame}
    style={{ width: '100%', contain: 'layout paint style', isolation: 'isolate' }}>
    {frame && <TeachingTree frame={frame} disabled={disabled || paused} send={send}/>}
  </div>;
}
