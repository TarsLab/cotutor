/** 一次打开一个小数键盘。按键独立于显示原笔的框，交卷截图不会把键盘当成孩子的回答。 */
import {cycleDot,cycleDigits,switchCycleDot} from '../../../schema/legacy-math/cycle.ts';
import {useEffect,useRef} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {decimalInk,decimalKeysMark,decimalKeyLimit,decimalPalette,type DecimalEntry} from '../../../schema/legacy-math/decimal-keys.ts';
import '../book-decimal-keys.css';

export function DecimalKeys({id,cell,ink,open,toggle,disabled,onChange}:{
  id:string;cell:DecimalEntry;ink:Point[][];open:boolean;toggle():void;disabled:boolean;onChange(ink:Point[][]):void;
}){
  const box=useRef<HTMLDivElement>(null);
  const {mode,label}=cell,letters=mode==='读法',palette=decimalPalette(mode);
  const value=decimalKeysMark(mode,ink)??'';
  const cyclic=mode==='循环',digits=cyclic?cycleDigits(value):[];
  function mark(at:number){
    const changed=switchCycleDot(value,at);
    if(shown&&changed.length<=decimalKeyLimit)onChange(decimalInk(mode,changed));
  }
  const shown=open&&!disabled;
  useEffect(()=>{if(shown)box.current?.scrollIntoView({block:'nearest'});},[shown]);
  function append(c:string){
    if(disabled||!shown)return;
    if(c==='退格'){onChange(decimalInk(mode,value.slice(0,-1)));return;}
    if(palette.includes(c)&&value.length<decimalKeyLimit)onChange(decimalInk(mode,value+c));
  }
  return <div ref={box} className="bk-decimal-keys" data-open={shown||undefined} onKeyDown={e=>{
    if(!shown||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Escape')toggle();
    else if(e.key==='Backspace'||e.key==='Delete')append('退格');
    else if(cyclic&&e.key==='*')mark(digits.length-1);
    else if(palette.includes(e.key)&&e.key!==cycleDot)append(e.key);
    else return;
    e.preventDefault();e.stopPropagation();
  }}>
    <button type="button" data-paper-cell={id} aria-label={label+'，'+(value||'输入')} aria-expanded={shown}
      disabled={disabled} onClick={toggle}>{!value?<span data-paper-nav>{letters?'拼读法':'填数'}</span>:
        cyclic?<span className="bk-cycle-number">{digits.map(({digit,marked},i)=>
          <span key={i} data-dot={marked||undefined}>{digit}</span>)}</span>:value}</button>
    {cyclic&&shown&&<div data-paper-nav className="bk-cycle-pad">
      <div>先写到第一个循环节末尾，再点首尾数字加点。只有一位就点一次。</div>
      <div>{digits.map(({digit,marked},i)=>value.includes('.')&&i>value.indexOf('.')&&
        <button type="button" key={i} aria-label={'小数第'+(i-value.indexOf('.'))+'位 '+digit}
          aria-pressed={marked} data-dot={marked||undefined} onClick={()=>mark(i)}>{digit}</button>)}</div>
    </div>}
    {shown&&<div className="bk-decimal-pad" data-paper-nav>
      {[...palette.replace(cycleDot,''),'退格','收起'].map(c=><button key={c} type="button" disabled={c==='退格'?!value:c!=='收起'&&value.length>=decimalKeyLimit}
        onClick={()=>c==='收起'?toggle():append(c)}>{c}</button>)}
    </div>}
  </div>;
}
