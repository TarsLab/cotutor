/** 连接原纸边上的两点。凸纸片逐次被直线切开，穿过顶点也只保留一份交点。核对分出的形状，不对照示范坐标。 */
import type {Point} from './book-lesson-story.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {along,between} from './book-math-straight.ts';
import type {PaperSlice} from './book-math-paper-slice-source.ts';
export type {PaperSlice};

export const sliceTasks=['画直角梯形','画等腰梯形','剪两个梯形','剪出平行四边形','还剩梯形','剪直角梯形','剪等腰梯形',
  '剪正方形','剪斜平行四边形','剪梯形','六边形分图','分直角梯形','四等分等边三角形'] as const;
type Task=typeof sliceTasks[number];
type Line=[Point,Point];
const eps=1e-6;
const side=([a,b]:Line,p:Point)=>(p[1]-a[1])*(b[0]-a[0])-(p[0]-a[0])*(b[1]-a[1]);
const distinct=(ns:number[])=>ns.some(x=>x>eps)&&ns.some(x=>x< -eps);
export function splitPaper(ps:Point[],line:Line):Point[][] {
  const ns=ps.map(p=>side(line,p));
  if(!distinct(ns))return [ps];
  return [1,-1].map(sign=>{
    const piece:Point[]=[];
    for(const [i,p] of ps.entries()){
      const j=(i+1)%ps.length,a=ns[i]*sign,b=ns[j]*sign;
      if(a>=-eps)piece.push(p);
      if(a>eps&&b< -eps||a< -eps&&b>eps)piece.push(along(p,ps[j],a/(a-b)));
    }
    return piece;
  });
}
function rectangle(top:number,left:number,intervals:number) {
  const row=(x:number,y:number,n:number)=>Array.from({length:n+1},(_,i):Point=>[x+i*68,y]);
  const upper=row(top,68,intervals),bottom=row(left,272,6);
  const ps=[upper[0],upper.at(-1)!,bottom.at(-1)!,bottom[0]];
  const mid=[along(ps[0],ps[3],.5),along(ps[1],ps[2],.5)];
  return {ps,points:[...upper,...bottom,...mid]};
}
const hex:Point[]=Array.from({length:6},(_,i)=>[400+118*Math.cos((i-2)*Math.PI/3),170+118*Math.sin((i-2)*Math.PI/3)]);
const triangle:Point[]=[[400,60],[278,60+122*Math.sqrt(3)],[522,60+122*Math.sqrt(3)]];
const midpoints=triangle.map((p,i)=>along(p,triangle[(i+1)%3],.5));
const para=rectangle(230,162,6),trap=rectangle(264,196,4),rect=rectangle(196,196,6);
export const paperShapes:Record<Task,{ps:Point[];points:Point[]}>={
  四等分等边三角形:{ps:triangle,points:[...triangle,...midpoints]},
  分直角梯形:{
    ps:[[232,58],[400,58],[568,282],[232,282]],
    points:[[232,58],[316,58],[400,58],[232,282],[316,282],[400,282],[484,282],[568,282],[232,170],[484,170]]
  },
  画直角梯形:para,画等腰梯形:para,剪两个梯形:para,剪出平行四边形:trap,还剩梯形:trap,剪直角梯形:rect,
  剪等腰梯形:rect,剪正方形:rect,剪斜平行四边形:rect,剪梯形:rect,六边形分图:{ps:hex,points:hex}
};
export const cutExamples:Record<Task,number[][]>={
  四等分等边三角形:[[3,5],[5,4],[4,3]],
  分直角梯形:[[0,5]],
  画直角梯形:[[2,10]],画等腰梯形:[[3,12]],剪两个梯形:[[2,10]],
  剪出平行四边形:[[0,7]],还剩梯形:[[2,7]],
  剪直角梯形:[[4,13]],剪等腰梯形:[[1,7],[5,13]],剪正方形:[[3,10]],
  剪斜平行四边形:[[1,7],[6,12]],剪梯形:[[2,7]],六边形分图:[[0,4],[1,3]]
};
export const cutCount=(task:Task)=>cutExamples[task].length;
function pieceName(ps:Point[]) {
  if(ps.length!==4)return ps.length===3?'三角形':ps.length===5?'五边形':'六边形';
  const [a,b,c,d]=ps;
  const same=(n:number,m:number)=>Math.abs(n-m)<eps;
  const equal=(x:Point,y:Point,p:Point,q:Point)=>same(between(x,y),between(p,q));
  const parallel=(x:Point,y:Point,p:Point,q:Point)=>same(side([x,y],p),side([x,y],q));
  const right=ps.some(([x,y],i)=>{
    const [u,v]=ps[(i+1)%4],[s,t]=ps[(i+3)%4];
    return same((u-x)*(s-x)+(v-y)*(t-y),0);
  });
  const one=parallel(a,b,c,d),two=parallel(b,c,d,a);
  if(one&&two)return right?(equal(a,b,b,c)?'正方形':'长方形'):'平行四边形';
  if(!one&&!two)return '一般四边形';
  if(right)return '直角梯形';
  return (one?equal(b,c,d,a):equal(a,b,c,d))?'等腰梯形':'梯形';
}
export const cutInk=(lines:number[][]):Point[][]=>lines.map(row=>row.map(i=>[i+1,0]));
export function readPaperCuts(task:Task,ink:Point[][]) {
  const {ps,points}=paperShapes[task];
  const lines:number[][]=[];
  let pieces=[ps];
  if(ink.length>cutCount(task))return;
  for(const [i,row] of ink.entries()){
    if(row.length<1||row.length>2||row.length===1&&i!==ink.length-1||
      row.some(([n,y])=>!Number.isInteger(n)||n<1||n>points.length||y!==0))return;
    const ids=row.map(([x])=>x-1);
    if(ids.length===2){
      if(ids[0]===ids[1])return;
      const line:Line=[points[ids[0]],points[ids[1]]];
      pieces=pieces.flatMap(part=>splitPaper(part,line));
    }
    lines.push(ids);
  }
  return {lines,pieces,names:pieces.map(pieceName),complete:lines.length===cutCount(task)&&lines.at(-1)?.length===2};
}
export const cutSummary=(v:NonNullable<ReturnType<typeof readPaperCuts>>)=>
  '已选点号'+v.lines.map(row=>row.map(i=>i+1).join('到')).join('、')+'。现在有'+v.names.join('、')+'。';
