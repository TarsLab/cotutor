/** 小数脱式板的加减复用竖式，混合运算与分配、提取从原式推导。每一步只替换选中的两项，外层减号和其余数照抄。 */
import type {MathTool} from './book-math-lesson.ts';
import {decimalRoute} from './book-math-decimal-route.ts';
import {columnWork} from './book-math-decimal-column.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';
export type DecimalMix=Extract<MathTool,{kind:'decimalMix'}>;
const chain=/^(0|[1-9]\d{0,3})(\.\d{1,3})?([+−](0|[1-9]\d{0,3})(\.\d{1,3})?){2,4}$/;
export function decimalTrace(expression:string){
  const flat=expression.replace(/[()]/g,'');
  if(expression.length>32||!chain.test(flat)||!flat.includes('.'))return;
  if(expression!==flat&&!/^(?:[\d.]+[+−])*\([\d.]+(?:[+−][\d.]+)+\)(?:[+−][\d.]+)*$/.test(expression))return;
  const terms=flat.split(/[+−]/),ops=flat.match(/[+−]/g)!;
  const choices=[...new Set(ops.map((c,i)=>terms[i]+c+terms[i+1]))];
  const rows=[];
  let line=expression;
  for(let i=0;i<ops.length;i++){
    const start=line.indexOf('(')+1;
    const part=line.slice(start).match(/^([\d.]+)([+−])([\d.]+)/);
    if(!part)return;
    const [formula,a,op,b]=part;
    const work=columnWork({values:[a,b],sign:op==='+'?'+':'−'});
    if(!work.valid)return;
    const end=start+formula.length,k=start>0&&line[end]===')'?1:0;
    const next=line.slice(0,start-k)+work.result+line.slice(end+k);
    rows.push({line,formula,start,end,value:work.result,next});
    line=next;
  }
  const demo=[expression+'＝'+line];
  return {rows,result:line,choices,demo};
}
export function mixWork(t:DecimalMix){
  if(t.route)return decimalRoute(t);
  const w=decimalTrace(t.expression);
  return w&&{...w,values:w.rows.map(r=>r.value)};
}
export function mixCoords(s:string){
  const pitch=Math.min(36,676/s.length);
  return {pitch,x:(j:number)=>400+(j+.5-s.length/2)*pitch};
}
export function decimalMixDrawing(t:DecimalMix,plan:ReturnType<typeof layout>){
  const {rows}=mixWork(t)!;
  if(rows[0].line!==t.expression)plan.add('move',swipe([214,164],[585,164]),undefined,'按运算律改写，比较两式里各项的去向');
  for(const {line,start,end} of rows){
    const {x}=mixCoords(line);
    plan.add('group',swipe([x(start),83],[x(end-1),83]),undefined,line.includes('(')?'先看括号里的一步':/[×÷]/.test(line)?'先乘除，后加减，同级从左往右':'在加减算式里先算最左边的一步');
    plan.add('result',tap(400,247),undefined,'把算出的数放回来，其余没动的部分照写');
  }
}
