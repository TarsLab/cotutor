/** 同一张卡的长度、姓名、人民币数随卡移动。独立作答可交换任意两张，不替孩子选名次或符号。 */
import { useState } from 'react';
import { amountPlaces,firstDifference,hundredths,orderAfter,orderRow,orderSign,positionX,type DecimalOrder } from '../../schema/book-math-decimal-order.ts';
import './book-math-paper-cut.css';

export const DecimalOrderPicture = { hundredths, orderSign, firstDifference, amountPlaces, positionX, orderAfter, orderRow };

export function DecimalOrderLab({tool:t}:{tool:DecimalOrder}){
  const [cards,setCards]=useState(t.items),[selected,set]=useState<number>();
  function choose(i:number){
    if(selected===undefined){set(i);return;}
    const next=[...cards];
    [next[i],next[selected]]=[next[selected],next[i]];
    setCards(next);set(undefined);
  }
  return <div className="bk-cutout bk-decimal-sort" data-paper-nav="">
    <small>点两张卡交换位置，再填到下面</small>
    <div>{cards.map((a,i)=><button type="button" key={i} aria-pressed={selected===i}
      style={{background:selected===i?'#a8e4d0':undefined}} onClick={()=>choose(i)}>{a.name} {a.value}{a.unit}</button>)}</div>
  </div>;
}
