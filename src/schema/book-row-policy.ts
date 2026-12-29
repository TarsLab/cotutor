/** 答卷和批改按同一规则判断改一格是否要重查整行。普通课页读题面时不用带入这些规则。 */
import type { MathPart } from './book-lesson-part.ts';
import { isQuestionPlan, questionField } from './book-practice-combinations.ts';
import { sortingLayouts } from './book-sorting-tasks.ts';
import { productRows } from './book-connections.ts';
import { bookPlan as question, hasQuestionPair } from './book-activity.ts';

/** 这些行有多种分法、可交换乘数、不重复要求或开放问题。换一格后要连同本行已有的笔迹复核。 */
export function rowPolicy(zone: string, cell?: string, legacy?: (part: MathPart) => unknown) {
  const plan = question(zone);
  if (plan?.layout === 'mathLesson') {
    const joint = (part: typeof plan.parts[number]) => part.sheet ? part.sheet.joint : part.coupled || !!legacy?.(part);
    if (!cell) return plan.parts.some(joint);
    const slot = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
    return plan.parts.some((part, i) => joint(part) && plan.fields[i].includes(slot));
  }
  if (plan?.layout === 'explore') {
    if (!cell) return true;
    const i = plan.groups.findIndex(row => row.includes(cell.replace(/^\d+\./, '')));
    return !!plan.parts.filter(p => p.slots.length)[i]?.joint;
  }
  // 图尺上每次测量、每个勾选和单位可以单独订正。
  if (plan?.layout === 'lengthLesson') return !cell;
  // 相对方向两对可以交换，但四个字合在一起必须刚好各用一次。
  if (plan?.layout === 'campus') return !cell || plan.task === 'record' && plan.groups[1].includes(cell.replace(/^\d+\./, ''));
  if (plan?.layout === 'sorting') {
    // 只有自填表头的表要连带核对，旁边印有表头的一张可以逐格订正。
    return !cell || sortingLayouts[plan.task].names.length > 0 && plan.groups.at(-1)!.includes(cell.replace(/^\d+\./, ''));
  }
  if (plan?.layout === 'timesLesson') {
    if (!cell) return true;
    // 只有可交换的乘数、方向、补齐策略或自拟题要连带重查。
    return ['purple', 'cake', 'objects', 'bananas', 'rods', 'reverse', 'sixFacts', 'columns',
      'peaches', 'trays', 'cats', 'river'].includes(plan.task) || hasQuestionPair(zone, cell);
  }
  // 同一句口诀和同一图的两道除法需要一起复核，其余格可以独立订正。
  if (plan?.layout === 'sharingLesson') return !cell || plan.task === 'stories' ||
    plan.task === 'carrots' && plan.groups[1].includes(cell.replace(/^\d+\./, ''));
  if (plan?.layout === 'relations') return !cell || plan.model.kind === 'family' || hasQuestionPair(zone, cell);
  if (plan?.layout === 'practice') {
    // 任意换一只动物都要查重。换分类标准只重看第二张表。
    if (plan.task === 'homes' || plan.task === 'cars')
      return !cell || plan.groups[plan.task === 'homes' ? 0 : 1].includes(cell.replace(/^\d+\./, ''));
    if (isQuestionPlan(plan)) {
      if (!cell) return true;
      const slot = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
      if (slot < 0) return false;
      const { question } = questionField(plan, slot);
      return question.kind === 'pose' || question.form === 'split';
    }
    return hasQuestionPair(zone, cell) || plan.task === 'classify';
  }
  if (plan?.layout === 'connections' && plan.task === 'products') {
    if (!cell) return true;
    // 右边小表有两种填法。同一道乘法对应的两道除法也要一起核对。
    const id = cell.replace(/^\d+\./, '');
    return plan.groups.some((row, i) => i >= productRows - 1 && row.length > 1 && row.includes(id));
  }
  if (plan?.layout === 'review') return ['facts', 'order', 'cube'].includes(plan.task);
  if (plan?.layout === 'word') return false;
  if (plan?.layout === 'reasoning') return plan.task === 'intervals' || plan.task === 'pose';
  if (plan?.layout === 'illustration') return ['brushes', 'calendar', 'keys', 'objects', 'cake'].includes(plan.task);
  return !!plan?.whole;
}
