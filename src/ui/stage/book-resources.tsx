/** 教具上屏才取公开画面。同题的跟学、示范、试做共用一次请求，换题或换安装代即清空。 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import { loadTool, type ToolScope, type ToolPreview } from './book-tool-source.ts';

type Kind = 'clock' | 'abacus';
type Scope = ToolScope & { pending: Map<Kind, Promise<unknown>> };
const Resources = createContext<Scope | undefined>(undefined);

export function useToolScope() { return useContext(Resources); }

// 点题和点铅笔创建不同的取件范围。按主讲起点索引，只供这次挂载，回看别问另取。
type Files = Map<number, Promise<Awaited<ReturnType<typeof loadTool>> | null>>;
export const OpenTools = createContext<Files | null>(null);
export function useOpening(plan?: MathLessonPlan, start?: number) {
  const scope = useToolScope();
  const opening = useMemo(() => {
    const items = plan?.parts.flatMap((part, i) => {
      const spec = part.instrument ?? (part.tool.kind === 'instrument' ? part.tool.ref : undefined);
      if (!spec || (start === undefined ? !part.blanks.length || !spec.modes.some(m => m === 'paper') : start !== plan.starts[i])) return [];
      const { id, slot } = spec;
      return [{ id, slot, start: plan.starts[i] }];
    });
    return items?.length && scope ? { items, scope } : null;
  }, [plan, scope, start]);
  const [active, set] = useState<{ opening: typeof opening; files: Files }>();
  useEffect(() => {
    if (!opening) return;
    const abort = new AbortController(), files: Files = new Map();
    const mode = start === undefined ? 'paper' : 'guide';
    // 题稿、面板、运行环境和教具彼此不等待。失败保留本次无教具的答卷，下次重开会重新取。
    void import('./book-tool-runtime.ts').catch(() => {});
    for (const item of opening.items) {
      files.set(item.start, loadTool(opening.scope, { ...item, mode }, abort.signal).catch(() => null));
    }
    set({ opening, files });
    return () => abort.abort();
  }, [opening, start]);
  return !opening ? null : active?.opening === opening ? active.files : undefined;
}

export function BookResources({ query, preview, children }: { query?: string; preview?: ToolPreview; children: ReactNode }) {
  const scope = useMemo(() => query || preview ? { query, preview, pending: new Map() } : undefined, [query, preview]);
  return <Resources.Provider value={scope}>{children}</Resources.Provider>;
}

export function useBookResource<T>(kind: Kind): T | null | undefined {
  const scope = useContext(Resources);
  const [result, set] = useState<{ scope: Scope; kind: Kind; value: T | null }>();
  useEffect(() => {
    if (!scope?.query) return;
    let current = true;
    let request = scope.pending.get(kind);
    if (!request) {
      request = fetch('/api/kid/textbook/instrument?' + scope.query + '&kind=' + kind)
        .then(r => r.ok ? r.json() : null).catch(() => { scope.pending.delete(kind); return null; });
      scope.pending.set(kind, request);
    }
    request.then(value => { if (current) set({ scope, kind, value: value as T | null }); });
    return () => { current = false; };
  }, [scope, kind]);
  return !scope?.query ? null : result?.scope === scope && result.kind === kind ? result.value : undefined;
}