export function sliceLinesMark(task:Task,ink:Point[][]) {
  const v=readPaperCuts(task,ink);
  if(!v?.complete)return;
  const names=v.names;
  const n=names.filter(s=>s.endsWith('梯形')).length;
  const ok=names.length>cutCount(task)&&(()=>{
    switch(task){
      case '六边形分图':return true;
      case '四等分等边三角形':{
        const half=between(triangle[0],triangle[1])/2;
        return v.pieces.length===4&&v.pieces.every(piece=>piece.length===3&&
          piece.every((p,i)=>Math.abs(between(p,piece[(i+1)%3])-half)<eps));
      }
      case '画直角梯形':case '剪直角梯形':return names.includes('直角梯形');
      case '画等腰梯形':case '剪等腰梯形':return names.includes('等腰梯形');
      case '剪两个梯形':return n===2;
      case '分直角梯形':return names.includes('三角形')&&names.some(s=>s==='平行四边形'||s==='长方形');
      case '剪出平行四边形':return names.some(s=>s==='平行四边形'||s==='长方形'||s==='正方形');
      case '还剩梯形':return names.includes('平行四边形')&&n===1;
      case '剪正方形':return names.includes('正方形');
      case '剪斜平行四边形':return names.includes('平行四边形');
      case '剪梯形':return n>0;
    }
  })();
  return ok?task:names.join('、');
}
export function cutDemo(task:Task) {
  const lines=cutExamples[task],v=readPaperCuts(task,cutInk(lines))!;
  if(task==='四等分等边三角形')return ['连接三条边的中点','4个小等边三角形的边长都相等'];
  return ['例如连'+lines.map(([a,b])=>(a+1)+'和'+(b+1)).join('，再连'),v.names.join('、')];
}
export function paperSliceDrawing(t:PaperSlice,plan:ReturnType<typeof layout>) {
  const {points}=paperShapes[t.task],rows=cutExamples[t.task];
  for(const [a,b]of rows){
    plan.add('ready',tap(...points[a]),undefined,'找好线段的起点');
    plan.add('move',swipe(points[a],points[b]),undefined,'把两个点连起来');
  }
  plan.add('group',tap(...points[rows[0][1]]),undefined,'看线段和原来边的位置关系');
  plan.add('result',tap(...points[rows.at(-1)![0]]),undefined,'逐块检查围出的形状');
}
