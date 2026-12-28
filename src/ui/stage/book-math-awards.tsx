/** 获奖名单按纸上序号分成两排。跟学分班、找同名，独立卷只抄原始资料，标记由孩子自己选。 */
import { useState } from 'react';
import { awardGroups,awardPoint,type Awards } from '../../schema/book-math-awards.ts';
import './book-math-awards.css';

export const AwardsPicture = { awardGroups, awardPoint };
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
