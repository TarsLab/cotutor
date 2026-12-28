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
// 只检查题干指定的视图。底板上的每列从桌面向上连续放置，相邻两列共用面才算相连。
export type CubeGoal = NonNullable<CubeViews['goal']>;
export const cubeBuildRule = (g:CubeGoal)=>g.top?'前上':g.front?'前面':'块数';
export const cubeBuildKey = (g:CubeGoal)=>[g.count,g.front,g.top].filter(Boolean).join('|');

// 正面图上每格至少要一块。保持各列同高时，新增一排至少还要一块。
export function cubeBuildBoard(g:CubeGoal) {
  const front=g.front&&cubeRows(g.front);
  const withDepth=front ? g.count-front.flat().filter(Boolean).length+1 : 4;
  return {cols:front?front[0].length:4,rows:g.top?cubeRows(g.top).length:Math.max(1,Math.min(6,withDepth)),
    limit:front?Math.max(2,front.length):4};
}

function joined(m:Matrix){
  const todo=new Set<number>(),w=m[0].length;
  m.forEach((row,i)=>row.forEach((v,j)=>{if(v)todo.add(i*w+j);}));
  const visit=(i:number,j:number)=>{
    if(j<0||j>=w||!todo.delete(i*w+j))return;
    visit(i-1,j); visit(i+1,j); visit(i,j-1); visit(i,j+1);
  };
  const first=todo.values().next().value;
  if(first===undefined)return false;
  visit(Math.floor(first/w),first%w);
  return todo.size===0;
}

// 正面图指定各列最大高度。有上面图时，每个足迹先放一块，并让每列的一摞达到指定高度。
// 其余积木从后向前补进已有高度内。只构造一种示范，核对时不要求与示范同形。
export function cubeBuildExample(g:CubeGoal,board:Pick<CubeMarks,'rows'|'cols'|'limit'>):Matrix|undefined {
  const {rows,cols,limit}=board;
  const top=g.top?cubeRows(g.top):undefined;
  const heights=g.front?transpose(cubeRows(g.front)).map(c=>c.filter(Boolean).length):undefined;
  if(heights&&(heights.length>cols||heights.some(h=>!h||h>limit)||cubeCode(wall(heights))!==g.front))return;
  if(top&&(!heights||top.length>rows||top[0].length!==heights.length||!joined(top)))return;
  const m=Array.from({length:rows},()=>Array<number>(cols).fill(0));
  let left=g.count;
  if(!heights){
    for(let k=0;k<limit;k++)for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      if(left>0){m[i][j]++;left--;}
    }
  }else{
    for(const [j,h] of heights.entries()){
      const first=top?top.findIndex(r=>r[j]===1):0;
      if(first<0)return;
      for(let i=0;i<rows;i++){
        const n=i===first?h:top?.[i]?.[j]??0;
        m[i][j]=n;
        left-=n;
      }
    }
    if(left<0)return;
    for(let i=0;i<rows&&left;i++)for(const [j,h] of heights.entries()){
      if(top&&!m[i][j])continue;
      const n=Math.min(left,h-m[i][j]);
      m[i][j]+=n;
      left-=n;
    }
  }
  if(left||!joined(m))return;
  return m;
}

export function cubeMarksMark(b:CubeMarks,ink:Point[][]){
  const raw=readCubes(b,ink);
  if(!raw?.length||!ink.length)return;
  const m=trimCubes(raw);
  if(b.check){
    if(!joined(m))return '分开';
    const [front,top]=cubeFaces(m);
    return cubeBuildKey({count:m.flat().reduce((a,x)=>a+x,0),front:b.check==='块数'?undefined:front,
      top:b.check==='前上'?top:undefined});
  }
  return b.limit===1?cubeCode(m):cubeFaces(m).join('|');
}
export function describeCubes(b:CubeMarks,ink:Point[][]){
  const m=readCubes(b,ink);
  return m&&ink.length?(b.limit===1?'从上到下涂格，1为涂色，0为空。':'从后排到前排，每个数字是该列的层数。')+cubeCode(m)+'。':'';
}
// 初始视图只有一层。以每次添一块的方式列出平铺的连通摆法，只消去平移，转动和翻面后要重新判断。
// 备选答案逐列对齐，“另外一个方向”由孩子自己选，图必须来自同一组积木。
export function cubePuzzles(count:number,side:CubeSide,look:string){
  const choices=['上面',side==='左'?'前面':'左面'];
  const none={choices,keys:[[],[],[]] as string[][],models:[] as string[]};
  if(side==='上'||!/^1{1,4}$/.test(look)||count>4||count<2)return none;
  let group=new Set(['1']);
  for(let n=1;n<count;n++){
    const next=new Set<string>();
    for(const code of group){
      const rows=cubeRows(code),pad=Array.from({length:rows.length+2},()=>Array<number>(rows[0].length+2).fill(0));
      rows.forEach((r,i)=>r.forEach((v,j)=>{pad[i+1][j+1]=v;}));
      rows.forEach((r,i)=>r.forEach((v,j)=>{
        if(!v)return;
        for(const [x,y] of [[j,i+1],[j+2,i+1],[j+1,i],[j+1,i+2]]){
          if(pad[y][x])continue;
          pad[y][x]=1;
          next.add(cubeCode(trimCubes(pad)));
          pad[y][x]=0;
        }
      }));
    }
    group=next;
  }
  const models=[...group].filter(s=>cubeFace(s,side)===look).sort();
  const answers=models.flatMap(s=>{
    const faces=cubeFaces(cubeRows(s)),all=faces.join('|');
    return [[all,choices[0],faces[1]],[all,choices[1],faces[side==='左'?0:2]]];
  });
  return {choices,models,keys:[0,1,2].map(i=>answers.map(a=>a[i]))};
}
export const cubeLabels=['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩'];
export function cubeSelection(models:string[],side:CubeSide,look:string){
  const faces=models.map(m=>cubeFace(m,side));
  return faces.flatMap((s,i)=>(look==='相同'?faces.filter(x=>x===s).length>=2:s===look)?[cubeLabels[i]]:[]);
}
export function cubeLinks(s:string,beam:boolean,pictures:string[]){
  return cubeFaces(cubeRows(s),beam).map((face,i)=>'ABC'[i]+'DEF'[pictures.indexOf(face)]).join(',');
}
export function cubeViewsDrawing(t:CubeViews,plan:ReturnType<typeof layout>){
  if(t.mode==='转体'){
    for(const letter of 'ABCD')plan.add('turn',swipe([476,308],[723,308]),undefined,'转一转图'+letter+'，和左边比一比');
  }else if(t.mode==='出题'){
    plan.add('ready',tap(161,145),undefined,'先看已知的方向，想想几排、几层');
    plan.add('move',tap(543,155),undefined,'摆出符合这幅图的一种组合体');
    plan.add('turn',swipe([424,282],[696,282]),undefined,'在另一个方向画图，藏起积木让同学猜');
  }else if(t.mode==='试搭'){
    plan.add('ready',tap(176,152),undefined,'先按题目定下块数和方向');
    plan.add('move',swipe([472,255],[472,86]),undefined,'从贴着桌面的积木开始搭');
    plan.add('turn',swipe([534,284],[719,284]),undefined,'换个方向，看哪些方块重叠了');
  }else if(t.mode==='分层'){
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
