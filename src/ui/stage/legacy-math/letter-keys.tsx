/** 字母、乘号、平方单列。原笔只存单个按键，改写从光标处开始，交卷不拍入编辑按钮。 */
import {useEffect,useRef,useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {letterInk,letterLimit,letterMark,letterPalette,type LetterField} from '../../../schema/legacy-math/letters.ts';
import '../book-letter-keys.css';

export function LetterKeys({cell,id,ink,open,toggle,disabled,onChange}:{
  cell:LetterField;id:string;ink:Point[][];open:boolean;toggle():void;disabled:boolean;onChange(v:Point[][]):void
}){
  const ref=useRef<HTMLDivElement>(null),[caret,move]=useState<number>();
  const shown=open&&!disabled,chars=letterPalette(cell),value=letterMark(cell,ink)??'';
  const cursor=Math.min(caret??value.length,value.length);
  useEffect(()=>{
    if(shown)ref.current?.scrollIntoView({block:'nearest'});
    else move(undefined);
  },[shown]);
  function press(key:string){
    if(!shown)return;
    if(key==='←'||key==='→'){
      move(Math.min(value.length,Math.max(0,cursor+(key==='←'?-1:1))));return;
    }
    if(key==='收起'){toggle();return;}
    const del=key==='退格';
    if(del?!cursor:!chars.includes(key)||value.length>=letterLimit)return;
    const next=value.slice(0,del?cursor-1:cursor)+(del?'':key)+value.slice(cursor);
    onChange(letterInk(cell,next));
    move(cursor+(del?-1:1));
  }
  return <div ref={ref} className="bk-letter-keys" data-open={shown||undefined} onKeyDown={e=>{
    if(!shown||e.ctrlKey||e.metaKey||e.altKey)return;
    const aliases:Record<string,string>={Backspace:'退格',ArrowLeft:'←',ArrowRight:'→',Escape:'收起','*':'×','/':'÷','-':'−','^':'²'};
    const key=aliases[e.key]??(chars.includes(e.key)?e.key:'');
    if(!key)return;
    e.preventDefault();e.stopPropagation();press(key);
  }}>
    <button type="button" data-paper-cell={id} aria-label={cell.label+'，'+(value||'写式子')} aria-expanded={shown}
      disabled={disabled} onClick={toggle}>
      {!value&&!shown?<span data-paper-nav>写式子</span>:<>{value.slice(0,cursor)}
        {shown&&<span className="bk-letter-caret" data-paper-nav/>}{value.slice(cursor)}</>}
    </button>
    {shown&&<div className="bk-letter-pad" data-paper-nav>
      {!!cell.letters&&<div>{[...cell.letters].map(k=><button type="button" key={k} disabled={value.length>=letterLimit}
        aria-label={'字母'+k} onClick={()=>press(k)}>{k}</button>)}</div>}
      {[...'123+−456×÷789()0.²=','退格','←','→','收起'].map(k=>
        <button type="button" key={k} aria-label={k==='²'?'平方':k==='←'?'光标向左':k==='→'?'光标向右':k}
          disabled={k==='退格'||k==='←'?!cursor:k==='→'?cursor===value.length:k!=='收起'&&value.length>=letterLimit}
          onClick={()=>press(k)}>{k}</button>)}
    </div>}
  </div>;
}
