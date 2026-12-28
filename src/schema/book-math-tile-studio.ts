
/** 密铺创作分两种拼法。对边平移共用同一条剪口，旋转时以原正方形左上角为中心。只保存选择和操作进度。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
export type TileStudio=Extract<MathTool,{kind:'tileStudio'}>;
export const methods=['平移','旋转','自选'] as const;
export const profiles=['尖角','圆弧','双峰'] as const;
type Mode=typeof methods[number];
export type TileSketch={turn:boolean;style:number;depth:number;bias:number;color:number;step:number};
export function firstSketch(mode:Mode):TileSketch{
  const turn=mode==='旋转';
  return {turn,style:turn?1:0,depth:turn?4:3,bias:5,color:0,step:0};
}
export function tileDraftInk(s:TileSketch):Point[][]{
  return [[[s.turn?2:1,s.style+1],[s.depth,s.bias],[s.color+1,s.step+1]]];
}
export function readDraft(t:{mode:Mode},strokes:Point[][]):TileSketch|undefined{
  if(strokes.length!==1||strokes[0].length!==3)return;
  const [[k,f],[depth,bias],[a,n]]=strokes[0];
  if(![k,f,depth,bias,a,n].every(Number.isInteger)||k<1||k>2||f<1||f>3||depth<1||depth>4||
     bias<4||bias>6||a<1||a>3||n<1||n>4||t.mode!=='自选'&&methods[k-1]!==t.mode)return;
  return {turn:k===2,style:f-1,depth,bias,color:a-1,step:n-1};
}
export function tileDraftMark(t:{mode:Mode},strokes:Point[][]){
  const s=readDraft(t,strokes);
  return s?.step===3?'完成密铺':undefined;
}
export function describeDraft(t:{mode:Mode},strokes:Point[][]){
  const s=readDraft(t,strokes);
  if(!s)return '还未选剪口';
  return (s.turn?'绕左上角逆时针旋转':'对边平移')+'，'+profiles[s.style]+'剪口，'+
    ['选好了剪口','已经剪下','完成移动','已把图案铺开'][s.step];
}
const flip=([x,y]:Point):Point=>[y,-x];
const shift=([x,y]:Point,u:number,v:number):Point=>[x+u,y+v];
/** 边长取 1。平移时限制两道剪口的斜率，使它们的内部不相交；圆弧由半椭圆或平滑曲线取样。 */
export function profileEdge(s:TileSketch):Point[]{
  const d=s.depth*(s.turn?.125:.054),b=s.bias/10;
  if(s.style===0)return [[0,0],[b,d],[1,0]];
  if(s.style===2)return [[0,0],[b*.62,d*.78],[b,d*.32],[1-(1-b)*.62,d*.78],[1,0]];
  return Array.from({length:41},(_,i):Point=>{
    if(!i||i===40)return [i/40,0];
    const theta=i*Math.PI/40;
    const x=s.turn?(1-Math.cos(theta))/2:i/40;
    return [x+(b-.5)*Math.sin(theta)**2,d*Math.sin(theta)];
  });
}
export function sketchParts(s:TileSketch,progress:number){
  const curve=profileEdge(s),side=curve.map(([x,y]):Point=>[y,x]),bottom=curve.map(([x,y]):Point=>[x,1-y]);
  const body:Point[]=[[0,0],[1,0],[1,1],...s.turn?[[0,1] as Point]:bottom.slice(0,-1).reverse(),
    ...side.slice(1,-1).reverse()];
  const angle=progress*Math.PI/2;
  const rotated=side.map(([x,y]):Point=>progress===1?[y,-x]:
    [x*Math.cos(angle)+y*Math.sin(angle),-x*Math.sin(angle)+y*Math.cos(angle)]);
  const flaps=s.turn?[rotated]:[bottom.map(p=>shift(p,0,-progress)),side.map(p=>shift(p,progress,0))];
  return {body,flaps};
}
export function sketchEdge(s:TileSketch):Point[]{
  const {body,flaps}=sketchParts(s,1);
  return [body[0],...flaps[0].slice(1),...s.turn?[]:flaps[1].slice(1),...body.slice(s.turn?2:3)];
}
export function repeatedTiles(s:TileSketch,more=false){
  const shape=sketchEdge(s),pieces:{ps:Point[];shade:number}[]=[];
  if(s.turn){
    let current=shape;
    for(let i=0;i<4;i++){
      for(let j=more?-1:0;j<=(more?1:0);j++)for(let k=more?-1:0;k<=(more?1:0);k++)
        pieces.push({ps:current.map(p=>shift(p,j*2,k*2)),shade:i});
      current=current.map(flip);
    }
  }else{
    const limit=more?2:1;
    for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++)
      pieces.push({ps:shape.map(p=>shift(p,i-.5,j-.5)),shade:(i+2*j+12)%4});
  }
  return pieces;
}
export function studioStory(mode:Mode){
  return mode==='平移'?['下边剪口移到上边，左边移到右边','沿两个方向平移，凹凸相接']:
    mode==='旋转'?['左边剪片绕A逆时针转90°','四块拼成正方形，再平移']:['可以选平移或旋转','观察每一处接缝，介绍自己的设计'];
}
export function tileStudioDrawing(t:TileStudio,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(311,141),undefined,'在正方形上选剪口');
  plan.add('group',swipe([291,57],[291,233]),undefined,'沿着剪口剪下');
  plan.add('move',swipe([261,135],[362,66]),undefined,t.mode==='旋转'?'绕左上角转动':'移到相配的边');
  plan.add('result',tap(400,165),undefined,'重复铺开，查看接缝');
}
