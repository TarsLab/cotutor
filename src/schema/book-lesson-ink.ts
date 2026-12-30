/** 原书和答卷共用的笔迹分类。书页只需区分手写与操作，不在首屏加载点列解码器。 */
import type { MathBlank } from './book-lesson-part.ts';
export type { MathBlank } from './book-lesson-part.ts';

/** 选择和操作记录可以直接读取，其余格交给识图转写。 */
export const localMathBlank = (blank: MathBlank) =>
  blank.kind === 'choice' || blank.kind === 'record';

/** 书页只回显有原格的操作记录。按整道题的原格映射取位置，观察小问也占序号。 */
export function pageOptions(plan: Pick<import('./book-activity.ts').MathLessonPlan, 'parts' | 'fields' | 'groups' | 'printed'>) {
  const ids = plan.groups.flat(), visible = new Set(plan.printed);
  const options = new Map<string, MathBlank>();
  plan.parts.forEach((part, i) => part.blanks.forEach((blank, j) => {
    const id = ids[plan.fields[i][j]];
    if (visible.has(id) && localMathBlank(blank) && (blank.kind !== 'choice' || blank.onPage)) options.set(id, blank);
  }));
  return options;
}
