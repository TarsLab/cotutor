/**
 * 课本原图练习除了填空还有圈画、演算和口述。笔迹事件只有格名，
 * 由本版题稿反查所属题和用途，供收笔、撤回批改和老师的动作记录共用。
 */
import { illustrationInk, illustrationPlan } from '../schema/book-illustration.ts';
import { lessonExtras, pageZones } from '../schema/book-squares.ts';

type Role = 'keysMark' | 'keysWork' | 'gridMark' | 'question' | 'formula' | 'cards' | 'links';
export function illustrationField(id?: string): { zone: string; role: Role } | undefined {
  if (!id) return;
  for (const zone of pageZones(Number(id.split('.')[0]))) {
    const plan = illustrationPlan(zone);
    if (!plan) continue;
    const { task } = plan;
    if (task === 'keys' || task === 'grid') {
      if (plan.paper?.rows.some((row, i) => row.sheet.note && lessonExtras(zone, i, plan.page)[2] === id))
        return { zone, role: task === 'keys' ? 'keysMark' : 'gridMark' };
      if (task === 'keys' && illustrationInk(zone, plan).work === id) return { zone, role: 'keysWork' };
    }
    if (task === 'cake' && illustrationInk(zone).question === id) return { zone, role: 'question' };
    if ((task === 'cards' || task === 'cake' || task === 'links') &&
        plan.groups.some(group => group.some(cell => plan.page + '.' + cell === id)))
      return { zone, role: task === 'cake' ? 'formula' : task };
  }
}
