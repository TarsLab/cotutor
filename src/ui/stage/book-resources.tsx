/** 本题的跟学、示范与试做共用取件范围。每个位置仍须分别核对用途和许可。 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import { loadTool, type ToolScope, type ToolPreview } from './book-tool-source.ts';

const Resources = createContext<ToolScope | undefined>(undefined);

export function useToolScope() { return useContext(Resources); }

// 点题和点铅笔创建不同的取件范围。按主讲起点索引，只供这次挂载，回看别问另取。
type Files = Map<number, Promise<Awaited<ReturnType<typeof loadTool>> | null>>;
export const OpenTools = createContext<Files | null>(null);
export function useOpening(plan?: MathLessonPlan, start?: number) {
  const scope = useToolScope();
  const opening = useMemo(() => {
    const items = plan?.parts.flatMap((part, i) => {
      const { id, slot, modes } = part.tool.ref;
      if (start === undefined ? !part.blanks.length || !modes.some(m => m === 'paper') : start !== plan.starts[i]) return [];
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
  const scope = useMemo(() => query || preview ? { query, preview } : undefined, [query, preview]);
  return <Resources.Provider value={scope}>{children}</Resources.Provider>;
}
