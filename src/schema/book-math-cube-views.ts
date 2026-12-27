/** 积木正投影、按视图搭建和分层计数。斜视图中的遮挡不改变列高，左面看时纸面的左边对应后排。 */
import type {Solid} from './book-math-observe.ts';
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
export type CubeViews=Extract<MathTool,{kind:'cubeViews'}>;
export type CubeMarks=Extract<MathBlank,{kind:'cubeMarks'}>;
export const cubeSides=['前','上','左'] as const;
export type CubeSide=typeof cubeSides[number];
export type Matrix=number[][];
export const cubeRows=(s:string):Matrix=>s.split('/').map(row=>[...row].map(Number));
export const cubeCode=(m:Matrix)=>m.map(row=>row.join('')).join('/');
const transpose=(m:Matrix)=>m[0].map((_,i)=>m.map(row=>row[i]));
const highest=(m:Matrix)=>m.map(row=>Math.max(...row));
const floor=(m:Matrix,k:number)=>m.map(row=>row.map(h=>Number(h>=k)));
export function trimCubes(m:Matrix){
  const trim=(a:Matrix)=>{
    const first=a.findIndex(r=>r.some(Boolean));
    return first<0?[]:a.slice(first,a.length-[...a].reverse().findIndex(r=>r.some(Boolean)));
  };
  const used=trim(m);
  return used.length?transpose(trim(transpose(used))):[];
}
function wall(heights:number[]){
  const h=Math.max(...heights);
  return Array.from({length:h},(_,i)=>heights.map(k=>Number(k>=h-i)));
}
export function cubeFaces(m:Matrix,beam=false){
  if(!m.length)return ['','',''];
  const faces=[wall(highest(transpose(m))),floor(m,1),wall(highest(m))];
  if(beam){
    faces[0].at(-1)!.fill(2);
    faces[1][0]=m[0].map(n=>n===1?2:1);
    faces[2].at(-1)!.fill(2);
  }
  return faces.map(cubeCode);
}
export const cubeFace=(s:string,side:CubeSide,beam=false)=>cubeFaces(cubeRows(s),beam)[cubeSides.indexOf(side)];
export const layerCount=(m:Matrix)=>Array.from({length:Math.max(...m.flat())},(_,i)=>floor(m,i+1).flat().filter(Boolean).length);
export function cubeObjects(m:Matrix,beam=false,layer=0):Solid[] {
  const blocks:Solid[]=[];
  if(beam)blocks.push({shape:'方块',at:[(m[0].length-1)/2,0,0],size:[m[0].length,1,1],paint:'木'});
  for(const [z,row] of m.entries())for(const [x,h] of row.entries())for(let i=Number(beam);i<h;i++){
    if(layer&&i+1>layer)break;
    blocks.push({shape:'方块',at:[x,-i,z],size:[1,1,1],paint:layer&&layer===i+1?'蓝':'薄荷'});
  }
  return blocks;
}
// 在俯视图占用的位置取前、左两种限制中较小的高度。若它仍够不到某个目标，便不存在可行摆法。
export function assembleFaces(faces:string[]){
  if(faces.length!==3)return;
  const [front,top,left]=faces.map(cubeRows);
  if(!top[0]||top[0].length!==front[0].length||top.length!==left[0].length)return;
  const columns=(m:Matrix)=>transpose(m).map(col=>col.filter(Boolean).length);
  const x=columns(front),z=columns(left);
  const m=top.map((row,j)=>row.map((v,i)=>v?Math.min(x[i],z[j]):0));
  if(cubeFaces(trimCubes(m)).join('|')===faces.join('|'))return m;
}
export function cubeInk(m:Matrix):Point[][] {
  const out:Point[][]=[];
  m.forEach((row,i)=>row.forEach((v,j)=>{if(v)out.push([[i*row.length+j+1,v]]);}));
  return out;
}
export function readCubes(b:CubeMarks,ink:Point[][]){
  const m=Array.from({length:b.rows},()=>Array<number>(b.cols).fill(0));
  if(ink.length>b.rows*b.cols)return;
  for(const row of ink){
    if(row.length!==1)return;
    const [[k,v]]=row,i=Math.floor((k-1)/b.cols),j=(k-1)%b.cols;
    if(!Number.isInteger(k)||!Number.isInteger(v)||k<1||i>=b.rows||v<1||v>b.limit||m[i][j])return;
    m[i][j]=v;
  }
  return m;
}
export function cubeMarksMark(b:CubeMarks,ink:Point[][]){
  const raw=readCubes(b,ink);
  if(!raw?.length||!ink.length)return;
  const m=trimCubes(raw);
  return b.limit===1?cubeCode(m):cubeFaces(m).join('|');
}
export function describeCubes(b:CubeMarks,ink:Point[][]){
  const m=readCubes(b,ink);
  return m&&ink.length?(b.limit===1?'从上到下涂格，1为涂色，0为空。':'从后排到前排，每个数字是该列的层数。')+cubeCode(m)+'。':'';
}
export const cubeLabels=['①','②','③','④','⑤','⑥'];
export function cubeSelection(models:string[],side:CubeSide,look:string){
  const faces=models.map(m=>cubeFace(m,side));
  return faces.flatMap((s,i)=>(look==='相同'?faces.filter(x=>x===s).length>=2:s===look)?[cubeLabels[i]]:[]);
}
export function cubeLinks(s:string,beam:boolean,pictures:string[]){
  return cubeFaces(cubeRows(s),beam).map((face,i)=>'ABC'[i]+'DEF'[pictures.indexOf(face)]).join(',');
}
export function cubeViewsDrawing(t:CubeViews,plan:ReturnType<typeof layout>){
  if(t.mode==='分层'){
    for(const _ of layerCount(cubeRows(t.models![0])))plan.add('move',swipe([244,257],[244,88]),undefined,'只数这层，别漏掉被挡住的部分');
  }else if(t.mode==='连线'){
    for(const side of cubeSides)plan.add('turn',swipe([533,261],[721,261]),undefined,'从'+side+'面看，再找相应的图');
  }else if(t.mode==='搭建'){
    plan.add('ready',tap(398,145),undefined,'看俯视图找占地的格子');
    plan.add('move',tap(161,145),undefined,'看正面图找高的一列');
    plan.add('move',tap(639,145),undefined,'从左面核对前后排的高度');
  }else{
    plan.add('ready',tap(398,147),undefined,'先看积木摆在哪几排');
    plan.add('turn',swipe([261,287],[535,287]),undefined,'换到指定的位置');
    plan.add('ready',tap(399,141),undefined,'看哪些方格重合，哪些露出来');
  }
}
