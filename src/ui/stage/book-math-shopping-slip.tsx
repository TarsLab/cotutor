/** 左边核对商品，右边逐项累计。实付与找零使用不同的字段和算式，逐次操作后才显出下一行。 */
import type { MathPanel } from './book-math-pen.ts';
import {slipWork,moneyText,type ShoppingSlip} from '../../schema/book-math-shopping-slip.ts';
export function ShoppingSlipPicture({ pen, tool: t, step, fraction }: MathPanel<ShoppingSlip>) {
  const {sample:w}=slipWork(t),k=Math.floor(step+fraction),n=w.indices.length;
  const {offer,cash,items}=t,index=Math.min(k,n)-1;
  return pen(0, {
    content: t.pair?'例如选这两件':'购买清单',
    content2: items.map((v,i)=>{
        const j=w.indices.indexOf(i),active=j>=0&&k>j;
        return pen(1, { i, y: 58+i*62, active, y2: 96+i*62, name: v.name, price: v.price });
      }),
    content3: offer?'每满'+offer.every+'元减'+offer.off+'元':'收到现金'+cash+'元',
    content4: index>=0&&pen(2, { content: k<n?'小计':offer?'原价':'应收', content2: w.sums[index] }),
    content5: offer&&k>n&&<>
        {pen(3, { times: w.times, every: offer.every })}
        {pen(4, { times: w.times, off: offer.off, cut: w.cut })}
      </>,
    content6: k>n+Number(!!offer)&&pen(5, { content: offer?'实付　'+w.due:'找零　'+moneyText(w.change) }),
  });
}
