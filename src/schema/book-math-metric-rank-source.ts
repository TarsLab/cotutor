/** 排序题按题面姓名逐行核对。先排除并列与不能换算的量，复名数的厘米只接在整数米后。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {metricItem} from './book-math-decimal-compare-source.ts';
import {metricUnits,compareDecimals} from './book-math-metric.ts';
import {rankLabel,rankValue,rankWork,type MetricRank} from './book-math-metric-rank.ts';
const name=z.string().trim().min(1).max(4).regex(/^[^、＜＞]+$/);
const item=metricItem.extend({name,cm:z.int().min(1).max(99).optional()});
export const rankCardsShape={kind:z.literal('rankCards'),names:z.array(name).min(3).max(5)};
export const metricRankTool=z.strictObject({kind:z.literal('metricRank'),items:z.array(item).min(3).max(5),
  to:z.enum(metricUnits),ascending:z.boolean()}).refine(t=>{
  const values=t.items.map(v=>rankValue(v,t.to));
  return new Set(t.items.map(v=>v.name)).size===t.items.length&&
    t.items.every(v=>(!v.cm||v.unit==='米'&&!v.value.includes('.'))&&rankLabel(v).length<=10)&&
    values.every((s,i)=>s&&s.length+t.to.length<=10&&values.slice(0,i).every(v=>v&&compareDecimals(s,v)!==0));
},'请核对原量和目标单位，名称与换算结果不可重复');
export function metricRankProblem(t:MetricRank,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {order,line}=rankWork(t),[b]=blanks;
  if(blanks.length!==1||b.kind!=='rankCards'||demo.join()!==line||keys[0].length!==1||
    !sameMathValues(b.names,t.items.map(v=>v.name))||keys[0][0]!==order.map(i=>b.names[i]).join('、'))
    return '按可比单位核对顺序，原来的量与名字要在一张卡上';
}
