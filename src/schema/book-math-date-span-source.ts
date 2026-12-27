/** 约定和日期成组核对，不能把次日起算的结果配给当天。假期逐月验算，再核总天数。 */
import { z } from 'zod';
import { calendarDate,monthLength } from './book-math-calendar.ts';
import { spanRange,spanSheets,type DateSpan } from './book-math-date-span.ts';
import type { MathBlank } from './book-math-lesson.ts';
const date=z.tuple([z.int().min(1583).max(9998),z.int().min(1).max(12),z.int().min(1).max(31)])
  .refine(([y,m,d])=>d<=monthLength(y,m),'请给出真实存在的公历日期');
export const dateSpanTool=z.strictObject({
  kind:z.literal('dateSpan'),start:date,stop:date.optional(),days:z.int().min(1).max(60).optional(),
}).refine(t=>{
  if(!!t.stop===!!t.days)return false;
  const {first,last,months}=spanRange(t);
  return last>=first&&months<=3;
},'只指定结束日或天数其中一项，覆盖一至三张月历');
export function dateSpanProblem(t:DateSpan,blanks:MathBlank[],keys:string[][],coupled=false){
  const {first,last}=spanRange(t);
  const results=[calendarDate(last-1),calendarDate(last)];
  const counts=spanSheets(t).map(m=>m.selected.length);
  if(counts.length>1)counts.push(last-first+1);
  const expected=t.days?[['生产当天','生产次日'],...([1,2].map(k=>results.map(d=>String(d[k]))))]:
    counts.map(n=>[String(n)]);
  if(coupled!==!!t.days||expected.length!==blanks.length||expected.some((row,i)=>
    blanks[i].kind!==(t.days&&i===0?'choice':'digits')||keys[i].length!==row.length||row.some((s,j)=>keys[i][j]!==s)))
    return '请按起算日核对两种月、日，或按首尾都算核对逐月天数和总天数';
}
