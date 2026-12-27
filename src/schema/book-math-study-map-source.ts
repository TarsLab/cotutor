/** 复习结构图的主题和词卡不能重名。试画不设置标准答案，纸上只记孩子放过的词和写过的笔画。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import type { StudyMap } from './book-math-study-map.ts';
const phrase=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
export const studyMapTool=z.strictObject({
  kind:z.literal('studyMap'),topic:phrase(5),
  rows:z.array(z.strictObject({name:phrase(6),example:phrase(11)})).min(2).max(5),
}).refine(t=>new Set([t.topic,...t.rows.map(r=>r.name)]).size===t.rows.length+1,'主题和各分支要能分开辨认');
export function studyMapProblem(_t:StudyMap,blanks:MathBlank[],_keys:string[][]){
  if(blanks.length)return '自己画知识图不设固定答案格';
}
