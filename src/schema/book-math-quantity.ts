/**
 * 三量关系的题目只提供两个已知数。按所求量排出正向和反向算式，
 * 一次选择记录哪个位置用哪张卡，改符号时保留已经摆在两端的数量。
 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
export type Quantity=Extract<MathTool,{kind:'quantity'}>;
type Family=Quantity['family'];
export const quantityNames={
  购物:['单价','数量','总价'],
  行程:['速度','时间','路程'],
  分合:['分量甲','分量乙','总量'],
  // 前两项相加或相乘得到第三项，倒推时固定由第三项减或除。
  加法:['加数甲','加数乙','和'],
  减法:['差','减数','被减数'],
  乘法:['因数甲','因数乙','积'],
  除法:['商','除数','被除数'],
};
export const mathSymbols=['+','−','×','÷'];
export const quantityX=(i:number)=>156+i*244;
export function quantityWork(t:Quantity) {
  const known=t.known, target=known.indexOf(null), plus=t.family==='分合'||t.family==='加法'||t.family==='减法';
  const source=target===2?[0,1]:[2,1-target];
  const [l,r]=source.map(i=>known[i]!);
  const op=target===2?(plus?'+':'×'):(plus?'−':'÷');
  const result=target===2?(plus?l+r:l*r):(plus?l-r:l/r);
  const names=quantityNames[t.family];
  const orders=target===2?[source,[source[1],source[0]]]:[source];
  const formulas=orders.map(([i,j])=>names[i]+op+names[j]);
  const lines=[...new Set(orders.map(([i,j])=>known[i]+op+known[j]))];
  const expressions=[...lines,...lines.map(s=>s+'='+result)];
  const suffix=t.units[target]?'（'+t.units[target]+'）':'';
  const demo=[names[target]+'＝'+formulas[0],lines[0]+'＝'+result+suffix];
  return {source,target,result,op,names,formulas,lines,expressions,demo};
}

export function quantityDrawing(t:Quantity,plan:ReturnType<typeof layout>) {
  const {source,target,names}=quantityWork(t);
  plan.add('ready',tap(quantityX(target),84),undefined,'找出要求的'+names[target]);
  for(const i of source) plan.add('group',tap(quantityX(i),84),undefined,'指出已知的'+names[i]);
  plan.add('result',swipe([174,254],[626,254]),undefined,'把数量关系换成算式');
}

export const termChoices=(family:Family,i:number)=>i===1?mathSymbols:quantityNames[family];
export function readTerms(family:Family,ink:Point[][]) {
  const parts=['','',''];
  for(const stroke of ink) {
    if(stroke.length!==1) return;
    const [pos,index]=stroke[0],i=pos-1;
    if(parts[i]!=='' || !Number.isInteger(index)) return;
    const key=termChoices(family,i)[index-1];
    if(!key) return;
    parts[i]=key;
  }
  return parts;
}
export function termInk(family:Family,parts:string[]):Point[][] {
  return parts.flatMap((v,i):Point[][]=>v?[[[i+1,termChoices(family,i).indexOf(v)+1]]]:[]);
}
export function termMark(family:Family,ink:Point[][]) {
  const parts=readTerms(family,ink);
  if(parts?.every(Boolean)) return parts.join('');
}
