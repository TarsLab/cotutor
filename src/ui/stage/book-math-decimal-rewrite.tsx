/** 原数与新写法逐位相对。整数后添零时不画竖的对齐线，避免把不再同位的数字当成相同的值。 */
import type { MathPanel } from './book-math-pen.ts';
import {rewriteWork,type DecimalRewrite} from '../../schema/book-math-decimal-rewrite.ts';
export function DecimalRewritePicture({ pen, tool: t, step, fraction }: MathPanel<DecimalRewrite>) {
  const {after,n,x,common,compare}=rewriteWork(t),p=step+fraction;
  const ink='#174767',green='#036658',orange='#974814';
  const row=(value:string,y:number,original:boolean)=>pen(0, {
    transform: 'translate(0 '+y+')',
    content: [...value].map((v,i)=>{
        const changed=i>=common&&p>=1;
        return pen(1, {
          i, transform: 'translate('+x(i)+' 0)', fill: changed?'#ffe5c5':v==='.'?'#daf2e5':'#e6f1fa',
          fill2: changed?orange:v==='.'?green:ink, v, content: original&&changed&&p>=2&&pen(2, { orange }),
        });
      }),
  });
  return pen(3, {
    ink, content: row(t.value,76,true),
    content2: p>=1&&pen(4, { content: t.mode==='化简'?'只去掉小数末尾的零':t.mode==='添零'?'末尾直接添一个 0':'写成'+t.mode+'小数' }),
    content3: p>=2&&row(after,217,false),
    content4: p>=3&&pen(5, { green, content: compare==='＝'?'大小不变':'原数的 10 倍' }),
    content5: p>=1&&p<2&&n>t.value.length&&pen(6, { x: x(common)-25, width: 58*(n-common)-6, orange }),
  });
}
