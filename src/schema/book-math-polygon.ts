/**
 * 逐边观察和点阵作图共用多边形的几何规则。孩子的点阵原笔按格保存，每条折线一笔。
 * 从任意顶点开始，顺逆时针均可。画在同一条边中间的点不另算一条边。
 */
import {triangleInfo} from './book-math-triangle.ts';
import type { MathBlank, MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { tap, drag, type Point } from './book-lesson-story.ts';
import { along, between } from './book-math-straight.ts';

export type Polygon = Extract<MathTool,{kind:'polygon'}>;
export type Outline = Extract<MathBlank,{kind:'outline'}>;
const same=([x,y]:Point,[u,v]:Point)=>x===u&&y===v;
const dir=([x,y]:Point,[u,v]:Point,[p,q]:Point)=>Math.sign((u-x)*(q-y)-(v-y)*(p-x));
const dot=([x,y]:Point,[u,v]:Point,[p,q]:Point)=>(x-u)*(p-u)+(y-v)*(q-v);
const within=(a:Point,b:Point,c:Point)=>dot(a,c,b)<=0;
function cross(a:Point,b:Point,c:Point,d:Point) {
  const p=dir(a,b,c),q=dir(a,b,d),r=dir(c,d,a),s=dir(c,d,b);
  return p*q<0 && r*s<0 || !p && within(a,b,c) || !q && within(a,b,d) ||
    !r && within(c,d,a) || !s && within(c,d,b);
}
export const closes=(row:Point[])=>row.length>=4 && same(row[0],row.at(-1)!);
export function vertices(path:Point[]) {
  const p=closes(path)?path.slice(0,-1):path.slice(), n=p.length;
  if(n<3 || new Set(p.map(v=>v.join())).size!==n) return;
  const corners:Point[]=[];
  for(let i=0;i<n;i++){
    const a=p[(i+n-1)%n], b=p[i], c=p[(i+1)%n];
    if(dir(a,b,c))corners.push(b);
    else if(!within(a,c,b))return;
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue;
      if(cross(b,c,p[j],p[(j+1)%n]))return;
    }
  }
  if(corners.length>=3)return corners;
}
export function rectangleSize(row:Point[]) {
  const ps=vertices(row);
  if(!ps||ps.length!==4||ps.some((v,i)=>dot(ps[(i+3)%4],v,ps[(i+1)%4])!==0))return;
  return [between(ps[0],ps[1]),between(ps[1],ps[2])].sort((a,b)=>b-a);
}
// 沿轮廓的距离矩阵对平移、旋转、翻面不变。起点和相邻方向都由孩子自己选。
function signature(ps:Point[]) {
  const n=ps.length;
  return ps.flatMap((_,i)=>[1,-1].map(d=>{
    const row=ps.map((_,j)=>ps[(i+d*j+n)%n]);
    return row.map(([x,y],k)=>row.slice(0,k).map(([u,v])=>(x-u)**2+(y-v)**2).join(',')).join('/');
  })).sort()[0];
}
export const boardCols=8,boardRows=5,maxDots=(boardCols+1)*(boardRows+1);
export const onBoard=([x,y]:Point)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<=boardCols&&y>=0&&y<=boardRows;
// 顶点按周界排列。用向量的叉积判断对边平行，正方形和长方形都属于平行四边形。
export function parallelPairs(ps:Point[]) {
  if(ps.length!==4)return 0;
  const pair=(i:number)=>{
    const [a,b]=ps[i],[c,d]=ps[(i+1)%4],[e,f]=ps[(i+2)%4],[g,h]=ps[(i+3)%4];
    return (c-a)*(h-f)===(d-b)*(g-e);
  };
  return Number(pair(0))+Number(pair(1));
}
const keepsSides=(ps:Point[],given:Point[])=>ps.some((_,i)=>[1,-1].some(dir=>
  given.every((p,j)=>same(p,ps[(i+dir*j+ps.length)%ps.length]))));

export const twoOutlines=(task:Outline['task'])=>task==='不同图形'||task==='两种平行四边形'||task==='两种三角形';

export function outlineMark(b:Outline,ink:Point[][]) {
  const count=twoOutlines(b.task)?2:1;
  if(!ink.length || ink.length>count || ink.some(row=>row.length>maxDots+1 || !row.every(onBoard)))return;
  if(ink.length<count || !ink.every(closes))return;
  const [first,second]=ink.map(vertices);
  if(!first || count===2&&!second)return '边线相交或折返';
  if(second){
    if(signature(first)===signature(second))return '形状大小相同';
    if(b.task==='两种三角形')return first.length===3&&second.length===3?'两种三角形':'再数一数边';
    if(b.task==='两种平行四边形')return parallelPairs(first)===2&&parallelPairs(second)===2?'两种平行四边形':'再看两组对边';
    return '两种多边形';
  }
  if(b.given&&(!keepsSides(first,b.given)||b.right&&first.some(([x])=>x<b.given![0][0])))return '没有按给出的边补画';
  if(b.task==='照画')return b.sample&&signature(first)===signature(b.sample)?'照画':'再看边长和顶点位置';
  if(b.task==='四边形')return first.length===4?'四边形':'再数一数边';
  if(b.task==='梯形'||b.task==='平行四边形'){
    const n=parallelPairs(first);
    return n===2?'平行四边形':n===1?'梯形':'再看平行的对边';
  }
  if(b.task!=='长宽'){
    const info=triangleInfo(first);
    if(!info)return '再数一数边';
    if(b.task==='等腰三角形')return info.isosceles?b.task:'再比一比边长';
    if(b.task==='锐角等腰三角形'||b.task==='等腰直角三角形')
      return info.isosceles&&info.kind===(b.task==='锐角等腰三角形'?'锐角三角形':'直角三角形')?b.task:'再检查角和边';
    return info.kind;
  }
  const size=rectangleSize(first);
  return size?.every(Number.isInteger)?size.join('×'):'再看边和角';
}

export function polygonPlot(t:{points:Point[];mode:string}) {
  const grid=t.mode==='方格'||t.mode==='点阵';
  const xs=t.points.map(p=>p[0]),ys=t.points.map(p=>p[1]);
  const [l,u]=grid?[0,0]:[Math.min(...xs),Math.min(...ys)];
  const w=grid?boardCols:Math.max(...xs)-l,h=grid?boardRows:Math.max(...ys)-u;
  const scale=Math.min(468/w,238/h);
  const at=([x,y]:Point):Point=>[400+(x-l-w/2)*scale,170+(y-u-h/2)*scale];
  return {at,grid,points:t.points.map(at)};
}
export function polygonDrawing(t:Polygon,plan:LessonLayout) {
  const {points:ps}=polygonPlot(t), n=ps.length;
  if(t.mode==='对边'){
    for(let i=0;i<2;i++)plan.frames.push({phase:'move',action:drag(along(ps[i],ps[i+1],.5),
      along(ps[i+2],ps[(i+3)%4],.5)),note:'把一组对边平移到一起比较'});
    plan.frames.push({phase:'ready',action:tap(...ps[0]),note:'用直角记号标出四个角'});
    return;
  }
  plan.frames.push({phase:'ready',action:tap(...ps[0]),note:'先选起点，绕一周回到这里'});
  ps.forEach((p,i)=>plan.frames.push({phase:'move',action:drag(p,ps[(i+1)%n]),
    note:i===n-1?'画最后一条边，回到起点':'画到下一个顶点'}));
}
