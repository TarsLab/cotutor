/** 先把不足一个大单位的部分单独换算。复名数里已有的整份不参加这次移位，末尾零可以化简。 */
import type {MathTool} from './book-math-lesson.ts';
import {metricShift,shiftDecimal} from './book-math-metric.ts';
import {tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type MetricChange=Extract<MathTool,{kind:'metricChange'}>;
export function changeWork(t:MetricChange){
  const {value,from,to,whole}=t;
  const move=metricShift(from,to)!,factor=String(10**Math.abs(move));
  const shifted=shiftDecimal(value,move,true),simple=shiftDecimal(value,move);
  const result=whole?String(whole)+simple.slice(1):simple;
  const before=(whole?whole+to:'')+value+from;
  const line=before+'＝'+result+to;
  const rate=move>0?'1'+from+'＝'+factor+to:'1'+to+'＝'+factor+from;
  const op=value+(move>0?'×':'÷')+factor;
  return {before,move,factor,rate,op,shifted,simple,result,line};
}
export function metricChangeDrawing(t:MetricChange,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(397,52),undefined,'说出两个单位和它们之间的进率');
  plan.add('group',tap(383,125),undefined,'换成较小的单位，数量变大。换成较大的单位，数量变小');
  plan.add('move',tap(415,197),undefined,'按进率里一后面的零的个数移动小数点');
  if(t.whole)plan.add('group',tap(416,244),undefined,'把原来的整份和刚换算的部分合起来');
  plan.add('result',tap(400,296),undefined,'保留原单位对照，验看换算结果的大小');
}
