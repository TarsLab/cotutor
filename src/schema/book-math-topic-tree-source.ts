/** 结构图每张卡片独立保存。按教师选定的整理角度逐支核对，演示中的例子和独立练习分开。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';

const title=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^、\r\n]+$/);
export const topicTreeTool=z.strictObject({
  kind:z.literal('topicTree'), root:title(6),
  branches:z.array(z.strictObject({name:title(8),example:title(10)})).min(2).max(3)
}).refine(t=>new Set([t.root,...t.branches.flatMap(b=>[b.name,b.example])]).size===1+t.branches.length*2,
  '主题、分支与各自的例子要能区分');
export type TopicTree=z.infer<typeof topicTreeTool>;
export function treeDemo(t:TopicTree,blanks:MathBlank[],keys:string[][]){
  return t.branches.map(b=>blanks.filter((_,i)=>keys[i]?.[0]===b.name).map(a=>a.label).join('、')+'归入“'+b.name+'”。');
}
export function topicTreeProblem(t:TopicTree,blanks:MathBlank[],demo:string[],keys:string[][]){
  const names=t.branches.map(b=>b.name);
  const all=new Set([t.root,...t.branches.flatMap(b=>[b.name,b.example])]);
  for(const [i,b] of blanks.entries()){
    if(b.kind!=='choice'||b.many||b.onPage||b.suffix||b.label.length>14||all.has(b.label)||
       !sameMathValues(b.choices,names)||keys[i]?.length!==1||!names.includes(keys[i][0]))
      return '每张新卡片单独选择一个分支，按图上顺序给出分支名';
    all.add(b.label);
  }
  if(names.some(n=>!keys.some(k=>k[0]===n))||treeDemo(t,blanks,keys).join('|')!==demo.join('|'))
    return '结构图每支至少有一张卡片，示范按分支给出归类结果';
}
