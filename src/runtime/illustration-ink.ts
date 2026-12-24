/**
 * 课本原图练习除了填空还有圈画、演算和口述。笔迹事件只有格名，
 * 由本版题稿反查所属题和用途，供收笔、撤回批改和老师的动作记录共用。
 */
import { illustrationInk, illustrationPlan } from '../schema/book-illustration.ts';
import { PAGE_STARTS } from '../schema/book-squares.ts';

type Role = 'keysMark' | 'keysWork' | 'gridMark' | 'gridWork' | 'question' | 'formula' | 'cards' | 'links';
const roles = new Map<string, { zone: string; role: Role }>();
for (const zone of Object.keys(PAGE_STARTS)) {
  const plan = illustrationPlan(zone);
  if (!plan) continue;
  const { task } = plan;
  if (task === 'keys' || task === 'grid') {
    const { marks, work } = illustrationInk(zone);
    for (const key of marks) roles.set(key, { zone, role: task === 'keys' ? 'keysMark' : 'gridMark' });
    roles.set(work, { zone, role: task === 'keys' ? 'keysWork' : 'gridWork' });
  }
  if (task === 'cake') roles.set(illustrationInk(zone).question, { zone, role: 'question' });
  if (task === 'cards' || task === 'cake' || task === 'links') {
    for (const id of plan.groups.flat()) roles.set(plan.page + '.' + id, { zone, role: task === 'cake' ? 'formula' : task });
  }
}
export const illustrationField = (id?: string) => id ? roles.get(id) : undefined;
