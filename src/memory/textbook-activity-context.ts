/** 家庭服务按异步请求绑定公开题面，制包和安装按题隔离校验，不污染正在使用的课本。 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { bindBookActivities, type BookActivities } from '../schema/book-activity.ts';
import { SQUARES_SOURCE } from '../schema/book-squares.ts';

export const local = new AsyncLocalStorage<{ plans: BookActivities; source: string }>();
bindBookActivities(() => local.getStore()?.plans);
// 旧三图接口没有册参数。按课调用时，笔迹、讲稿和旧版兼容判断共用一次绑定。
export const activitySource = () => local.getStore()?.source ?? SQUARES_SOURCE;

export function withBookActivities<T>(plans: BookActivities, run: () => T, source = SQUARES_SOURCE): T {
  return local.run({ plans, source }, run);
}
