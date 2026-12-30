/** 答卷和批改按同一规则判断改一格是否要重查整行。普通课页读题面时不用带入这些规则。 */
import { paperInfo, bookPlan as question } from './book-activity.ts';

/** 不传格名时询问整题是否按组出凭据。独立卷的联判范围由随书原组表给出。 */
export function dependsOnRow(zone: string, cell?: string) {
  const plan = question(zone);
  if (plan?.layout === 'mathLesson') {
    if (!cell) return plan.parts.some(p => p.sheet.joint);
    const slot = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
    return plan.parts.some((part, i) => part.sheet.joint && plan.fields[i].includes(slot));
  }
  const joint = paperInfo(plan)?.jointGroups;
  if (!plan || !joint) return false;
  if (!cell) return true;
  const id = cell.replace(/^\d+\./, '');
  return !!joint[plan.groups.findIndex(row => row.includes(id))];
}
