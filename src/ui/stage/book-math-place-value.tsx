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

const tones=['#176b89','#0e7663','#99451e'],fills=['#e0f2f8','#dbf3e9','#fce6ce'],ink='#143c50';
const shown=(n:number,p:number)=>String(n).at(-1-p)??'';
const stack=(label:string,x:number,y:number,size:number,fill:string)=>
  Array.from(label,(ch,i)=><text key={i} x={x} y={y+(i-(label.length-1)/2)*size} fill={fill} fontSize={size}>{ch}</text>);
export function PlaceValuePicture({tool:t,step,fraction}:{tool:PlaceValue;step:number;fraction:number}) {
  if(t.beads) return <AbacusPicture tool={t} step={step} fraction={fraction}/>;
  const {n,x,groups,places,pitch}=placeLayout(t),p=t.place??0, time=step+fraction;
  const placing=t.mode==='拨数', rods=placing?loadedRods(n):[];
  const partial=(k:number)=>rods.slice(0,Math.max(0,k)).reduce((v,i)=>v+digitAt(n,i)*10**i,0);
  const k=Math.floor(time+.13),count=t.mode==='数数'||placing,head=isHeader(t);
  const rod=placing?rods[step-1]:p;
  const before=placing?partial(step-1):count?countTo(t,Math.min(t.count!,Math.max(0,step-1))):n;
  const after=placing?partial(step):count?countTo(t,Math.min(t.count!,Math.max(0,step))):n;
  const current=count && step>0 && fraction>.64 ? after:before;
  const compare=t.mode==='比较',diff=compare?leadingDifference(n,t.other!):-1;
  const rounding=!!t.round && step>groups.length;
  const trim=t.mode==='改写'||t.mode==='近似'||rounding;
  const at=rounding?t.round!:p;
  const trimStep=rounding?step-groups.length:step;
  const change=count?leadingDifference(before,after):-1;
  return <g textAnchor="middle" fill={ink} fontWeight="550">
    {groups.map(g=><g key={g}>
      <rect x={x(4*g+3)-pitch*.49} width={pitch*3.98} y="19" height="302" rx="12" stroke={tones[g]} fill={fills[g]}/>
      <text x={x(4*g+1.5)} y="58" fontSize="26" fill={tones[g]}>{ranks[g]}</text>
    </g>)}
    {places.map(i=>{
      const g=Math.floor(i/4),u=x(i),v=shown(current,i),other=compare?shown(t.other!,i):'';
      const inGroup=i>=p && i<p+t.count!;
      const bright=head?inGroup && i-p+1===Math.max(step,1):compare?step>0 && i===diff:
        count?i===rod || !placing && change>p && i<=change && i>p:trim?i===at || trimStep>=2 && i===at-1:
        t.mode==='位值'?i===p:step>0 && groups[step-1]===g;
      const label=units[i]+(count || t.mode==='单位'?'':'位');
      const textPosition=compare?195:234;
      const writing=t.mode==='写数'||t.mode==='自选';
      const upper=count ? 251:73;
      return <g key={i}>
        <rect x={u-pitch*.45} width={pitch*.9} y="74" height="236" rx="6" fill={bright?'#ffefb6':'white'}
          stroke={bright?'#b56519':'none'} strokeWidth="2"/>
        {!head && stack(label,u,upper+(count?36:48),count?17:20,tones[g])}
        {head? <>
          <text x={u} y="110" fontSize="19" fill={tones[g]}>第{i+1}</text>
          {inGroup && k<i-p+2?<text x={u} y="215" fontSize="32" fill="#708797">□</text>:stack(label,u,208,24,ink)}
        </>:count?<>
          <path d={'M'+u+' 87V235'} stroke={tones[g]} strokeWidth="4"/>
          {Array.from({length:digitAt(current,i)},(_,j)=><rect key={j} x={u-16} y={216-14*j} width="32" height="12" rx="6" fill={tones[g]}/>)}
          {step>0 && fraction<=.64 && i===rod && before!==after &&
            <rect x={u-16} y={81+(t.down?1-fraction/.64:fraction/.64)*(135-14*digitAt(t.down?after:before,i))} width="32" height="12" rx="6" fill="#c3611d"/>}
          <text x={u} y="248" fontSize="22">{v}</text>
        </>:<>
          {(!writing || k>groups.indexOf(g)+1) && <text x={u} y={textPosition}
            fill={trim && i<at && trimStep>0?i===at-1 && trimStep>1?'#a94718':'#7b969c':ink} fontSize="36">{v}</text>}
          {compare && <text x={u} y="262" fontSize="36">{other}</text>}
          {trim && i===at && trimStep>0 && <path d={'M'+(u+pitch/2)+' 166v113'} stroke="#c15d15" strokeWidth="3" strokeDasharray="7 5"/>}
          {bright && <path d={'M'+(u-14)+' 283h28'} stroke={tones[g]} strokeWidth="5" strokeLinecap="round"/>}
        </>}
      </g>;
    })}
  </g>;
}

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
