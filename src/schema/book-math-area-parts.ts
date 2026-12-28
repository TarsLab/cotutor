/** 按同一个坐标系分块。分割将不重叠部分相加，添补先看整个外框，再扣除缺口。同色多片可作一组。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
export type AreaParts=Extract<MathTool,{kind:'areaParts'}>;
export const partColors=['蓝','黄','绿','紫','橙','红','粉','灰'] as const;
export const partMethods=['合计','逐块合计','逐块','涂色'] as const;
export function outlineArea(ps:Point[]){
  return Math.abs(ps.reduce((s,[x,y],i)=>{
    const [u,v]=ps[(i+1)%ps.length];
    return s+x*v-y*u;
  },0))/2;
}
const rounded=(n:number)=>Math.round(n*100)/100;
export function piecesWork(t:AreaParts){
  const each=t.pieces.map(p=>p.faces.reduce((v,ps)=>v+outlineArea(ps),0));
  if(t.pieces[0].cut||each.some(n=>n<=0||Math.abs(n-rounded(n))>.0001))return;
  const values=each.map(rounded),raw=each.reduce((v,s,i)=>v+(t.pieces[i].cut?-s:s),0),sum=rounded(raw);
  if(sum<=0||Math.abs(raw-sum)>.0001)return;
  const {method:m,unit}=t;
  const answer=m==='涂色'?[values[0]]:m==='逐块合计'?[...values,sum]:m==='合计'?[sum]:values;
  const formula=values.map((a,i)=>(!i?'':t.pieces[i].cut?'−':'+')+a).join('')+'='+sum;
  const demo=m==='涂色'?['整体'+sum+unit,t.pieces[0].name+values[0]+unit]:
    m==='逐块'?t.pieces.map((p,i)=>p.name+values[i]).reduce((a,s,i)=>{
      const j=Math.floor(i/3);
      a[j]=a[j]?a[j]+'，'+s:s;
      return a;
    },[] as string[]):[formula+'（'+unit+'）'];
  return {values,sum,keys:answer.map(String),demo};
}
export function areaPartsDrawing(t:AreaParts,plan:ReturnType<typeof layout>){
  const cut=t.pieces.some(p=>p.cut);
  plan.add('ready',tap(310,126),undefined,'顺着轮廓辨认要算的面');
  plan.add('group',swipe([276,96],[276,237]),undefined,cut?'先补齐外框':'找准分界线');
  plan.add('move',tap(477,115),undefined,cut?'找出补进的部分':'依次看每一块');
  plan.add('result',tap(406,238),undefined,cut?'从大图扣除缺口':'分清整幅和局部');
}
