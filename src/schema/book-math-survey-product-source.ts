/** 检查示范用数、答格次序和单位。独立作答用同一道题的数量关系，不限制为示例。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { surveySample, type SurveyProduct } from './book-math-survey-product.ts';

const factor = z.int().min(1).max(999);
export const surveyProductTool = z.strictObject({
  kind:z.literal('surveyProduct'), mode:z.enum(['果价','路程','配数']),
  item:z.enum(['苹果','香蕉','橘子','葡萄']).optional(),
  weight:z.string().regex(/^(?:0|[1-9]\d?)(?:\.\d{1,2})?$/).refine(x => Number(x)>0).optional(),
  factors:z.tuple([factor,factor]).optional(), places:z.int().min(1).max(6).optional(),
}).refine(t => (t.mode === '果价') === !!t.item && !!t.item === !!t.weight &&
  (t.mode === '配数') === !!t.factors && !!t.factors === !!t.places, '请分别提供品种与千克数，或已知的乘法与移动位数');
export function surveyProductProblem(t: SurveyProduct, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const ex = surveySample(t);
  if (demo.join('|') !== ex.demo.join('|') || ex.values.length !== blanks.length ||
    blanks.some((b,i) => b.kind !== 'decimalKeys' || b.mode !== '等值' || keys[i].join() !== ex.values[i] ||
      b.suffix !== (t.mode === '路程' ? '千米' : t.mode === '果价' ? i ? '元' : '元/千克' : undefined)))
    return '按所填数据组织一组示例，单位须和原表一致';
}
