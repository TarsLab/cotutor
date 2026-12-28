/** 等份转盘和实物涂色。每个位置独立保存，核对每色所占的份数，不固定各色的排列；公平盘允许留出重转区。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type ChancePaint=Extract<MathTool,{kind:'chancePaint'}>;
export const designs=['方块','球','棱锥','方体面','三色盘','蓝多红少','公平盘'] as const;
export type Design=typeof designs[number];
export const paintChoices=(mode:Design)=>mode==='公平盘'?'红蓝黄绿重':mode==='方体面'?'红蓝':'红黄蓝';
export const startSize=(mode:Design)=>mode==='方体面'?6:designs.indexOf(mode)<3?5:8;
export function schemeInk(mode:Design,colors:string):Point[][]{
  const palette='空'+paintChoices(mode);
  return [[...colors].map((c,i):Point=>[i+1,palette.indexOf(c)+1])];
}
export function readScheme(mode:Design,ink:Point[][]){
  const palette='空'+paintChoices(mode),row=ink[0];
  if(ink.length!==1||!row||(mode==='公平盘'?(row.length<2||row.length>12):row.length!==startSize(mode))||
    row.some(([x,y],i)=>x!==i+1||!Number.isInteger(y)||y<1||y>palette.length))return;
  return row.map(([,i])=>palette[i-1]).join('');
}
export function byColor(s:string){
  return [...new Set(s)].map(c=>({c,count:[...s].filter(k=>k===c).length}));
}
export function schemeWorks(mode:Design,colors:string){
  if(!readScheme(mode,schemeInk(mode,colors))||colors.includes('空'))return false;
  const n=(c:string)=>[...colors].filter(x=>x===c).length;
  const red=n('红'),yellow=n('黄'),blue=n('蓝');
  switch(mode){
    case '方块':return blue===5;
    case '球':return !yellow;
    case '棱锥':return red>0&&red<5;
    case '方体面':return red>blue&&blue>0;
    case '三色盘':return !!(red&&yellow&&blue);
    case '蓝多红少':return blue>yellow&&yellow>red&&red>0;
    case '公平盘':{
      const teams=byColor(colors).filter(a=>a.c!=='重');
      return teams.length>=2&&teams.every(a=>a.count===teams[0].count);
    }
  }
}
export function chanceFillMark(b:{mode:Design},ink:Point[][]){
  const s=readScheme(b.mode,ink);
  if(s&&!s.includes('空'))return schemeWorks(b.mode,s)?'符合条件':'另种分配';
}
export const colorSummary=(s:string)=>byColor(s).map(({c,count})=>
  (c==='空'?'未涂':c==='重'?'重转':c)+count).join('，');
export function describeScheme(b:{mode:Design},ink:Point[][]){
  const colors=readScheme(b.mode,ink);
  return colors?b.mode+'按位置为'+colors+'。'+colorSummary(colors)+(b.mode==='公平盘'?'，每色一方，重表示重转。':''):'还没有涂色';
}
export function schemeExample(mode:Design){
  return {方块:'蓝蓝蓝蓝蓝',球:'蓝红红蓝红',棱锥:'红蓝蓝黄蓝',方体面:'蓝红红红蓝红',
    三色盘:'红红黄红蓝黄蓝蓝',蓝多红少:'蓝红蓝黄蓝黄蓝蓝',公平盘:'红蓝黄重红蓝黄重'}[mode];
}
export function spinnerIndex(angle:number,n:number){
  return Math.floor(((angle%360+360)%360)*n/360);
}
export const pointAngle=(i:number,n:number)=>(i+.5)*360/n;
export function chancePaintDrawing(t:ChancePaint,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(195,148),undefined,t.mode==='读盘'?'确认每份同样大':'数清可以涂色的位置');
  plan.add('group',swipe([106,142],[268,142]),undefined,t.mode==='读盘'?'相同颜色的份数合起来':'按要求分配各色');
  plan.add('move',tap(568,155),undefined,'比较各色占的份数');
  plan.add('result',tap(555,249),undefined,t.mode==='公平盘'?'比较每一方获胜的机会':'说说每种颜色出现的机会');
}
