/**
 * 这一轮用哪个运行时、接不接着会话。运行时只有 API 一种(`{api: "bailian", model}`,./api.ts)。
 */
import type { ApiRuntime, CotutorConfig } from '../schema/index.ts';
import type { ToolSet } from './types.ts';

export interface RunPlan {
  /** 运行时名(runtimes 里的键) */
  runtime: string;
  /** 脑的执行方式，写入运行事件 */
  cli: string;
  /** 这轮带不带工具 */
  tools: ToolSet;
  /** 这次是接着会话还是新开 */
  resume: boolean;
  /** 接着的会话 id */
  session: string | null;
}

export class RuntimeError extends Error {}

export function getRuntime(config: CotutorConfig, name?: string): { name: string; runtime: ApiRuntime } {
  const n = name ?? config.runtimes.default;
  const p = config.runtimes[n];
  if (n === 'default' || !p || typeof p === 'string') {
    const known = Object.keys(config.runtimes).filter((k) => k !== 'default');
    throw new RuntimeError(`运行时 "${n}" 不存在;cotutor.json 的 runtimes 里有:${known.join('、')}`);
  }
  return { name: n, runtime: p };
}
