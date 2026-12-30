/**
 * 题稿的附加画面。按本代、小问和位置独立取件，数据变化只刷新画面，不重置手势局面。
 * 只允许教具返回有限图元和本次临时状态，进度、配音和持久化由宿主各自决定。
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { StageViews } from '../../schema/book-stage.ts';
import type { ToolAction, ToolFrame, toolRuntime } from './book-tool-runtime.ts';
import { useToolScope } from './book-resources.tsx';
import { loadTool, reportInvalidTool } from './book-tool-source.ts';
import { TeachingTree, type Samples } from './book-teaching-tree.tsx';

type Props = {
  id: string; slot: keyof NonNullable<StageViews>; start: number; data: object;
  paused?: boolean; initialState?: ToolFrame['state']; onState?(state: ToolFrame['state']): void;
  samples?: Samples; onFailure?(): void;
  onStatic?(frame: ToolFrame): void;
};

export function BookView({ id, slot, start, data, paused, initialState, onState, onFailure, onStatic, samples }: Props) {
  const scope = useToolScope();
  const key = useMemo(() => ({ scope, id, slot, start }), [scope, id, slot, start]);
  const callbacks = useRef({ onState, onFailure, onStatic });
  const active = useRef<ReturnType<typeof toolRuntime>>();
  const [result, set] = useState<{ key: typeof key; frame: ToolFrame }>();
  const text = JSON.stringify(data);
  const latest = useRef(data);
  useLayoutEffect(() => { callbacks.current = { onState, onFailure, onStatic }; });
  useLayoutEffect(() => {
    latest.current = data;
    active.current?.refresh(data);
  }, [text, key]);
  useLayoutEffect(() => {
    if (!scope) { callbacks.current.onFailure?.(); return; }
    const abort = new AbortController(), { signal } = abort;
    const fail = () => {
      if (signal.aborted) return;
      set(undefined);
      callbacks.current.onFailure?.();
    };
    const spec = { id, slot, start, mode: 'paper' as const };
    let previous = JSON.stringify(initialState);
    void Promise.all([loadTool(scope, spec, signal), import('./book-tool-runtime.ts')]).then(([file, module]) => {
      if (signal.aborted) return;
      active.current = module.toolRuntime(file.source, { params: {}, view: slot }, 'paper', frame => {
        if (signal.aborted) return;
        if (callbacks.current.onStatic) return callbacks.current.onStatic(frame);
        set({ key, frame });
        const next = JSON.stringify(frame.state);
        if (previous !== next) {
          previous = next;
          callbacks.current.onState?.(frame.state);
        }
      }, invalid => {
        if (invalid && !signal.aborted && file.ticket) reportInvalidTool(file.ticket);
        fail();
      }, latest.current, undefined, initialState);
    }).catch(fail);
    return () => { abort.abort(); active.current?.close(); active.current = undefined; };
  }, [key]);
  const send = useCallback((event: ToolAction) => active.current?.act(event), []);
  return result?.key === key ? <TeachingTree frame={result.frame} disabled={paused} samples={samples} send={slot === 'example' ? undefined : send}/> : null;
}
