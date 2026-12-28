/** 量图用的尺寸以图中毫米为单位。横竖底、外部高和梯形上底共用一套垂足坐标，缩放只改显示比例。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
export type AreaRuler=Extract<MathTool,{kind:'areaRuler'}>;
export const rulerNames=['长方形','平行四边形','三角形','梯形'] as const;
export type RulerSpec={name:typeof rulerNames[number];bottom:number;rise:number;offset:number;top?:number;vertical?:boolean};
export const rulerInfo=(t:RulerSpec)=>{
  const {bottom:b,rise:h,offset:u,vertical:v,name}=t;
  const a=t.top??(name==='三角形'?0:b);
  const low=Math.min(u,0),high=Math.max(b,u+a);
  const scale=Math.min(600/(v?h:high-low),242/(v?high-low:h));
  const at=(x:number,y:number):Point=>v?[400+(y-h/2)*scale,160+(x-(high+low)/2)*scale]:
    [400+(x-(high+low)/2)*scale,160+(h/2-y)*scale];
  const shape=[at(0,0),at(b,0),at(u+a,h),...a?[at(u,h)]:[]];
  const anchors=Array.from({length:a+1},(_,i)=>i+u);
  const feet=Array.from({length:high-low+1},(_,i)=>i+low);
  const joint=Math.round((Math.max(0,u)+Math.min(b,u+a))/2);
  const sample=a?joint:u;
  return {a,b,h,u,low,high,at,shape,anchors,feet,sample};
};
export function rulerInk(t:RulerSpec,from:number,to?:number):Point[][]{
  const {low}=rulerInfo(t);
  return [[[from-low+1,1]],...to===undefined?[]:[[[to-low+1,2] as Point]]];
}
export function readRuler(t:RulerSpec,ink:Point[][]){
  if(!ink.length||ink.length>2||ink.some((r,i)=>r.length!==1||r[0][1]!==i+1||!Number.isInteger(r[0][0])))return;
  const {low,anchors,feet}=rulerInfo(t);
  const [from,to]=ink.map(([[x]])=>x+low-1);
  if(!anchors.includes(from)||to!==undefined&&!feet.includes(to))return;
  return {from,to:to as number|undefined};
}
export function rulerFootMark(t:RulerSpec,ink:Point[][]){
  const p=readRuler(t,ink);
  if(p?.to===undefined)return;
  return p.from===p.to?'画出对应的高':'线段与底不垂直';
}
export function describeRuler(t:RulerSpec,ink:Point[][]){
  const p=readRuler(t,ink);
  if(!p)return '还没有画高';
  if(p.to===undefined)return '只选了起点';
  return rulerFootMark(t,ink)+(p.to<0||p.to>t.bottom?'，落在底的延长线上':'，落在底边上');
}
export function rulerAnswers(t:AreaRuler){
  const {a,b,h}=rulerInfo(t),trap=t.name==='梯形';
  const keys=['画出对应的高'];
  if(t.identify)return {keys:['AB、CD','两底','两腰'],demo:['AB和CD平行，分别是上底和下底','BC和DA是两腰']};
  if(t.drawOnly)return {keys,demo:['从上底任一点向下底作垂线','两底间的垂直线段是梯形的高']};
  const area=(a+b)*h/200;
  const measures=trap?[a/10,b/10,h/10]:[b/10,h/10];
  const expression=(trap?'('+a/10+'+'+b/10+')':b/10)+'×'+h/10+(trap||!a?'÷2':'');
  return {keys:[...keys,...measures.map(String),String(area)],demo:['按图尺量，单位为厘米',expression+'='+area+'（平方厘米）']};
}
export function areaRulerDrawing(t:AreaRuler,plan:ReturnType<typeof layout>){
  const {at,h,b,sample}=rulerInfo(t);
  if(t.identify){
    const {shape:[d,c,b,a]}=rulerInfo(t);
    plan.add('ready',swipe(a,b),undefined,'沿着上面这条边，找找哪条边和它的方向一样');
    plan.add('group',swipe(d,c),undefined,'从左到右描出另一条平行边');
    plan.add('result',swipe(b,c),undefined,'找出另外一组，给四条边取名');
    return;
  }
  plan.add('ready',tap(...at(b/2,0)),undefined,'认准指定的底，沿边放好图尺');
  plan.add('move',swipe(at(sample,h),at(sample,0)),undefined,'找到与底垂直的线段');
  plan.add('group',tap(...at(sample,h/2)),undefined,'从零刻度开始检查垂直距离');
  plan.add('result',tap(...at(b/2,0)),undefined,'用底与对应的高说明面积');
}
