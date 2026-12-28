/** 格点上的分割和围图。用有向面积与射线交点分别复核面积、内部和边界格点，不用待验证的公式反推。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import {decimalKeyValue,decimalCanonical} from './book-math-decimal-keys.ts';

export const latticeTasks=['平分','等高','辅助线','平行四边形','三角形','梯形','验证'] as const;
export const latticeShows=['分割','添补','数点'] as const;
export type LatticeArea=Extract<MathTool,{kind:'latticeArea'}>;
export type LatticeSpec={task:typeof latticeTasks[number]|typeof latticeShows[number];example?:number};
const same=(a:Point,b:Point)=>a[0]===b[0]&&a[1]===b[1];
const cross=([x,y]:Point,[a,b]:Point,[u,v]:Point)=>(a-x)*(v-y)-(b-y)*(u-x);
const on=(p:Point,a:Point,b:Point)=>!cross(a,b,p)&&
  (p[0]-a[0])*(p[0]-b[0])<=0&&(p[1]-a[1])*(p[1]-b[1])<=0;
function intersect(a:Point,b:Point,c:Point,d:Point){
  return on(a,c,d)||on(b,c,d)||on(c,a,b)||on(d,a,b)||
    cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
}
export function pointPlace(ps:Point[],p:Point){
  let inside=false;
  for(let i=0;i<ps.length;i++){
    const a=ps[i],b=ps[(i+1)%ps.length];
    if(on(p,a,b))return '边界';
    if((a[1]>p[1])!==(b[1]>p[1])&&(cross(a,b,p)>0)===(b[1]>a[1]))inside=!inside;
  }
  return inside?'内部':'外部';
}
export function latticeCount(ps:Point[]){
  const n=ps.length;
  if(n<3||n>12||ps.some(([x,y])=>![x,y].every(z=>Number.isInteger(z)&&z>=0&&z<=12)))return;
  let twice=0;
  for(let i=0;i<n;i++){
    const a=ps[i],b=ps[(i+1)%n],c=ps[(i+2)%n];
    if(same(a,b)||on(c,a,b)||on(a,b,c))return;
    for(let j=i+2;j<n;j++){
      if(!i&&j===n-1)continue;
      if(intersect(a,b,ps[j],ps[(j+1)%n]))return;
    }
    twice+=cross([0,0],a,b);
  }
  if(!twice)return;
  const inside:Point[]=[],edge:Point[]=[];
  const w=Math.max(...ps.map(p=>p[0])),h=Math.max(...ps.map(p=>p[1]));
  for(let x=0;x<=w;x++)for(let y=0;y<=h;y++){
    const place=pointPlace(ps,[x,y]);
    if(place==='内部')inside.push([x,y]);
    if(place==='边界')edge.push([x,y]);
  }
  const value=Math.abs(twice)/2;
  return {inside,edge,value,answers:[inside.length,edge.length,value].map(String)};
}
export const latticeOriginal:Point[]=[[1,1],[3,4],[4,3],[7,4],[7,2],[4,0]];
export const latticePara:Point[]=[[1,1],[7,1],[9,5],[3,5]];
export const latticeNotch:Point[]=[[0,0],[12,0],[12,5],[6,5],[0,10]];
export const latticeABCD:Point[]=[[4,5],[2,1],[8,1],[7,5]];
const samples:Point[][]=[
  [[1,1],[5,1],[5,4],[1,4]],[[1,1],[6,1],[1,4]],[[1,1],[5,1],[7,4],[3,4]],
  [[1,1],[7,1],[5,4],[2,4]],[[1,2],[3,0],[6,2],[5,4],[2,4]],latticeOriginal
];
export function latticeSample(t:LatticeSpec):Point[]{
  switch(t.task){
    case '平分':return [latticePara[0],latticePara[2]];
    case '等高':return [[5,5]];
    case '辅助线':return [[0,5],[6,5]];
    case '平行四边形':return [[1,1],[5,1],[6,4],[2,4]];
    case '三角形':return [[1,1],[7,1],[3,5]];
    case '梯形':return [[1,1],[6,1],[5,4],[2,4]];
    case '验证':return samples[(t.example??1)-1];
    default:return latticeOriginal;
  }
}
export function latticeBoard(t:LatticeSpec){
  const {task}=t;
  const w=task==='辅助线'?12:task==='平分'||task==='等高'?10:8;
  const h=task==='辅助线'?10:task==='平分'||task==='等高'?6:5;
  const max=task==='等高'?1:task==='辅助线'||task==='平分'?2:task==='三角形'?3:task==='验证'?12:4;
  const dots:Point[]=[];
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++)dots.push([x,y]);
  const spots=task==='辅助线'?dots.filter(p=>latticeNotch.some((a,i)=>on(p,a,latticeNotch[(i+1)%latticeNotch.length]))):
    task==='等高'?dots.filter(([,y])=>y===5):dots;
  return {w,h,max,dots,spots};
}
export function latticeInk(ps:Point[]):Point[][]{
  return ps.map(([x,y])=>[[x+1,y+1]]);
}
export function readLattice(t:LatticeSpec,strokes:Point[][]){
  const {max,spots}=latticeBoard(t);
  if(strokes.length>max||strokes.some(s=>s.length!==1))return;
  const ps=strokes.map(([[x,y]]):Point=>[x-1,y-1]);
  if(ps.some(p=>!spots.some(q=>same(p,q))))return;
  return ps;
}
export function latticePathMark(t:LatticeSpec,strokes:Point[][]){
  const ps=readLattice(t,strokes),{max}=latticeBoard(t);
  if(!ps||ps.length<(t.task==='验证'?3:max))return;
  const [a,b,c,d]=ps;
  if(t.task==='等高')return same(a,latticeABCD[0])?'顶点仍在原处':'底和高相同';
  if(t.task==='平分')return !same(a,b)&&!cross(a,b,[5,3])?'平分面积':'直线没有平分';
  if(t.task==='辅助线'){
    const point=same(a,[6,5])?b:same(b,[6,5])?a:undefined;
    return point&&(point[0]===0&&point[1]<10||point[1]===0)?'分成两块':'另试分割线';
  }
  const data=latticeCount(ps);
  if(!data)return '没有围成简单多边形';
  if(t.task==='验证')return '格点'+data.answers.join(',');
  if(data.value!==12)return '面积'+data.value;
  if(t.task==='三角形')return '三角形面积12';
  if(ps.some((p,i)=>!cross(p,ps[(i+1)%4],ps[(i+2)%4])))return '有三个顶点共线';
  const n=Number(cross(a,b,c)===cross(a,b,d))+Number(cross(b,c,d)===cross(b,c,a));
  return n===(t.task==='梯形'?1:2)?t.task+'面积12':'平行边有'+n+'组';
}
export function latticeMismatch(values:string[]){
  if(values.length!==4)return;
  const m=/^格点(\d+),(\d+),(\d+(?:\.5)?)$/.exec(values[0]);
  if(!m)return [0];
  return values.flatMap((s,i)=>!i||decimalKeyValue('等值',s)&&decimalCanonical(s)===m[i]?[]:[i]);
}
export function describeLattice(t:LatticeSpec,strokes:Point[][]){
  const ps=readLattice(t,strokes);
  return ps?.length?'从左下角起依次选了'+ps.map(([x,y])=>'（'+x+'，'+y+'）').join('、')+'，'+
    (latticePathMark(t,strokes)??'还没画完'):'未画';
}

export function latticeWork(t:LatticeSpec){
  const ps=latticeSample(t),one=latticePathMark(t,latticeInk(ps));
  const keys=one?[one]:[];
  switch(t.task){
    case '平分':return {keys,demo:['例如连接两个相对的顶点','平行四边形分成面积相等的两部分']};
    case '等高':return {keys,demo:['保持底BC不动','第三个顶点在上方平行线上']};
    case '辅助线':return {keys,demo:['例如过拐点向左画水平线','分出一个长方形和一个三角形']};
    case '平行四边形':return {keys,demo:['示例：底4格，高3格','4×3=12（平方厘米）']};
    case '三角形':return {keys,demo:['示例：底6格，高4格','6×4÷2=12（平方厘米）']};
    case '梯形':return {keys,demo:['示例：上底3格，下底5格，高3格','(3+5)×3÷2=12（平方厘米）']};
    case '分割':return {keys:['3','2.5','1.5','7.5','14.5'],demo:['左边三角形3，中间梯形2.5','下方三角形1.5，右边梯形7.5','3+2.5+1.5+7.5=14.5']};
    case '添补':return {keys:['24','9.5','14.5'],demo:['长方形6×4=24','空白共3+2+3+1.5=9.5','24−9.5=14.5']};
    default:{
      const [a,b,s]=latticeCount(ps)!.answers;
      return {keys:[...t.task==='验证'?keys:[],a,b,s],
        demo:[(t.task==='验证'?'示例：':'')+'内部'+a+'个，边界'+b+'个',a+'+'+b+'÷2−1='+s]};
    }
  }
}
export function latticeAreaDrawing(t:LatticeArea,plan:ReturnType<typeof layout>){
  const line=t.task==='平分'||t.task==='辅助线';
  plan.add('ready',tap(322,126),undefined,'对照方格辨认要用的点');
  plan.add('group',swipe([254,201],[432,201]),undefined,line?'选好起点':'先看一条边');
  plan.add('move',tap(457,95),undefined,line?'确定方向':'依次看各个交点和顶点');
  plan.add('result',tap(399,232),undefined,'用面积或位置关系检验');
}
