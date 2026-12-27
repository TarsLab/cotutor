/** 竖式题只给原数和运算符，校验实际位数、进退位后的结果和验算方向。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {columnWork,type DecimalColumn} from './book-math-decimal-column.ts';
export const columnSeatShape={kind:z.literal('columnSeat'),rows:z.int().min(2).max(3)};
const form=z.strictObject({kind:z.literal('decimalColumn'),values:z.array(z.string().regex(/^(0|[1-9]\d{0,3})(\.\d{1,3})?$/)).min(2).max(3),
  sign:z.enum(['+','−']),arrange:z.literal(true).optional(),verify:z.literal(true).optional()});
function possible(t:z.infer<typeof form>){
  if(!t.values.some(n=>n.includes('.'))||t.values.length!==2&&(t.sign==='−'||t.verify))return false;
  const w=columnWork(t);
  return w.n<=7&&w.valid;
}
export const decimalColumnTool=form.refine(possible,'小数竖式支持两数相加减或三数相加，差不能为负，验算只用两数');
export function decimalColumnProblem(t:DecimalColumn,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=columnWork(t),offset=Number(!!t.arrange),s=blanks[0],b=blanks[offset],v=blanks[offset+1];
  if(t.arrange&&(s?.kind!=='columnSeat'||s.rows!==t.values.length||keys[0].join()!==Array(s.rows-1).fill('对齐').join('、')))
    return '独立竖式要保留各行位置';
  if(blanks.length!==offset+1+Number(!!t.verify)||b?.kind!=='decimalKeys'||b.mode!=='等值'||keys[offset].join()!==w.result||
    demo.join('|')!==w.demo.join('|'))return '请核对小数竖式得数和验算';
  if(t.verify&&(v.kind!=='choice'||v.many||v.choices.join()!==w.choices.join()||keys[offset+1].join()!==w.check))
    return '请从得数和第二个数反求第一个数';
}
