/** 顶点、边和弧线的连接关系是题面。按直边推得作答的落点和角的名称，卷面不附正确标记。 */
import { z } from 'zod';
import { between } from './book-math-straight.ts';
import { cornerDemo, cornerList, cornerTargets, tagAnswers, type Corners } from './book-math-corners.ts';
import type { MathBlank } from './book-math-lesson.ts';

const knot=z.tuple([z.int().min(60).max(740),z.int().min(42).max(298)]);
const control=z.tuple([z.int().min(0).max(800),z.int().min(0).max(340)]);
const index=z.int().min(0).max(19);
export const tagsShape={
  kind:z.literal('tags'),count:z.int().min(1).max(16),mode:z.enum(['标角','标直角','指角','分类']),
};
export const cornersTool=z.strictObject({
  kind:z.literal('corners'),mode:z.enum(['认角','标角','标直角','指角','分类','数角','数直角']),
  points:z.array(knot).min(2).max(20),
  edges:z.array(z.tuple([index,index])).max(25),
  curves:z.array(z.tuple([index,control,control,index])).min(1).max(10).optional(),
}).refine(({points,edges,curves})=>{
  const pairs=new Set<string>();
  for (const [i,j] of [...edges,...(curves??[]).map(([a,,,b])=>[a,b])]){
    const key=i<j?i+'-'+j:j+'-'+i;
    if(pairs.has(key) || !points[i] || !points[j] || between(points[i],points[j])<42) return false;
    pairs.add(key);
  }
  return pairs.size>0;
},'线段、曲线不能重复或越出图中的点');

export function cornersProblem(t:Corners, blanks:MathBlank[], demo:string[], keys:string[][]) {
  const list=cornerList(t), n=cornerTargets(t).length;
  if(!list.length || list.length>16 || (t.mode==='认角' && n>1) ||
    (t.mode==='指角'||t.mode==='分类') && !n) return '图中可指的角与题意不符';
  if(list.some(w=>w.at[0]<27 || w.at[0]>773 || w.at[1]<23 || w.at[1]>317)) return '请给角留出可按的位置';
  if(demo[0]!==cornerDemo(t)) return '图中的角与示范不符';
  if(!blanks.length) return;
  const first=blanks[0];
  const matches=(k:number,v:string)=>keys[k]?.length===1 && keys[k][0]===v;
  if(t.mode==='数角'||t.mode==='数直角'){
    if(first.kind!=='digits' || !matches(0,String(n)) || blanks.length>2 || blanks.length===2 &&
      (blanks[1].kind!=='digits' || !matches(1,String(t.edges.length)))) return '图中角或边的数量有误';
  }else if(t.mode==='认角'){
    if(blanks.length!==1 || first.kind!=='choice' || !matches(0,cornerDemo(t))) return '能否组成角须由两条直边决定';
  }else{
    const expected=tagAnswers(t);
    if(first.kind!=='tags' || first.mode!==t.mode || first.count!==list.length || !keys[0] ||
      expected.length!==keys[0].length || !expected.every(v=>keys[0].includes(v))) return '角的标记和题图不符';
    if(blanks.length>2 || blanks.length===2 && (blanks[1].kind!=='digits' || !matches(1,String(n))))
      return '数出的角和标记的角要一致';
    if(list.some(({at},i)=>list.slice(0,i).some(w=>between(w.at,at)<48))) return '点按的两个角靠得太近';
  }
}
