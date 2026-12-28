/** 数量关系的三个位置由孩子逐一填写。答卷不示范运算符，跟学先看问题再点两个已知量。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import {quantityNames,quantityWork,quantityX,readTerms,termChoices,termInk,type Quantity} from '../../schema/book-math-quantity.ts';
import type {BookInk} from '../../schema/index.ts';
import './book-math-quantity.css';

export function QuantityPicture({ pen, tool, step, fraction }: MathPanel<Quantity>) {
  const {source,target,names,op,lines,result}=quantityWork(tool);
  const order=[target,...source],done=step+Number(fraction>=1);
  return pen(0, {
    content: names.map((name,i)=>{
        const x=quantityX(i), lit=order[step]===i, label=String(tool.known[i]??'？')+tool.units[i];
        return pen(1, {
          i, x, lit, fill: lit?'#ffecd1':target===i?'#fffdf8':'#e9f5f4', name, fontSize: Math.min(36,196/label.length),
          label,
        });
      }),
    content2: names[target], content3: done>=2?names[source[0]]:'□', content4: done>=3?op:'○',
    content5: done>=3?names[source[1]]:'□',
    content6: done>=4&&pen(2, { content: lines[0], result, content2: tool.units[target]&&'（'+tool.units[target]+'）' }),
  });
}
type Ink=BookInk['ink'];
export function QuantityLab({tool,id,disabled,ink,onChange}:{tool:Quantity;id:string;disabled:boolean;ink:Ink;onChange(ink:Ink):void}) {
  const {family,known}=tool, target=known.indexOf(null), names=quantityNames[family];
  const slots=readTerms(family,ink)??['','',''];
  const [focus,select]=useState<number>();
  const active=focus??slots.indexOf('');
  const put=(key:string)=>{
    if(active<0||disabled) return;
    const next=slots.map((s,j)=>j===active?key:s);
    select(undefined);onChange(termInk(family,next));
  };
  return <div className="bk-quantity" data-paper-cell={id}>
    <div className="bk-qty-form">
      <span>{names[target]} ＝</span>
      {slots.map((s,i)=><button type="button" key={i} aria-pressed={i===active} disabled={disabled}
        aria-label={['左边的量','运算符号','右边的量'][i]+'，'+(s||'空')} onClick={()=>select(i)}>{s||'□'}</button>)}
    </div>
    <div className="bk-math-options" data-paper-nav>
      {active<0?<small>点上面的词或符号可以重选</small>:termChoices(family,active).map(key=>
        <button type="button" key={key} disabled={disabled} onClick={()=>put(key)}>{key}</button>)}
      {active>=0&&slots[active]&&<button type="button" disabled={disabled} onClick={()=>put('')}>取下</button>}
    </div>
  </div>;
}
