/** 环上同一点用绕行位置、纸宽坐标和面来描述。扭半圈粘合时过一次缝，宽度坐标和表面方向同时翻转。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {PaperBand} from './book-math-paper-band-source.ts';
export type {PaperBand};
export const bandSteps=['直接粘','扭转粘','普通环涂色','扭转环涂色','沿中线剪','沿三分之一剪'] as const;
type Mode=typeof bandSteps[number];
const tau=2*Math.PI;
export const straightBand=(m:Mode)=>m==='直接粘'||m==='普通环涂色';
export const laps=(m:Mode)=>m==='沿三分之一剪'||m==='扭转环涂色'?2:1;
export function crossingSeam(twist:boolean,width:number,face:number) {
  return twist?[-width,-face]:[width,face];
}
// 按胶带粘住的区间数连通分量，不把投影中一上一下的相交处当成接缝。
export function bandGroups(twist:boolean,strips:number){
  const groups:number[][]=[];
  for(let i=0;i<strips;i++){
    const other=twist?strips-1-i:i;
    if(other>=i)groups.push(i===other?[i]:[i,other]);
  }
  return groups;
}
export function bandAnswer(mode:Mode){
  switch(mode){
    case '直接粘':return 0;
    case '扭转粘':return 180;
    case '普通环涂色':case '扭转环涂色':return bandGroups(!straightBand(mode),2).length;
    case '沿中线剪':return bandGroups(true,2).length;
    case '沿三分之一剪':return bandGroups(true,3).length;
  }
}
export const bandDemo=(mode:Mode)=>{
  const n=bandAnswer(mode);
  return mode.endsWith('粘')?[n?'先扭转180°，再粘合。':'两端直接粘合，不扭转。']:
    mode.endsWith('涂色')?[n+'个面',n===1?'不停笔、不越过边缘，能涂遍。':'不越过边缘，涂不到另一面。']:
    [n+'个环',n===1?'一个更长、更窄的环。':'一长一短两个环，互相套着。'];
};
export type BandView={turn:number;gap:number;spin:number};
export function bandView(mode:Mode,p:number,spin=0):BandView{
  const glue=mode.endsWith('粘');
  return {turn:straightBand(mode)?0:glue?Math.min(1,p*2):1,
    gap:glue?1.03*Math.min(1,2-2*p):0,spin:spin*tau};
}
export function surface({turn,gap,spin}:BandView,t:number,w:number){
  const angle=Math.PI/2+spin+gap+t*(tau-2*gap),twist=t*turn*Math.PI;
  const r=205+62*w*Math.sin(twist),z=62*w*Math.cos(twist);
  const x=r*Math.cos(angle),y=r*Math.sin(angle);
  return {point:[400+x,170+.39*y-.921*z] as Point,depth:.921*y+.39*z};
}
export function paperBandDrawing(t:PaperBand,plan:ReturnType<typeof layout>){
  const glue=t.mode.endsWith('粘'),v=bandView(t.mode,glue?0:1);
  const here=(s:number)=>surface(v,s,t.mode==='沿三分之一剪'?-1/3:0).point;
  plan.add('ready',tap(...here(0)),undefined,glue?'固定纸条的一端':'在接缝旁做个起点记号');
  if(glue){
    plan.add('move',swipe(surface(v,1,-1).point,surface(v,1,1).point),undefined,'看另一端两侧的位置');
    plan.add('move',swipe(here(1),[404,250]),undefined,'让两个端点靠在一起');
  }else{
    plan.add('move',swipe(here(0),here(.46)),undefined,'沿着纸面前进，留心到达接缝的位置');
    plan.add('move',swipe(here(.51),here(.92)),undefined,'接着走，直到回到原来的位置');
  }
  plan.add('result',tap(400,249),undefined,'沿接缝核对结果');
}
