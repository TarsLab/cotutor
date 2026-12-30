/**
 * 缓存只属于打开的这一课。跨题读取只等本卷直接引用的公开参数，引用题自己的依赖不递归拉取。
 * 摘要和安装代都与入口一致才把参数填回这一课，失败的请求允许重开重试。
 */
import type { BookActivities, CompiledActivity } from '../../schema/book-activity.ts';
import type { IndependentPaper } from '../../schema/book-independent.ts';

export type LoadPaper = (id: string, references: boolean) => Promise<void>;

async function fill(plan: CompiledActivity, query: URLSearchParams, current: () => boolean) {
  const response = await fetch('/api/kid/textbook/paper?' + query, { cache: 'no-store' });
  if (!response.ok) throw Error('答卷未就绪');
  const data = await response.json();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)));
  if (Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') !== plan.paperKey)
    throw Error('答卷摘要不符');
  if (!current()) return;
  if (plan.layout === 'mathLesson') {
    const params: Record<string, unknown>[] = data.params;
    if (!Array.isArray(params) || params.length !== plan.parts.length) throw Error('逐问参数缺失');
    plan.parts.forEach((part, i) => { part.sheet.params = params[i]; });
  } else {
    const paper: IndependentPaper = data.paper;
    if (!paper?.rows?.length) throw Error('答卷缺行');
    plan.paper = paper;
  }
}

export function paperLoader(b: string, generation: string, plans: BookActivities, current: () => boolean): LoadPaper {
  const pending = new Map<string, Promise<void>>();
  function one(id: string) {
    const previous = pending.get(id);
    if (previous) return previous;
    const plan = Object.hasOwn(plans, id) && plans[id];
    if (!plan) throw Error('缺少本课题目');
    if (!plan.paperKey) return;
    const query = new URLSearchParams({ b, generation, page: String(plan.page), id, key: plan.paperKey });
    const task = fill(plan, query, current).catch(error => { pending.delete(id); throw error; });
    pending.set(id, task);
    return task;
  }
  return async (id, references) => {
    const plan = plans[id];
    const ids = new Set([id]);
    if (references && plan?.layout === 'mathLesson')
      for (const part of plan.parts) for (const ref of part.sheet.reads ?? []) if (ref.zone) ids.add(ref.zone);
    await Promise.all(Array.from(ids, one));
  };
}
