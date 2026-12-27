/** 实测不下发固定气温。只检查完整一周的天数和两种平均量的算法。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import type {LocalWeek} from './book-math-local-week.ts';
export const localWeekTool=z.strictObject({kind:z.literal('localWeek')});
export function localWeekProblem(_t:LocalWeek,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(blanks.length!==1||blanks[0].kind!=='digits'||keys[0].join()!=='7'||
    demo.join('|')!=='7天最高气温之和÷7|7天最低气温之和÷7')return '实测的一周用七天的同类数据求平均数';
}
