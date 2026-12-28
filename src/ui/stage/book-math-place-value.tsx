/**
 * 以四位为一组排数。跟学和答卷共用同一套表头，手机上把低一级另起一行。
 * 拨珠只在孩子选择的位加减，读数键盘给出完整字盘，写数逐键回填，不暗示有几个零。
 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { pageMark, toggleChoice, type MathBlank } from '../../schema/book-math-options.ts';
import { Abacus, AbacusPicture } from './book-math-abacus.tsx';
import { countTo, digitAt, loadedRods, isHeader, leadingDifference, maxPlace, placeInk, placeLayout, placeEntry, putPlace, ranks,
  readKeys, units, type PlaceValue } from '../../schema/book-math-place-value.ts';
import './book-math-place-value.css';

const tones=['#176b89','#0e7663','#99451e'],fills=['#e0f2f8','#dbf3e9','#fce6ce'];
const shown=(n:number,p:number)=>String(n).at(-1-p)??'';

export const PlaceValuePicture = { AbacusPicture, placeLayout, loadedRods, digitAt, isHeader, countTo, leadingDifference, ranks, units };

type Props={tool:PlaceValue;blanks:MathBlank[];ids:string[];disabled:boolean;
  at(id:string):Point[][];change(id:string,ink:Point[][]):void};
// 一列一次只放一个名称，点已填的一列可以改。答卷从右起选，画面按书上的排列从左到右显示。
function Header({tool:t,blanks,ids,disabled,at,change}:Props){
  const [i,focus]=useState(0), current=blanks[i];
  if(current.kind!=='choice') return null;
  return <div className="bk-place-head">
    <div className="bk-place-rank">{ranks[Math.floor(t.place!/4)]} · {t.mode==='数位'?'数位':'计数单位'}</div>
    <div className="bk-place-header-cells">
      {ids.map((id,j)=>{
        const value=pageMark(blanks[j],at(id)),pos=t.place!+j+1;
        return <button type="button" data-paper-cell={id} key={id} aria-pressed={i===j} disabled={disabled} onClick={()=>focus(j)}>
          <small>第{pos}位</small><strong>{value||'□'}{'suffix' in blanks[j]?blanks[j].suffix:undefined}</strong>
        </button>;
      }).reverse()}
    </div>
    <div className="bk-math-options">
      {current.choices.map((word,j)=><button type="button" key={word} aria-pressed={pageMark(current,at(ids[i]))===word}
        disabled={disabled} onClick={()=>{
          const next=toggleChoice(current,at(ids[i]),j);
          change(ids[i],next);
          if(next.length && i<ids.length-1)focus(i+1);
        }}>{word}</button>)}
    </div>
  </div>;
}

export function PlaceValueLab(props:Props) {
  const {tool:t,blanks,ids,disabled,at,change}=props, b=blanks[0], id=ids[0];
  const [selected,choose]=useState<number>(t.mode==='数数'?t.place!:0);
  const [locate,position]=useState(false);
  if(isHeader(t)) return <Header {...props}/>;
  const current=b.kind==='placeKeys'?placeEntry(b,at(id))??'':'';
  const placing=t.mode==='拨数',counting=t.mode==='数数'||placing,reading=t.mode==='读数',writing=t.mode==='写数'||t.mode==='自选'||!!t.beads;
  const value=counting?Number(current||(placing?0:t.n)):t.n!;
  const {groups}=placeLayout(t);
  const width=writing?(t.listen??3):counting?Math.max(groups.length,Math.ceil(String(value).length/4)):groups.length;
  const gs=Array.from({length:width},(_,i)=>width-1-i);
  const put=(s:string)=>{ if(!disabled && b.kind==='placeKeys') change(id,placeInk(s,b.entry)); };
  const dial=(sign:number)=>value+sign*10**selected;
  const keys=reading?readKeys:'1234567890', max=reading?30:width*4;
  return <div className="bk-place" data-paper-cell={b.kind==='placeKeys'?id:undefined}>
    {t.beads&&<Abacus beads={t.beads} selected={selected} disabled={disabled}
      select={i=>{choose(i);position(true);}}/>}
    <div className="bk-place-groups">{gs.map(g=><div key={g} style={{color:tones[g],background:fills[g]}}>
      <div className="bk-place-rank">{ranks[g]}</div>
      <div className="bk-place-cols">
        {[3,2,1,0].map(j=>{
          const p=g*4+j, name=units[p]+'位', d=writing?current.at(-p-1):shown(value,p);
          return <button key={j} type="button" aria-pressed={p===selected && (!writing || locate)} disabled={disabled}
            onClick={()=>{choose(p);position(true);}} aria-label={name+'，'+(d||'空')}>
            {counting?<span className="bk-place-rod">{Array.from({length:Number(d??0)},(_,k)=><i key={k}/>)}</span>:
              <span className="bk-place-name">{name}</span>}
            <b>{d??''}</b>
            {counting && <span className="bk-place-name">{units[p]}</span>}
            {t.other!==undefined && <b>{shown(t.other,p)}</b>}
          </button>;
        })}
      </div>
    </div>)}</div>
    <div className="bk-place-selected">{writing&&!locate?'从左往右写，也可以先点数位':'选中'+units[selected]+'位 · 从右数第'+(selected+1)+'位'}</div>
    {counting && <div className="bk-math-options">
      <button type="button" disabled={disabled || dial(-1)<0} onClick={()=>put(String(dial(-1)))}>退一颗</button>
      <button type="button" disabled={disabled || dial(1)>maxPlace} onClick={()=>put(String(dial(1)))}>拨一颗</button>
      <button type="button" disabled={disabled || !current} onClick={()=>{put('');choose(t.place??0);}}>{placing?'清空计数器':'回到起数'}</button>
      {placing && <button type="button" disabled={disabled||!digitAt(value,selected)}
        onClick={()=>put(String(value-digitAt(value,selected)*10**selected))}>清这一档</button>}
    </div>}
    {(reading||writing) && <>
      <div className="bk-place-answer" aria-live="polite">{current||(reading?'照读的顺序摆字':'从最高位开始写')}</div>
      <div className="bk-math-options">
        {Array.from(keys,k=><button type="button" key={k} disabled={disabled || !(writing && locate) && current.length>=max}
          onClick={()=>{
            if(writing && locate) {
              put(putPlace(current,selected,k));
              if(selected) choose(selected-1); else position(false);
            } else put(current+k);
          }}>{k}</button>)}
        <button type="button" disabled={disabled||!current} onClick={()=>{
          if(writing && locate) put(putPlace(current,selected,'□'));
          else put(current.slice(0,-1));
        }}>{writing && locate?'清这一位':'退一格'}</button>
        {writing && locate && <button type="button" disabled={disabled} onClick={()=>position(false)}>接着末尾写</button>}
      </div>
    </>}
  </div>;
}
