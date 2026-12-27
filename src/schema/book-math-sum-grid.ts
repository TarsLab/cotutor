/** 在四行四列里圈数。圈的先后和形状任意，草稿和已经圈好的组分开，方便回看、接着试。 */
import {tap,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {MathBlank,MathTool} from './book-math-lesson.ts';

export type SumGrid=Extract<MathTool,{kind:'sumGrid'}>;
export type SumGroups=Extract<MathBlank,{kind:'sumGroups'}>;
type Grid={numbers:number[];target:number};
export const gridCenter=(i:number):Point=>[122+110*(i%4),50+80*Math.floor(i/4)];
export const gridCode=(row:number[])=>[...row].sort((a,b)=>a-b).join('.');
export const gridSum=(t:Grid,row:number[])=>row.reduce((s,k)=>s+t.numbers[k],0);
export const gridText=(t:Grid,row:number[])=>row.map(k=>t.numbers[k]).join('＋');
export function neighbours(row:number[]) {
  const seen=new Set(row.slice(0,1));
  for(const a of seen)for(const b of row){
    if(Math.abs(a%4-b%4)<=1&&Math.abs(Math.floor(a/4)-Math.floor(b/4))<=1)seen.add(b);
  }
  return seen.size===4;
}
export function gridSample(t:Grid) {
  for(let a=0;a<13;a++)for(let b=a+1;b<14;b++)for(let c=b+1;c<15;c++)for(let d=c+1;d<16;d++){
    const row=[a,b,c,d];
    if(gridSum(t,row)===t.target&&neighbours(row))return row;
  }
}
export function sumGridDrawing(t:SumGrid,plan:ReturnType<typeof layout>){
  for(const i of gridSample(t)??[])plan.add('ready',tap(...gridCenter(i)),undefined,'圈住相邻的数，再看看还差多少');
}
export const groupInk=(done:number[][],draft:number[]=[]):Point[][]=>[
  ...done.map(row=>row.map<Point>(k=>[k+1,1])),...(draft.length?[draft.map<Point>(k=>[k+1,0])]:[])
];
export function readGroups(ink:Point[][]){
  const done:number[][]=[],used=new Set<string>();
  let draft:number[]=[];
  if(ink.length>33)return;
  for(const [i,stroke] of ink.entries()){
    if(!stroke.length||stroke.length>4)return;
    const mode=stroke[0][1],row=stroke.map(([x])=>x-1);
    if(stroke.some(([x,y])=>!Number.isInteger(x)||x<1||x>16||y!==mode)||new Set(row).size!==row.length)return;
    if(mode===0&&i===ink.length-1)draft=row;
    else if(mode===1&&row.length===4&&done.length<32&&!used.has(gridCode(row))){
      used.add(gridCode(row));done.push(row);
    }else return;
  }
  return {done,draft};
}
export function sumGroupsMark(b:Grid,ink:Point[][]){
  const v=readGroups(ink);
  if(v?.done.length&&!v.draft.length)return v.done.every(row=>neighbours(row)&&gridSum(b,row)===b.target)?'相邻四数达标':'再看圈出的数';
}
export function sumDescription(b:Grid,ink:Point[][]){
  const v=readGroups(ink);
  return v?v.done.map(row=>gridText(b,row)+'＝'+gridSum(b,row)+(neighbours(row)?'。':'，没有连成一片。')).join('')+
    (v.draft.length?'还选了'+gridText(b,v.draft)+'。':''):'';
}
