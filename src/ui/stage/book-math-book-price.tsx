/** 跟学按总价表的横向次序演示，每栏都对照第一列，避免孩子将示范当成实价。 */
import {bookCounts,examplePrices,type BookPrice} from '../../schema/book-math-book-price.ts';
export function BookPricePicture({tool:t,step,fraction}:{tool:BookPrice;step:number;fraction:number}){
  const {keys}=examplePrices(t);
  return <g textAnchor="middle" fill="#204867">
    <text x="400" y="58" fontSize="30">拿{t.subject}书举例，实际单价请看手里的书</text>
    {bookCounts.map((n,i)=><g key={n} transform={'translate('+(139+i*174)+' 0)'}>
      <rect x="-82" y="91" width="164" height="146" rx="12" fill={i?'#e6f4f0':'#fcefdc'}/>
      <text y="137" fontSize="29">{n}本</text>
      <text y="201" fill={i?'#006356':'#98470c'} fontSize="33">{step+fraction>i?keys[i]+'元':'？'}</text>
    </g>)}
    <text x="400" y="292" fontSize="31">{step>0&&step<4?'单价 × '+bookCounts[step]+' ＝ 总价':'每一列都从一本的单价算起'}</text>
  </g>;
}
