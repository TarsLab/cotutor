/** 核定三角尺能平移到指定点，两个自由落笔位置可分开，跟学手势始终在图幅内。 */
import {z} from 'zod';
import {along,between} from './book-math-straight.ts';
import {doubleLines,squareDemo,squareModel,squareResult} from './book-math-set-square.ts';
import type {MathBlank} from './book-math-lesson.ts';

const mode=z.enum(['垂线','平行线','最短','同距','两垂线','两平行线']);
const point=z.tuple([z.int().min(68).max(712),z.int().min(40).max(300)]);
const line=z.tuple([point,point]);
export const setLineShape={kind:z.literal('setLine'),mode};
const shape=z.strictObject({kind:z.literal('setSquare'),mode,base:line,point:point.optional(),
  name:z.string().trim().min(1).max(3).optional(),detail:z.array(line).min(1).max(8).optional(),
  backdrop:z.enum(['方格','斑马线','公路']).optional(),
});
export type SetSquare=z.infer<typeof shape>;
export const setSquareTool=shape.refine(t=>{
  if(between(...t.base)<140||(!t.point)!==(t.mode==='两垂线'||t.mode==='两平行线')||!t.point&&t.name)return false;
  const g=squareModel(t);
  if(t.point&&((t.mode!=='垂线'&&g.h<60)||g.h>240))return false;
  if(g.low>-15||g.high<15||g.high-g.low<116)return false;
  if(!g.examples.every(n=>{
    const [x,y]=g.location(n);
    return x>=56&&x<=726&&y>=35&&y<=305;
  }))return false;
  if(doubleLines(t.mode)&&g.examples[1]-g.examples[0]<80)return false;
  return between(g.foot,along(...t.base,.5))<=between(...t.base)/2;
},'核对给定点和基线，给三角尺留下平移和落笔的位置');

export function setSquareProblem(t:SetSquare,blanks:MathBlank[],demo:string[],keys:string[][]) {
  if(blanks.length!==1||blanks[0].kind!=='setLine'||blanks[0].mode!==t.mode||
    keys[0].join()!==squareResult(t.mode))return '作图应按给出的直线、点和尺边核对';
  if(demo.join('|')!==squareDemo(t).join('|'))return '请检查作图步骤和数量';
}
