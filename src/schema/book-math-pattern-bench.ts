/**
 * 格上创作。只记录板号、转动、外框位置，绝不按示范位置验收。朝向从原图算，七巧板不能翻面。
 * 两块拼方的每组总面积均为九格。没有重叠且在三乘三的外框内，才能拼成实心正方形。
 */
import type {MathTool} from './book-math-lesson.ts';
import type {Point} from './book-lesson-story.ts';
import {tap,drag} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {tileInk,type Stamp} from './book-math-mosaic.ts';
export {tileInk,type Stamp};
export const patternSets=['花边','七巧板','斜腰','折边','对半'] as const;
type Kit=typeof patternSets[number];
export type PatternBench=Extract<MathTool,{kind:'patternBench'}>;
type Spec=Pick<PatternBench,'kit'|'another'>;
const zig:Point[]=[[0,0],[2,0],[2,1],[1,2],[1,3],[0,3]];
const shapes:Record<Kit,Point[][]>={
  花边:[[[0,1],[1,0],[2,1],[1,2]],[[0,0],[2,2],[0,2]],[[0,0],[1,0],[2,1],[1,1]],[[0,0],[2,0],[2,1],[1,2],[0,2]]],
  七巧板:[[[1,3],[3,3],[2,4]],[[0,2],[1,2],[1,3]],[[1,2],[2,2],[2,3],[1,3]],[[2,2],[3,2],[2,3]],
    [[3,2],[4,2],[3,3],[2,3]],[[0,2],[2,0],[2,2]],[[2,0],[4,2],[2,2]]],
  斜腰:[[[0,0],[2,0],[1,3],[0,3]],[[1,0],[2,0],[2,3],[0,3]]],
  折边:[zig,zig],
  对半:[[[0,0],[3,0],[3,3]],[[0,0],[3,3],[0,3]]]
};
export function patternBoard(kit:Kit){
  const trim=kit==='花边',tangram=kit==='七巧板',pieces=shapes[kit];
  const names=trim?['菱形','三角','斜条','折角']:tangram?pieces.map((_,i)=>String(i+1)+'号'):['上片','下片'];
  return {trim,tangram,pieces,names,count:trim?24:pieces.length,width:trim?12:10,height:trim?6:8};
}
export function piecePath(kit:Kit,[i,turn,x,y]:Stamp):Point[]{
  const points=shapes[kit][i].map(([a,b]):Point=>{
    if(turn>=4)a=-a;
    for(let j=0;j<turn%4;j++)[a,b]=[-b,a];
    return [a,b];
  });
  const left=Math.min(...points.map(v=>v[0])),top=Math.min(...points.map(v=>v[1]));
  return points.map(([u,v])=>[x+u-left,y+v-top]);
}
export function patternRead(kit:Kit,ink:Point[][]){
  const {width,height,trim,pieces,count}=patternBoard(kit),out:Stamp[]=[];
  if(ink.length>count)return;
  for(const path of ink){
    if(path.length!==2||!path.flat().every(Number.isInteger))return;
    const [[n,r],[x,y]]=path,s:Stamp=[n-1,r-1,x-1,y-1];
    if(n<1||n>pieces.length||r<1||r>(trim?8:4)||x<1||y<1||!trim&&out.some(p=>p[0]===n-1))return;
    if(piecePath(kit,s).some(([u,v])=>u>width||v>height))return;
    out.push(s);
  }
  return out;
}
const edges=(p:Point[])=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
// 本组唯一的凹多边形从第一点可以看见全部边。扇形三角剖分后，分离轴上端点相等只算相接。
const fans=(p:Point[])=>p.slice(2).map((e,i)=>[p[0],p[i+1],e]);
function overlaps(a:Point[],b:Point[]){
  return [...edges(a),...edges(b)].every(([[x,y],[u,v]])=>{
    const side=([m,n]:Point)=>(m-x)*(v-y)-(n-y)*(u-x);
    const s=a.map(side),t=b.map(side);
    return Math.max(...s)>Math.min(...t)&&Math.min(...s)<Math.max(...t);
  });
}
function touch(a:Point[],b:Point[]){
  return edges(a).some(([[x,y],[u,v]])=>edges(b).some(([p,q])=>{
    const line=([m,n]:Point)=>(m-x)*(v-y)===(n-y)*(u-x);
    const [l,r]=x===u?[y,v]:[x,u],i=x===u?1:0;
    return line(p)&&line(q)&&Math.min(Math.max(l,r),Math.max(p[i],q[i]))>Math.max(Math.min(l,r),Math.min(p[i],q[i]));
  }));
}
export function patternGoal({kit,another}:Spec){
  return kit==='花边'?'已组合花样':kit==='七巧板'?'七块各用一次':another?'拼成另一种图形':'拼成正方形';
}
export function patternTilesMark(t:Spec,ink:Point[][]){
  const ss=patternRead(t.kit,ink),{trim,tangram,count}=patternBoard(t.kit);
  if(!ss||ss.length<(trim?2:count))return;
  const paths=ss.map(s=>piecePath(t.kit,s));
  if(trim)return new Set(paths.map(ps=>ps.map(String).sort().join('|'))).size>=2?patternGoal(t):'图案完全叠合';
  if(paths.some((p,i)=>paths.slice(0,i).some(q=>fans(p).some(a=>fans(q).some(b=>overlaps(a,b))))))return '有重叠';
  if(tangram)return patternGoal(t);
  if(!touch(paths[0],paths[1]))return '尚未接边';
  const square=[0,1].every(i=>{
    const z=paths.flat().map(p=>p[i]);return Math.max(...z)-Math.min(...z)===3;
  });
  return square?'拼成正方形':'拼成另一种图形';
}
export function describePattern(t:Spec,ink:Point[][]){
  const placed=patternRead(t.kit,ink),{names}=patternBoard(t.kit);
  if(!placed?.length)return '还没摆图。';
  return t.kit+'共放了'+placed.length+'块。外框位置从左上角零格起，向右、向下。'+placed.slice(-12).map(([i,r,x,y])=>
    names[i]+(r>=4?'镜像后':'')+'顺转'+r%4*90+'度到（'+x+'，'+y+'）').join('，')+'。'+(patternTilesMark(t,ink)??'请继续摆放')+'。创意由孩子说明。';
}
export function patternSample({kit,another}:Spec):Stamp[]{
  switch(kit){
    case '花边':return Array.from({length:6},(_,i)=>[1,i%2?4:0,i*2,2]);
    case '七巧板':return [[5,0,3,2],[6,0,5,2],[0,0,4,4],[1,1,5,4],[2,0,5,5],[3,3,4,5],[4,1,4,4]];
    case '斜腰':return [[0,0,4,2],[1,0,another?2:5,2]];
    case '折边':return [[0,0,4,2],[1,2,another?2:5,2]];
    case '对半':return [[0,0,2,2],[1,another?1:0,another?5:2,2]];
  }
}
export function patternWork(t:Spec){
  const stamps=patternSample(t),demo=t.kit==='花边'?['左右翻折组成一对','每次向右平移4格']:
    t.kit==='七巧板'?['两块大三角形搭屋顶','其余五块围出方形墙面']:
    t.another?['沿等长直边相接','试拼成另一种图形']:['把相合的斜边或折边靠在一起','拼成边长3格的正方形'];
  const {width,height}=patternBoard(t.kit),pitch=Math.min(44,260/height);
  const at=([x,y]:Point):Point=>[Math.round(484+(x-width/2)*pitch),Math.round(170+(y-height/2)*pitch)];
  return {stamps,demo,pitch,at};
}
export function patternBenchDrawing(t:PatternBench,plan:ReturnType<typeof layout>){
  const {stamps,at}=patternWork(t);
  for(const s of stamps){
    const pts=piecePath(t.kit,s),c=pts.reduce(([u,v],[x,y]):Point=>[u+x/pts.length,v+y/pts.length],[0,0]);
    plan.add('move',drag([114,170],at(c)),undefined,'保持板的形状与大小，放在新的位置');
  }
  plan.add('result',tap(...at([stamps[0][2]+1,stamps[0][3]+1])),undefined,'看接缝和外形，讲出自己的设计');
}
