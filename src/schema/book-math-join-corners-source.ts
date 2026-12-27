/** 角要拼成平角或周角。题稿只给形状，检查所拼成角的名称和度数，避免把大小与顶点数混淆。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {cornerShapes,joinWork,type JoinCorners} from './book-math-join-corners.ts';
export const joinCornersTool=z.strictObject({kind:z.literal('joinCorners'),shape:z.enum(cornerShapes)});
export function joinCornersProblem(t:JoinCorners,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {total,kind,line}=joinWork(t),[a,b]=blanks;
  if(blanks.length!==2||a.kind!=='choice'||a.many||b.kind!=='digits'||b.suffix!=='°'||keys[0].join()!==kind||
    keys[1].join()!==String(total)||demo.join()!==line)return '拼角后请核对名称和内角和';
}
