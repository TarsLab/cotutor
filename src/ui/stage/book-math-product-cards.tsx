/** 摆卡时允许更改任意位置。保存后按试算顺序逐行记录，只有孩子点选的一行才参与最大积核对。 */
import {Fragment,useState} from 'react';
import {cardCases,pickInk,productLine,readPicks,startPicks,type ProductCards} from '../../schema/book-math-product-cards.ts';
import type {BookInk} from '../../schema/index.ts';
import './book-math-product-cards.css';

export const ProductCardsPicture = { cardCases, productLine };
type Ink=BookInk['ink'];
export function ProductCardsLab({tool,ink,id,disabled,onChange}:{
  tool:ProductCards; ink:Ink; id:string; disabled:boolean; onChange(ink:Ink):void;
}) {
  const state=readPicks(tool.cards,ink)??startPicks();
  const {list,draft,chosen}=state;
  const [at,focus]=useState<number>();
  const cursor=at??draft.indexOf('_');
  const send=(next:string)=>{onChange(pickInk({...state,draft:next}));focus(undefined);};
  const update=(i:number,d:string)=>send(draft.slice(0,i)+d+draft.slice(i+1));
  const label=['三位数的百位','三位数的十位','三位数的个位','两位数的十位','两位数的个位'];
  return <div className="bk-card-products" data-paper-cell={id}>
    <div data-paper-nav>
      <small>{cursor<0?'记下后可以再摆一组':'点数字放入框中，点已放的数字取回'}</small>
      <div className="bk-math-options">
        {[...tool.cards].map(d=><button key={d} type="button" aria-label={'卡片'+d}
          disabled={disabled||cursor<0||draft.includes(d)||d==='0'&&(cursor===0||cursor===3)}
          onClick={()=>update(cursor,d)}>{d}</button>)}
      </div>
    </div>
    <div className="bk-card-slots">
      {[...draft].map((d,i)=><Fragment key={i}>
        {i===3&&<span>×</span>}
        <button type="button" aria-label={label[i]+'，'+(d==='_'?'空':d)} aria-pressed={i===cursor}
          disabled={disabled} onClick={()=>{if(d==='_')focus(i);else {update(i,'_');focus(i);}}}>{d==='_'?'　':d}</button>
      </Fragment>)}
    </div>
    <div data-paper-nav className="bk-math-options">
      <button type="button" disabled={disabled||draft.includes('_')||list.includes(draft)}
        onClick={()=>{onChange(pickInk({...state,list:[...list,draft],draft:'_____'}));focus(undefined);}}>
        {list.includes(draft)?'已经记过':'记下这一式'}</button>
      <button type="button" disabled={disabled||draft==='_____'} onClick={()=>send('_____')}>重新摆</button>
    </div>
    {!!list.length&&<>
      <small>点选你认为积最大的算式</small>
      <div className="bk-math-options">
        {list.map(s=><button key={s} type="button" aria-pressed={chosen===s} disabled={disabled}
          onClick={()=>onChange(pickInk({...state,chosen:s===chosen?undefined:s}))}>{productLine(s)}</button>)}
      </div>
    </>}
  </div>;
}
