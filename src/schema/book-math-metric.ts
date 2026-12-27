/** 比大小、排序和换算共用的十进制进率。先按量纲对齐单位，再以十进制字符串移位，避免二进制舍入影响判读。 */
import {decimalCanonical} from './book-math-decimal-keys.ts';

export const metricUnits=['','万','亿','元','角','分','毫米','厘米','分米','米','千米','克','千克','吨','秒',
  '平方厘米','平方分米','平方米','公顷','平方千米','米/分','千米/分','米/秒','千米/秒'] as const;
export type MetricUnit=typeof metricUnits[number];
export type Measure={value:string;unit:MetricUnit};
const metrics:Record<MetricUnit,[string,number]>={
  '':['数',0],万:['数',4],亿:['数',8],元:['钱',2],角:['钱',1],分:['钱',0],
  毫米:['长',0],厘米:['长',1],分米:['长',2],米:['长',3],千米:['长',6],
  克:['重',0],千克:['重',3],吨:['重',6],秒:['时',0],
  平方厘米:['面积',0],平方分米:['面积',2],平方米:['面积',4],公顷:['面积',8],平方千米:['面积',10],
  '米/分':['每分',0],'千米/分':['每分',3],'米/秒':['每秒',0],'千米/秒':['每秒',3]
};
export function metricShift(from:MetricUnit,to:MetricUnit){
  const [a,x]=metrics[from],[b,y]=metrics[to];
  return a===b?x-y:undefined;
}
export function shiftDecimal(value:string,move:number,keep=false){
  const [a,b='']=value.split('.'),digits=a+b,i=a.length+move;
  const whole=(i<=0?'0':digits.slice(0,i).padEnd(i,'0')).replace(/^0+(?=\d)/,'');
  const more='0'.repeat(Math.max(0,-i))+digits.slice(Math.max(0,i));
  const changed=whole+(more?'.'+more:'');
  return keep?changed:decimalCanonical(changed);
}
export function convertedAmount(item:Measure,to:MetricUnit){
  const move=metricShift(item.unit,to);
  return move===undefined?undefined:move?shiftDecimal(item.value,move):item.value;
}
export function alignedDecimals(values:string[]){
  const split=values.map(v=>v.split('.')),left=Math.max(...split.map(([a])=>a.length));
  const right=Math.max(...split.map(([,b])=>b?.length??0));
  const rows=split.map(([a,b=''])=>a.padStart(left,'0')+b.padEnd(right,'0'));
  return {left,right,rows};
}
export function compareDecimals(a:string,b:string){
  const {rows:[l,r]}=alignedDecimals([a,b]);
  return l===r?0:l>r?1:-1;
}
