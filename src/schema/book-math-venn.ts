/**
 * 两圈重叠可用姓名或同样大小的圆点。数实际对象时，交集里的每个对象在图上只占一个位置。
 * 孩子的原笔一人一条，第一列是姓名序号，第二列是左、中、右三个位置，均从一开始。
 */
import { drag,tap,swipe,type Point } from './book-lesson-story.ts';
import type { MathTool,MathBlank } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

export type Venn=Extract<MathTool,{kind:'venn'}>;
export type Members=Extract<MathBlank,{kind:'members'}>;
export type Names=Pick<Members,'left'|'right'>;
export const allNames=(b:Names)=>[...new Set([...b.left,...b.right])];
export const byRegion=(b:Names)=>[
  b.left.filter(n=>!b.right.includes(n)),b.left.filter(n=>b.right.includes(n)),b.right.filter(n=>!b.left.includes(n)),
];
export function memberPlaces(b:Names,ink:Point[][]){
  const pool=allNames(b),placed=new Map<string,number>();
  for(const row of ink){
    if(row.length!==1)return;
    const [i,j]=row[0],name=pool[i-1];
    if(!name || !Number.isInteger(i) || ![1,2,3].includes(j) || placed.has(name))return;
    placed.set(name,j-1);
  }
  return [0,1,2].map(g=>pool.filter(n=>placed.get(n)===g));
}
export const memberKey=(groups:string[][])=>groups.map(a=>a.join('、')||'空').join('／');
export function memberMark(b:Names,ink:Point[][]){
  const groups=memberPlaces(b,ink);
  if(groups&&ink.length===allNames(b).length)return memberKey(groups);
}
export function moveMember(b:Names,ink:Point[][],name:string,place:number):Point[][]{
  const k=allNames(b).indexOf(name)+1;
  if(!k||![0,1,2].includes(place))return ink;
  const rows=memberPlaces(b,ink)?ink:[];
  const rest=rows.filter(r=>r[0][0]!==k);
  return rows.some(r=>r[0][0]===k&&r[0][1]===place+1)?rest:[...rest,[[k,place+1]]];
}
export function vennMoves(t:Venn){
  if(t.data.mode==='名单')return [
    [swipe([220,80],[220,280]),'读左列'],[swipe([580,80],[580,280]),'读右列'],
    [tap(400,165),'连同名'],[drag([580,168],[452,168]),'合成两圈'],[tap(400,174),'看中间'],
  ] as const;
  return [
    [tap(206,179),'看左边'],[tap(594,179),'看右边'],[drag([594,176],[471,176]),'合并相同的'],[tap(403,180),'每个只算一次'],
  ] as const;
}
export function vennDrawing(t:Venn,plan:LessonLayout){
  for(const [action,note] of vennMoves(t))plan.frames.push({phase:action.gesture==='drag'?'move':'group',action,note});
}
