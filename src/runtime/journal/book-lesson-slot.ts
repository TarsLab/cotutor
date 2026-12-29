/** 交卷、独立编辑和随书判据都以书页原格找小问。观察问不占格，不能直接用行号。 */
import type { MathLessonPlan } from '../../schema/book-activity.ts';

export function mathSlot(plan: MathLessonPlan, cell: string) {
  const slot = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
  const i = plan.fields.findIndex(field => field.includes(slot));
  if (i < 0) return;
  const part = plan.parts[i], column = plan.fields[i].indexOf(slot);
  return { part, column, blank: part.blanks[column] };
}
