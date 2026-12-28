/**
 * 跟学按范围找原记录，比较时按同一栏从上向下读。自己做的分类草稿只记录孩子点过的编号，
 * 可以换组、撤回或清空，不判分、不自动填人数、不进入交卷图。
 */
import { useState } from 'react';
import { binCounts,binIndex,binNames,binX,combinedCounts,groupX,limitsOf,
  type Frequency,type Sample } from '../../schema/book-math-frequency.ts';
import './book-math-frequency.css';

const fills=['#fbe4b9','#cfecf8','#f2dcf7','#d4f3db'];

export const FrequencyPicture = { binNames, combinedCounts, groupX, limitsOf, binCounts, binIndex, binX };
function Scratch({tool:t,group:g}:{tool:Frequency;group:Sample}){
  const names=binNames(t),ranges=t.names?limitsOf(g):[];
  const [active,choose]=useState(0),[marked,mark]=useState<number[]>([]);
  const seen=marked.some(n=>n>=0);
  return <div className="bk-frequency">
    <div>{g.name}{t.unit?'（'+t.unit+'）':''} · 先选一栏，再点记录</div>
    <div role="group" aria-label="选择要标的一栏">
      {names.map((name,i)=><button key={i} type="button" aria-pressed={active===i}
        style={{background:fills[i]}} onClick={()=>choose(i)}>{name}{ranges[i]&&<small>{ranges[i]}</small>}</button>)}
    </div>
    <div className="bk-frequency-data" role="group" aria-label={g.name+'的记录'}>
      {g.data.map((v,i)=>{
        const k=marked[i]??-1;
        return <button key={i} type="button" aria-pressed={k>=0} style={{background:k>=0?fills[k]:undefined}}
          onClick={()=>mark(old=>{const copy=old.slice();copy[i]=copy[i]===active?-1:active;return copy;})}>
          <small>{g.ids?.[i]??i+1}号</small> {v}
          {k>=0&&<small>{names[k]}</small>}
        </button>;
      })}
    </div>
    <div>再点一次取消，换栏再点可改分组<button type="button" disabled={!seen} onClick={()=>mark([])}>清除标记</button></div>
  </div>;
}
export function FrequencyLab({tool:t}:{tool:Frequency}){
  if(t.ask==='查等级')return <div data-paper-nav="" className="bk-frequency">
    {t.groups.map(g=><div key={g.name}><b>{g.name}</b>
      {limitsOf(g).map((v,i)=><span key={i}>{binNames(t)[i]} {v}</span>)}
    </div>)}
  </div>;
  return <div data-paper-nav="">
    {t.groups.map(g=>t.groups.length===1?<Scratch key={g.name} tool={t} group={g}/>:
      <details key={g.name} className="bk-frequency-more">
        <summary>再看{g.name}的记录</summary><Scratch tool={t} group={g}/>
      </details>)}
  </div>;
}
