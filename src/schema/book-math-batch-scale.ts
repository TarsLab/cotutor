/**
 * 把 100 张纸或 100 粒大米作为一份，逐步增加到 1 亿。
 * 每次展示十个等份。实测值用原样数字串单独记，推算时转为百分之一毫米或百分之一克。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe,tap,type Point } from './book-lesson-story.ts';

export type BatchScale=Extract<MathTool,{kind:'batchScale'}>;
export const batchCount=['100','1000','1万','10万','100万','1000万','1亿'];
export const batchLabel=(t:BatchScale)=>t.material==='纸'?'张纸':'粒米';
export const sampleUnit=(t:BatchScale)=>t.material==='纸'?'毫米':'克';
export const sampleOf=(t:BatchScale)=>t.material==='纸'?'10':'2';
const valid=(s:string)=>/^(?:0|[1-9]\d{0,2})(?:\.\d{0,2})?$/.test(s);
export function sampleMeasure(t:BatchScale,s:string,i:number) {
  if(!valid(s) || !Number(s) || s.endsWith('.') || !Number.isInteger(i) || i<0 || i>6) return;
  const value=Math.round(Number(s)*100)*10**i;
  const units:[number,string][]=t.material==='纸'?[[1000000,'千米'],[1000,'米'],[10,'厘米'],[1,'毫米']]:
    [[1000000,'吨'],[1000,'千克'],[1,'克']];
  const [factor,unit]=units.find(([a])=>(a===1 || value>=100*a && value%a===0))!;
  return value/(factor*100)+unit;
}
export function sampleInk(s:string,i:number):Point[][] {
  return s?[[[i+1,40]],...Array.from(s,(k,j):Point[]=>[[j+1,50+'0123456789.'.indexOf(k)]])]:[];
}
export function readSample(ink:Point[][]) {
  if(ink.length<2 || ink.length>7 || ink.some(row=>row.length!==1)) return;
  const [[x,y]]=ink[0], index=x-1;
  if(!Number.isInteger(index) || index<0 || index>6 || y!==40) return;
  let s='';
  for(let i=1;i<ink.length;i++){
    const [a,b]=ink[i][0],digit='0123456789.'[b-50];
    if(i!==a || !digit) return;
    s+=digit;
  }
  if(valid(s) && (!index || Number(s)>0&&!s.endsWith('.'))) return {s,index};
}
export function sampleRecord(t:BatchScale,ink:Point[][]) {
  const a=readSample(ink);
  if(!a) return;
  const to=sampleMeasure(t,a.s,a.index);
  if(to) return '100'+batchLabel(t)+'约'+a.s+sampleUnit(t)+(a.index?'，推到'+batchCount[a.index]+batchLabel(t)+'约'+to:'');
}
export const batchDemo=(t:BatchScale)=>t.material==='纸'?['1万张约100厘米，即1米','1亿张约10000米，即10千米']:
  ['100粒按2克估计','1亿粒约2000000克，即2吨'];
export const batchKeys=(t:BatchScale)=>t.material==='纸'?
  [['1米','100厘米','100cm','1m','1000毫米','1000mm','10分米','10dm'],['10000米','10千米','10公里','10000m','10km','1万米','1000000厘米','1000000cm']]:
  [['2吨','2t','2000千克','2000公斤','2000kg','2000000克','2000000g']];
export function batchScaleDrawing(t:BatchScale,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(120,179),undefined,'先量100'+batchLabel(t));
  for(let i=1;i<=6;i++) plan.add('move',swipe([197,175],[630,175]),undefined,
    '十份拼在一起，一共'+batchCount[i]+batchLabel(t));
}
export function batchScaleRevealed(t:BatchScale,step:number,cells:string[]){
  return t.material==='纸'&&step>=3?cells.slice(0,1):[];
}
