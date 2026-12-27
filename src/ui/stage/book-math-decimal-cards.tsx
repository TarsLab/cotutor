/** 跟学固定点位、首位再交换。试摆只列出孩子亲手组成的数，相同数只保留一张，撤下后可重摆。 */
import { useState } from 'react';
import { canAppendCard,cardRows,type DecimalCards } from '../../schema/book-math-decimal-cards.ts';
import './book-math-decimal-cards.css';

const ink='#193f55',green='#0a6a5b',amber='#a34722';
export function DecimalCardsPicture({tool:t,step,fraction}:{tool:DecimalCards;step:number;fraction:number}){
  const rows=cardRows(t.digits),s=step+fraction;
  const smooth=(start:number)=>Math.max(0,Math.min(1,s-start));
  const shift=smooth(4),swap=smooth(2);
  const n=s<2?0:s<3?1:s<4?2:6;
  return <g textAnchor="middle">
    {[...t.digits,'.'].map((v,i)=>{
      const x=i===3?639:165+132*i,selected=i===3?s>=1:i===0?s>=2:s>=4;
      return <g key={v}>
        <rect x={x-43} y="13" width="86" height="80" rx="10" fill={selected?i===3?'#ffdfa8':'#beebe1':'#ebf4f7'} stroke={i===3?amber:green} strokeWidth="2"/>
        <text x={x} y="76" fontSize="68" fill={i===3?amber:ink}>{v}</text>
      </g>;
    })}
    {[...t.digits].map((v,i)=>{
      const y=137+(i===1?-1:1)*(i?Math.sin(swap*Math.PI)*23:0);
      const x=i===0?264:i===1?396+138*swap:534-138*swap;
      return <g key={i}>
        <rect x={x-47} y={y-30} width="94" height="60" rx="10" fill={s>=2?'#eff9f8':'#f3f5f6'} stroke="#71a0ac" strokeWidth="2"/>
        <text x={x} y={y+19} fill={green} fontSize="53">{s>=2?v:'？'}</text>
      </g>;
    })}
    {s>=1&&<circle cx={331+136*shift} cy="157" r="9" fill={amber}/>}
    {rows.map((row,i)=><g key={i} fill={i===0?green:ink} fontSize="35">
      {row.map((v,j)=>(i===0?j<n:s>=5)&&<text key={v} x={83+126*j} y={215+i*51}>{v}</text>)}
    </g>)}
    {s>=6&&<text x="400" y="320" fontSize="38" fill={amber}>{rows[0].length}＋{rows[1].length}＝{rows.flat().length}（个）</text>}
  </g>;
}
export function DecimalCardsLab({tool:t}:{tool:DecimalCards}){
  const [current,set]=useState(''),[saved,record]=useState<string[]>([]);
  const known=saved.includes(current);
  return <div className="bk-decimal-cards" data-paper-nav="">
    <div>四张都用到，点的两边都要有数字</div>
    <div role="group" aria-label="数字卡和小数点卡">
      {[...t.digits,'.'].map(v=><button type="button" key={v}
        aria-label={v==='.'?'小数点卡':v+'号卡'} disabled={!canAppendCard(t.digits,current,v)}
        onClick={()=>set(current+v)}>{v}</button>)}
    </div>
    <output aria-live="polite">{current.padEnd(4,'_')}</output>
    <div>
      <button type="button" disabled={!current} onClick={()=>set(current.slice(0,-1))}>退一张</button>
      <button type="button" disabled={!current} onClick={()=>set('')}>重新摆</button>
      <button type="button" disabled={current.length!==4||known} onClick={()=>{record([...saved,current]);set('')}}>{known?'已记下':'记下来'}</button>
    </div>
    {saved.length>0&&<>
      <div>已记 {saved.length} 个，点一个可以撤下</div>
      <div role="group" aria-label="我摆的小数">
        {saved.map(v=><button type="button" key={v} onClick={()=>record(saved.filter(n=>n!==v))}>{v}</button>)}
      </div>
    </>}
  </div>;
}
