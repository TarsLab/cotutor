/** 图中有字母时允许长线段和短线段共存。无字母时用编号标在每段中间，给相邻按钮留距离。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {between} from './book-math-straight.ts';
import {centerEdge,colorCount,edgeAnswers,edgeDemo,edgeRelations} from './book-math-edge-sort.ts';
import {pairType} from './book-math-line-pair.ts';

const point=z.tuple([z.int().min(65).max(723),z.int().min(35).max(305)]);
const edge=z.tuple([point,point]);
const size=z.int().min(2).max(16);
export const edgeGroupsShape={kind:z.literal('edgeGroups'),size,paint:z.boolean()};
const shape=z.strictObject({
  kind:z.literal('edgeSort'),mode:z.enum(['找垂直','找平行','涂平行']),
  edges:z.array(edge).min(2).max(16),names:z.array(z.string().regex(/^[A-Z]{2}$/)).min(2).max(16).optional(),
  want:z.union([z.literal(1),z.literal(2)]).optional(),count:z.literal(true).optional(),
  guides:z.array(z.array(point).min(2).max(18)).min(1).max(10).optional(),
  curves:z.array(z.tuple([point,point,point,point])).min(1).max(6).optional(),
});
export type EdgeSort=z.infer<typeof shape>;
export const edgeSortTool=shape.refine(t=>{
  const groups=edgeRelations(t), paint=t.mode==='涂平行',names=t.names;
  if(groups.length<(t.want??1)||groups.length>(paint?colorCount:16)||t.want&&(paint||t.count)||
    edgeAnswers(t).length>32||names&&(new Set(names).size!==t.edges.length||names.length!==t.edges.length))return false;
  const labels=new Map<string,string>();
  for(const [i,e] of t.edges.entries()){
    if(between(...e)<40)return false;
    for(const [j,p]of e.entries()) if(names) {
      const c=names[i][j];
      if(labels.has(c)&&labels.get(c)!==p.join())return false;
      labels.set(c,p.join());
    }
    for(let k=0;k<i;k++){
      const r=t.edges[k];
      if(!names&&between(centerEdge(t,i),centerEdge(t,k))<49 ||
        paint&&pairType([...e,...r])==='重合'||e.every(p=>r.some(q=>!between(p,q))))return false;
    }
  }
  return true;
},'核对线段、标记位置与能取的组数。涂色不能混用同一直线上的长短段');
export function edgeSortProblem(t:EdgeSort,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const [b,c]=blanks;
  if(blanks.length!==(t.count?2:1)||b.kind!=='edgeGroups'||b.size!==t.edges.length||
    b.paint!==(t.mode==='涂平行')||!sameMathValues(keys[0],edgeAnswers(t)))return '按图核对线段的分组和取法';
  if(t.count&&(c.kind!=='digits'||keys[1].join()!==String(edgeRelations(t).length)))return '线段分组数有误';
  if(!sameMathValues(demo,edgeDemo(t)))return '请按线段名给出示范';
}
