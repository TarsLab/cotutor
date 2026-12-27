/** 年历只给示例中的公历年、月、日。孩子自选的日期不下发给老师，也不充当书上空格的标准答案。 */
import { z } from 'zod';
import { monthLength } from './book-math-calendar.ts';
import type { Almanac } from './book-math-almanac.ts';
import type { MathBlank } from './book-math-lesson.ts';

const year=z.int().min(1583).max(9999);
export const almanacTool=z.strictObject({
  kind:z.literal('almanac'),
  view:z.discriminatedUnion('mode',[
    z.strictObject({mode:z.literal('year'),year}),
    z.strictObject({mode:z.literal('february'),years:z.array(year).min(2).max(12)}),
    z.strictObject({mode:z.literal('knuckles'),month:z.int().min(1).max(12).refine(n=>n!==2,'二月天数需要年份').optional()}),
    z.strictObject({mode:z.literal('arrange'),year,month:z.int().min(1).max(12),day:z.int().min(1).max(31),
      tryYear:z.enum(['今年','明年'])}),
  ]),
}).refine(({view:v})=>v.mode==='february'?new Set(v.years).size===v.years.length:
  v.mode!=='arrange'||v.day<=monthLength(v.year,v.month),'请选不同年份，示例日期应当真实存在');

export function almanacProblem({view:v}:Almanac,blanks:MathBlank[],keys:string[][]){
  if(!blanks.length)return;
  const expected=v.mode==='year'?[12,7,4,monthLength(v.year,2)].map(String):
    v.mode==='february'?v.years.map(y=>String(monthLength(y,2))):
    v.mode==='knuckles'&&v.month?[String(monthLength(2023,v.month))]:[];
  if(blanks.length!==expected.length||blanks.some((b,i)=>b.kind!=='digits'||keys[i].length!==1||keys[i][0]!==expected[i]))
    return '年历依次核对月数、大小月个数、二月天数。比较二月按年份核对天数。按拳头数的月份核对大小月，自制月历只供试一试';
}
