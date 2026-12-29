/** 变换前后同一个数用同色，换位后再显示运算符和括号。小数举例预览跟着原格更新。 */
import {lawForms,type OperationLaw} from '../../../schema/legacy-math/operation-law.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {decimalKeysMark} from '../../../schema/legacy-math/decimal-keys.ts';
import {lawDisplay} from './law-motion.ts';

export const OperationLawPicture = { lawDisplay };

// 题面只显示手边正在填的数。算式按原来的顺序和括号排，不替学生交换数字或相加。
export function DecimalExamplePreview({tool,inks}:{tool:OperationLaw;inks:Point[][][]}){
  const values=inks.map(s=>decimalKeysMark('等值',s));
  let n=0;
  const next=()=>values[n]||'①②③④⑤⑥'[n];
  const rows=lawForms(tool).map(line=>line.replace(/[abc]/g,()=>{const v=next();n++;return v;}));
  return <div style={{textAlign:'center',overflowWrap:'anywhere',lineHeight:1.5,fontVariantNumeric:'tabular-nums'}} aria-live="polite">
    {rows[0]}<wbr/>＝{rows[1]}<wbr/>＝{values[n]||'？'}</div>;
}
