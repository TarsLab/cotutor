/**
 * 混排卷与通用答卷用同一套按需加载。只缓存控件模块，原笔和手势留给当次打开的答卷。
 * 等齐所需模块才挂载，加载失败可重开再试。整册排版探针不传小问，预取全部入口。
 */
import type { MathPart } from '../../schema/book-math-part.ts';

export const answerViews = (part: MathPart) => part.answer?.views.map(v => v.kind) ?? [];

export function paperFeatures<K extends string, T>(modules: Record<K, () => Promise<T>>, names: (part: MathPart) => K[]) {
  const loaded = new Map<K, T>();
  function ready(parts: MathPart[]) {
    return parts.every(p => names(p).every(name => loaded.has(name)));
  }
  async function preload(parts?: MathPart[]) {
    const keys = parts ? new Set(parts.flatMap(names)) : Object.keys(modules) as K[];
    await Promise.all([...keys].filter(key => !loaded.has(key)).map(async key => {
      loaded.set(key, await modules[key]());
    }));
  }
  return { ready, preload, loaded };
}
