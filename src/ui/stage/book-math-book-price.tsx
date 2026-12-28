/** 跟学按总价表的横向次序演示，每栏都对照第一列，避免孩子将示范当成实价。 */
import type { MathPanel } from './book-math-pen.ts';
import {bookCounts,examplePrices,type BookPrice} from '../../schema/book-math-book-price.ts';
export function BookPricePicture({ pen, tool: t, step, fraction }: MathPanel<BookPrice>) {
  const {keys}=examplePrices(t);
  return pen(0, {
    subject: t.subject,
    content: bookCounts.map((n,i)=>pen(1, { n, transform: 'translate('+(139+i*174)+' 0)', i, n2: n, content: step+fraction>i?keys[i]+'元':'？' })),
    content2: step>0&&step<4?'单价 × '+bookCounts[step]+' ＝ 总价':'每一列都从一本的单价算起',
  });
}
