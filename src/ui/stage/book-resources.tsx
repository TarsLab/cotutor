/** 教具上屏才取公开画面。同题的跟学、示范、试做共用一次请求，换题或换安装代即清空。 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

type Kind = 'clock' | 'abacus';
type Scope = { query: string; pending: Map<Kind, Promise<unknown>> };
const Resources = createContext<Scope | undefined>(undefined);

export function BookResources({ query, children }: { query?: string; children: ReactNode }) {
  const scope = useMemo(() => query ? { query, pending: new Map() } : undefined, [query]);
  return <Resources.Provider value={scope}>{children}</Resources.Provider>;
}

export function useBookResource<T>(kind: Kind): T | null | undefined {
  const scope = useContext(Resources);
  const [result, set] = useState<{ scope: Scope; kind: Kind; value: T | null }>();
  useEffect(() => {
    if (!scope) return;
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
  return !scope ? null : result?.scope === scope && result.kind === kind ? result.value : undefined;
}
