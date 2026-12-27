/** 获奖名单按纸上序号分成两排。跟学分班、找同名，独立卷只抄原始资料，标记由孩子自己选。 */
import { useState } from 'react';
import { awardGroups,awardPoint,type Awards } from '../../schema/book-math-awards.ts';
import './book-math-awards.css';

const ink='#193e53',jade='#106d61',blue='#165faa',orange='#994112';
export function AwardsPicture({tool:t,step,fraction}:{tool:Awards;step:number;fraction:number}){
  const s=step+fraction,common=t.room&&s>6.45?awardGroups(t,t.room).common:[];
  return <>{t.events.map(({event,names},row)=>{
    const moved=s-3*row,begin=28+161*row;
    return <g key={event}>
      <rect x="28" y={begin-21} width="744" height="42" rx="11" fill={moved>=0&&moved<1?'#ffedbb':'#e8f3f1'}/>
      <text x="400" y={begin+9} textAnchor="middle" fill={ink} fontSize="26">
        {event}比赛{t.room?' · 找三（'+t.room+'）班':' · 看姓名和班级'}
      </text>
      {names.map(({name,room},i)=>{
        const [x,y]=awardPoint(i,row),done=i<6*(moved-1);
        const match=common.includes(name),on=done&&(!t.room||t.room===room);
        const color=match?orange:on?(room===1?blue:jade):ink;
        return <g key={name} opacity={done&&!on?.48:1}>
          <rect x={x-59} y={y-22} width="118" height="44" rx="7" stroke={on?color:'#c5d7da'}
            strokeWidth={match?4:1.6} fill={match?'#ffe09b':on?(room===1?'#dcefff':'#d6f1e5'):'#fff'}/>
          <text x={x-12} y={y+8} fontSize="23" textAnchor="middle" fill={color}>{name}</text>
          <text x={x+39} y={y+7} fontSize="18" textAnchor="middle" fill={color}>{room}班</text>
        </g>;
      })}
    </g>;
  })}
  {!t.room&&<>
    <text x="400" y="224" textAnchor="middle" fill={ink} fontSize="25">先读左半张，再读右半张</text>
    {[1,2].map(room=><g key={room}>
      <rect x={room===1?155:427} y="250" width="218" height="55" rx="9" fill={room===1?'#dcefff':'#d6f1e5'}/>
      <text x={room===1?264:536} y="286" textAnchor="middle" fill={room===1?blue:jade} fontSize="25">三（{room}）班</text>
    </g>)}
  </>}
  </>;
}
export function AwardsLab({tool:t}:{tool:Awards}){
  const [marked,set]=useState<number[]>([]);
  return <div className="bk-awards" data-paper-nav="">
    <p>按原表序号排列。点姓名做记号，再点取消。</p>
    {t.events.map(({event,names},row)=><div key={event} role="group" aria-label={event}>
      <strong>{event}比赛</strong>
      {names.map(({name,room},j)=>{
        const k=12*row+j,pressed=marked.includes(k);
        return <button type="button" key={name} aria-pressed={pressed}
          onClick={()=>set(pressed?marked.filter(n=>n!==k):[...marked,k])}>
          {name}<span>三（{room}）班</span>
        </button>;
      })}
    </div>)}
    <button type="button" onClick={()=>set([])} disabled={!marked.length}>清除记号</button>
  </div>;
}
