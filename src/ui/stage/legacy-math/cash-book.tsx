/** 孩子试算后按原表逐格抄回。前一笔只显示孩子自己填过的数字，试算、撤回和合计不会改写别处的格子。 */
import {useState} from 'react';
import {cashPress,cashWork,money,columns,type CashBook} from '../../../schema/legacy-math/cash-book.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {decimalInk,decimalKeysMark} from '../../../schema/legacy-math/decimal-keys.ts';

export const CashBookPicture = { cashWork, money, columns };
function CashCalculator(){
  const [value,write]=useState('');
  const [line,result]=value.split('＝');
  return <details className="bk-calc" data-paper-nav>
    <summary>打开加减计算器</summary>
    <output aria-live="polite"><span>{line||'输入金额（元）'}</span><strong>＝{result}</strong></output>
    <div className="bk-math-options" style={{gridTemplateColumns:'repeat(4,minmax(0,1fr))'}}>
      {['7','8','9','清空','4','5','6','退格','1','2','3','＋','0','.','−','＝'].map(key=>
        <button type="button" key={key} disabled={value===cashPress(value,key)} style={{gridColumn:'span 1',minHeight:44}}
          onClick={()=>write(v=>cashPress(v,key))}>{key}</button>)}
    </div>
  </details>;
}
interface Props {
  tool:CashBook;ids:string[];disabled:boolean;previous?:string[];
  at(id:string):Point[][];change(id:string,ink:Point[][]):void;
}
export function CashBookLab({tool,ids,at,change,disabled,previous}:Props){
  const [i,select]=useState<number>();
  const digit=(id:string)=>decimalKeysMark('原样',at(id))??'□';
  const prev=previous?.map(digit).join(''),ask=tool.ask;
  const start=typeof ask!=='number'?'':ask===0?money(tool.opening):prev&&prev.length===5?prev.slice(0,3)+'.'+prev.slice(3):'';
  return <div style={{width:'100%',maxWidth:360,textAlign:'center'}}>
    {start&&<div style={{fontSize:'max(16px,.83em)'}}>{ask===0?'上月结存':'上笔所填'}　{start} 元</div>}
    {!disabled&&<CashCalculator/>}
    <div style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:2,marginTop:12}}>
      {ids.map((id,j)=><div key={id}>
        <span style={{fontSize:18}}>{columns[j]}</span>
        <button type="button" data-paper-cell={id} aria-label={columns[j]+'位'+digit(id)} aria-pressed={i===j} disabled={disabled}
          style={{display:'block',minHeight:46,width:'100%',background:i===j?'#e2f7f2':'#fffefa',fontSize:23,color:'#18517c',
            border:i===j?'2px solid #0e7a69':'1px solid #b4b6a4',borderRadius:7}} onClick={()=>select(i===j?undefined:j)}>{digit(id)}</button>
      </div>)}
    </div>
    {i!==undefined&&!disabled&&<div data-paper-nav className="bk-math-options" style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:4,marginTop:8}}>
      {[...'1234567890'].map(k=><button key={k} type="button" style={{minWidth:0,minHeight:44,padding:0}}
        onClick={()=>{change(ids[i],decimalInk('原样',k));select(i===4?undefined:i+1)}}>{k}</button>)}
      <button type="button" style={{gridColumn:'span 3'}} onClick={()=>change(ids[i],[])}>清除这一格</button>
      <button type="button" style={{gridColumn:'span 2'}} onClick={()=>select(undefined)}>收起</button>
    </div>}
  </div>;
}
