/** 学生画的是线段。每段沿两个坐标差的最大公因数拆到相邻格点，去掉线段的方向、次序和重复描线。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import type {GridSpec} from './book-math-grid-motion-source.ts';
import {drag,tap,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';

export type GridMotion=Extract<MathTool,{kind:'gridMotion'}>;
type Trace=Extract<MathBlank,{kind:'latticeTrace'}>;
export const fishPaths:Point[][]=[
  [[7,4],[6,3],[7,2],[8,3],[7,4]],
  [[7,2],[6,1],[8,1],[7,2]],
];
export const gridAnswer='所画线段完整';
export const insideGrid=(m:GridSpec,[x,y]:Point)=>[x,y].every(Number.isInteger)&&x>=0&&x<=m.width&&y>=0&&y<=m.height;
export const gridEdges=(paths:Point[][])=>paths.flatMap(p=>p.slice(1).map((q,i)=>[p[i],q]));
const same=(a:Point,b:Point)=>a[0]===b[0]&&a[1]===b[1];
const gcd=(a:number,b:number):number=>b===0?a:gcd(b,a%b);
function fragments(lines:Point[][]){
  // 单点横坐标占五位，纵坐标也占五位，二十行方格纸下端的点号会超过 511。
  const out=new Set<number>();
  for(const [[x,y],[u,v]] of lines){
    const n=gcd(Math.abs(u-x),Math.abs(v-y));
    const at=(i:number)=>x+(u-x)*i/n+32*(y+(v-y)*i/n);
    for(let k=0;k<n;k++){
      const a=at(k),b=at(k+1);
      out.add(Math.min(a,b)*1024+Math.max(a,b));
    }
  }
  return out;
}
export function gridWork(m:GridSpec){
  const {axis,paths,turn,separate,moves=[]}=m;
  const scale=Math.min(634/m.width,248/m.height,48);
  const place=([x,y]:Point):Point=>[Math.round(400+(x-m.width/2)*scale),Math.round(170+(y-m.height/2)*scale)];
  const direction=turn?.way==='逆'?-1:1;
  const rotate=([x,y]:Point,sign:number):Point=>{
    const [u,v]=turn!.center;
    return [u-sign*(y-v),v+sign*(x-u)];
  };
  const transform=([x,y]:Point):Point=>turn?rotate([x,y],direction):
    axis==='斜'?[y,x]:axis==='反斜'?[m.width-y,m.height-x]:[2*Number(axis)-x,y];
  const other=axis||turn?paths.map(p=>p.map(transform)):[];
  const alternative=turn?.way==='任选'?gridEdges(paths.map(p=>p.map(pt=>rotate(pt,-1)))):[];
  const pairs:{from:Point;to:Point}[]=[];
  if(axis||turn)for(const from of paths.flat()){
    const to=transform(from);
    if(!same(from,to)&&!pairs.some(p=>same(p.from,from)))pairs.push({from,to});
  }
  const demo:string[]=[],lines=gridEdges(other);
  if(turn)demo.push('绕点'+turn.name+(direction>0?'顺':'逆')+'时针旋转90°','各点到旋转中心的距离不变');
  if(axis)demo.push(typeof axis==='string'?'沿垂直斜轴的方向找等距点，再连线':'在同一行找等距点，按原样连线');
  let source=[...paths,...other];
  const translations=(separate??moves).map(([dx,dy],i)=>{
    const start=separate?[paths[i]]:source;
    const target=start.map(p=>p.map(([x,y]):Point=>[x+dx,y+dy]));
    const count=Math.abs(dx||dy),direction=dx>0?'右':dx<0?'左':dy>0?'下':'上';
    lines.push(...gridEdges(target));source=target;
    demo.push('向'+direction+'平移'+count+'格');
    return {start,target,from:start[0][0],to:target[0][0],direction,count,dx,dy};
  });
  const head=m.fish?translations[0]?.to:undefined;
  if(head)demo.push('移动鱼头顶点，添上鱼眼');
  return {place,scale,pairs,other,translations,lines,demo,direction,alternative,head};
}
// 鱼眼很小。用单点记下孩子选的鱼头顶点，显示时在它上方随鱼身放置小圆圈。
export function sampleGridInk(m:GridSpec){
  const {lines,head}=gridWork(m);
  return head?[...lines,[head]]:lines;
}
export function readGridLines(m:GridSpec,ink:Point[][]){
  if(ink.length>256||m.fish&&ink.filter(p=>p.length===1).length>1||ink.some(p=>
    !p.every(q=>insideGrid(m,q))||(p.length===1?!m.fish:p.length!==2||same(p[0],p[1]))))return;
  return ink;
}
export function latticeTraceMark({map}:Pick<Trace,'map'>,ink:Point[][]){
  if(!ink.length||!readGridLines(map,ink))return;
  const {lines,alternative,head}=gridWork(map),given=fragments(gridEdges(map.paths));
  const eye=ink.find(p=>p.length===1);
  if(head&&(!eye||!same(head,eye[0])))return eye?'鱼头位置不同':'还没画鱼眼';
  const drawn=fragments(ink.filter(p=>p.length===2));
  const mark=compareLines(fragments(lines),given,drawn);
  if(mark!==gridAnswer&&alternative.length&&compareLines(fragments(alternative),given,drawn)===gridAnswer)return gridAnswer;
  return mark;
}
function compareLines(need:Set<number>,given:Set<number>,drawn:Set<number>){
  for(const key of given){need.delete(key);drawn.delete(key);}
  const missed=[...need].some(v=>!drawn.has(v)),extra=[...drawn].some(v=>!need.has(v));
  return missed?extra?'部分线段位置不同':'还有线段未画':extra?'另有线段':gridAnswer;
}
export function describeGridLines(t:Trace,ink:Point[][]){
  const mark=latticeTraceMark(t,ink);
  const lines=ink.filter(p=>p.length===2),eye=ink.find(p=>p.length===1);
  return mark?'从左上角起，横向右纵向下，起点算零。'+(eye?'鱼头在（'+eye[0]+'）。':'')+
    lines.length+'段，'+mark+'。'+(lines.length?'最近画了'+
      lines.slice(-6).map(([a,b])=>'（'+a+'）到（'+b+'）').join('、')+'。':''):'尚未连线。';
}
export function gridMotionDrawing(t:GridMotion,plan:ReturnType<typeof layout>){
  const {place,pairs,translations}=gridWork(t.map);
  if(t.map.turn){
    plan.add('ready',tap(...place(t.map.turn.center)),undefined,'先按住旋转中心，想清转动方向');
    for(const {to} of pairs)plan.add('move',tap(...place(to)),undefined,'跟着这个点转过直角，到中心的距离保持不变');
    plan.add('group',tap(...place(pairs[0].to)),undefined,'按对应关系把点连起来');
    plan.add('result',tap(...place(t.map.turn.center)),undefined,'检查所有边都转过了同样的角度');
    return;
  }
  plan.add('ready',tap(...place(t.map.paths[0][0])),undefined,'盯住第一个顶点，再看别的拐角');
  for(const p of pairs)plan.add('move',tap(...place(p.to)),undefined,'沿着垂直于折线的方向找等距点');
  if(pairs.length)plan.add('group',tap(...place(pairs[0].to)),undefined,'按照原来的连接关系画出另一半');
  for(const {from,to} of translations)plan.add('move',drag(place(from),place(to)),undefined,'每一个点都朝相同方向移动相同格数');
  plan.add('result',tap(...place(translations.at(-1)?.to??pairs[0].to)),undefined,'检查所有拐角和线段');
}
