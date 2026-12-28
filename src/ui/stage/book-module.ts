/**
 * 课本教具共用按需入口。同一分片只等一次，组件收起后仍可复用代码，不保留题稿和孩子的状态。
 * 首次导入失败时释放请求，下一次点题可重新尝试。整册排版探针可先等模块就绪，再同步量取坐标。
 */
import { useEffect, useState } from 'react';

export function moduleLoader<T extends object>(load: () => Promise<T>) {
  let cached: T | undefined, pending: Promise<T> | undefined;
  function preload() {
    return pending ??= load().then(value => cached = value, error => {
      pending = undefined;
      throw error;
    });
  }
  function useModule(enabled = true) {
    const [module, setModule] = useState<T | null | undefined>(cached);
    useEffect(() => {
      if (!enabled || module !== undefined) return;
      let active = true;
      preload().then(value => { if (active) setModule(value); }, error => {
        console.warn('课本组件加载失败', error);
        if (active) setModule(null);
      });
      return () => { active = false; };
    }, [enabled, module]);
    return enabled ? module : undefined;
  }
  return Object.assign(useModule, { preload });
}
