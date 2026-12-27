/** 对照两列名单分三区。若题目只给个数，公共部分不能超过较小的那一组。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { allNames,byRegion,memberKey,type Venn } from './book-math-venn.ts';
const list=z.array(z.string().regex(/^[\p{Script=Han}]{2,3}$/u)).min(2).max(6)
  .refine(a=>new Set(a).size===a.length);
const names={left:list,right:list};
const label=z.string().trim().min(1).max(5).regex(/^\S+$/);
const n=z.int().min(1).max(15);
export const vennTool=z.strictObject({kind:z.literal('venn'),a:label,b:label,data:z.discriminatedUnion('mode',[
  z.strictObject({mode:z.literal('名单'),...names}),
  z.strictObject({mode:z.literal('个数'),left:n,right:n,both:n}).refine(t=>t.both<=t.right&&t.right<=t.left),
])}).refine(t=>t.a!==t.b,'两组用不同名称');
export const membersShape={kind:z.literal('members'),...names};
export function vennProblem(t:Venn,blanks:MathBlank[],keys:string[][]){
  const d=t.data;
  if(d.mode==='个数'){
    if(blanks.length!==1||blanks[0].kind!=='digits'||keys[0].length!==1||keys[0][0]!==String(d.left+d.right-d.both))
      return '两组个数相加后扣掉一份公共部分';
    return;
  }
  if(!blanks.length)return;
  const [b,count]=blanks;
  if(blanks.length>2||b.kind!=='members'||b.left.join()!==d.left.join()||b.right.join()!==d.right.join()||
    keys[0].length!==1||keys[0][0]!==memberKey(byRegion(d))||count&&
    (count.kind!=='digits'||keys[1].length!==1||keys[1][0]!==String(allNames(d).length)))return '两圈的每个人须放对位置，重名者只计一人';
}
