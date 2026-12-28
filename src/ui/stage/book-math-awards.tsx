/** 获奖名单按纸上序号分成两排。跟学分班、找同名，独立卷只抄原始资料，标记由孩子自己选。 */
import type { MathPanel } from './book-math-pen.ts';
import { useState } from 'react';
import { awardGroups,awardPoint,type Awards } from '../../schema/book-math-awards.ts';
import './book-math-awards.css';

const ink='#193e53',jade='#106d61',blue='#165faa',orange='#994112';
export function AwardsPicture({ pen, tool: t, step, fraction }: MathPanel<Awards>) {
  const s=step+fraction,common=t.room&&s>6.45?awardGroups(t,t.room).common:[];
  return <>{t.events.map(({event,names},row)=>{
    const moved=s-3*row,begin=28+161*row;
    return pen(0, {
      event, y: begin-21, active: moved>=0&&moved<1, y2: begin+9, ink, event2: event,
      content: t.room?' · 找三（'+t.room+'）班':' · 看姓名和班级',
      content2: names.map(({name,room},i)=>{
          const [x,y]=awardPoint(i,row),done=i<6*(moved-1);
          const match=common.includes(name),on=done&&(!t.room||t.room===room);
          const color=match?orange:on?(room===1?blue:jade):ink;
          return pen(1, {
            name, active: done&&!on, x, y, stroke: on?color:'#c5d7da', match,
            fill: match?'#ffe09b':on?(room===1?'#dcefff':'#d6f1e5'):'#fff', color, name2: name, room,
          });
        }),
    });
  })}
  {!t.room&&<>
    {pen(2, { ink })}
    {[1,2].map(room=>pen(3, { room, active: room===1, fill: room===1?blue:jade, room2: room }))}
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
