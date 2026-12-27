/** 平均数可以没有一个原数刚好等于它。整数组先检查是否整除，再核对参与计算的项数与作答顺序。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {meanWork,type MeanPile} from './book-math-mean-pile.ts';
const values=z.array(z.int().min(0).max(999)).min(2).max(7);
const small=values.refine(v=>Math.max(...v)<=20&&Math.max(...v)>Math.min(...v)&&v.reduce((a,b)=>a+b,0)%v.length===0);
export const pourMovesShape={kind:z.literal('pourMoves'),values:small};
export const meanPileTool=z.strictObject({kind:z.literal('meanPile'),mode:z.enum(['分一分','合计','填表','去两端']),
  values,unit:z.string().trim().min(1).max(4),names:z.array(z.string().trim().min(1).max(3)).min(2).max(7)
}).refine(t=>{
  if(t.names.length!==t.values.length||new Set(t.names).size!==t.names.length)return false;
  if(t.mode==='分一分'&&!small.safeParse(t.values).success||t.mode==='去两端'&&t.values.length<4)return false;
  const v=t.values.slice().sort((a,b)=>a-b);
  const kept=t.mode==='去两端'?v.slice(1,-1):v;
  return kept.reduce((a,b)=>a+b,0)%kept.length===0;
},'请核对数据与名称，平均数应为整数，移多补少每组至多二十个');
export function meanPileProblem(t:MeanPile,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=meanWork(t);
  if(blanks.length!==w.keys.length||demo.join('|')!==w.demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==w.keys[i]||(i===0&&t.mode==='分一分'?b.kind!=='pourMoves'||b.values.join()!==t.values.join():b.kind!=='digits')))
    return '请核对平均数的原始数据、总数和份数';
}
