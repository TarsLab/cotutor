/** 同一个十分之一逐级细分。每一行保留相同的起止位置，让不同的分母和相同的实际长度对上。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap} from './book-lesson-story.ts';
export type DecimalProof=Extract<MathTool,{kind:'decimalProof'}>;
export function proofRows(t:DecimalProof){
  const m=t.meter?'米':'';
  const labels=['分米','厘米','毫米'];
  const rows=labels.slice(0,t.meter?3:2).map((u,i)=>{
    const v='0.'+t.tenths+'0'.repeat(i),n=t.tenths*10**i;
    return {v,n,label:t.meter?n+u:n+'个'+(i?'0.01':'0.1')};
  });
  return {rows,line:rows.map(({v})=>v+m).join('＝')};
}
export function decimalProofDrawing(t:DecimalProof,plan:ReturnType<typeof layout>){
  if(t.meter){
    for(let i=0;i<3;i++){
      const y=76+84*i;
      plan.add(i?'group':'ready',swipe([115,y],[578,y]),undefined,'保持长度不变，改用更细的长度单位量');
    }
  }else{
    plan.add('ready',tap(202,133),undefined,'看左图的十个直条占了几条');
    plan.add('group',swipe([481,47],[481,232]),undefined,'再把每条平均分成十格');
    plan.add('group',tap(578,136),undefined,'对照涂色的总面积');
  }
  plan.add('result',tap(400,304),undefined,'只在小数末尾添零时，实际所表示的量不变');
}
