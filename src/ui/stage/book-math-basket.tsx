/** 选购时，清单的金额从孩子自己记录的份数计算。不显示还缺哪些方案，跟学的分组不带到答卷。 */
import { basketCount,basketInk,basketLine,basketPrice,baskets,basketY,emptyBasket,readBaskets,type Basket } from '../../schema/book-math-basket.ts';
import type {BookInk} from '../../schema/index.ts';
import './book-math-basket.css';

export const BasketPicture = { baskets, basketPrice, basketY };

type Ink=BookInk['ink'];
export function BasketLab({tool,id,ink,disabled,onChange}:{tool:Basket;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}) {
  const n=tool.items.length, {draft,rows}=readBaskets(n,ink)??emptyBasket(n), total=basketCount(tool,draft);
  const repeat=rows.some(r=>r.counts.join()===draft.join());
  const edit=(index:number,delta:number)=>onChange(basketInk({draft:draft.map((x,i)=>x+(i===index?delta:0)),rows}));
  const save=()=>onChange(basketInk({draft:Array<number>(n).fill(0),rows:[...rows,{counts:draft,chosen:false}]}));
  return <div className="bk-basket" data-paper-cell={id}>
    <div className="bk-basket-count">已取 {total} / {tool.need} {tool.unit}</div>
    {tool.items.map(({name,size,price},i)=><div className="bk-basket-item" key={i}>
      <span>{name}<small>{size>1?size+tool.unit+' · ':''}{price}元</small></span>
      <div className="bk-math-options">
        <button type="button" data-paper-nav disabled={disabled||!draft[i]} onClick={()=>edit(i,-1)} aria-label={'少选'+name}>−</button>
        <strong>{draft[i]}</strong>
        <button type="button" data-paper-nav disabled={disabled||total+size>tool.need||!!tool.distinct&&!!draft[i]}
          onClick={()=>edit(i,1)} aria-label={'多选'+name}>＋</button>
      </div>
    </div>)}
    <div className="bk-math-options" data-paper-nav>
      <button type="button" onClick={save} disabled={disabled||total!==tool.need||repeat}>{repeat?'已记过':'记下这种买法'}</button>
      <button type="button" disabled={disabled||!total} onClick={()=>onChange(basketInk({...emptyBasket(n),rows}))}>重选</button>
    </div>
    {!!rows.length&&<>
      <p>{tool.limit?'点选所有不超过'+tool.limit+'元的买法':'点选最省钱的买法'}</p>
      <div className="bk-math-options">{rows.map(({counts,chosen},i)=><button key={i} type="button"
        aria-pressed={chosen} disabled={disabled} onClick={()=>onChange(basketInk({draft,
          rows:rows.map((r,j)=>i===j?{counts,chosen:!chosen}:r)}))}>{basketLine(tool,counts)}</button>)}</div>
    </>}
  </div>;
}
