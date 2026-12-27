/**
 * 跟学按范围找原记录，比较时按同一栏从上向下读。自己做的分类草稿只记录孩子点过的编号，
 * 可以换组、撤回或清空，不判分、不自动填人数、不进入交卷图。
 */
import { useState } from 'react';
import { binCounts,binIndex,binNames,binX,combinedCounts,groupX,limitsOf,
  type Frequency,type Sample } from '../../schema/book-math-frequency.ts';
import './book-math-frequency.css';
const ink='#184557',green='#09705f';
const fills=['#fbe4b9','#cfecf8','#f2dcf7','#d4f3db'];
function Summary({tool:t,s}:{tool:Frequency;s:number}){
  const items=binNames(t),n=items.length,lookup=t.ask==='查等级',counts=combinedCounts(t);
  const top=lookup?46:52;
  return <g textAnchor="middle" fill={ink} fontSize="30">
    {items.map((name,i)=><text x={groupX(i,n)} y={top+9} key={i}>{name}</text>)}
    {t.groups.map((g,j)=>{
      const y=lookup?126+j*116:122+j*75,values=lookup?limitsOf(g):binCounts(t,g);
      return <g key={g.name}>
        <text x="110" y={y+(lookup?-7:9)} fontSize={g.name.length>5?25:30}>{g.name}</text>
        {lookup&&<text x="110" y={y+28} fill={green}>{g.data[0]}{t.unit}</text>}
        {values.map((v,i)=>{
          const x=groupX(i,n),focus=lookup?s>j&&i===binIndex(t,g,g.data[0]):s>=i&&s<i+1;
          return <g key={i}>
            <rect x={x-284/n} y={y-33} width={568/n} height="66" rx="8" fill={focus?fills[i]:'#eaf3f6'}/>
            <text x={x} y={y+10} fontSize={lookup&&String(v).length>5?26:32}>{v}</text>
          </g>;
        })}
      </g>;
    })}
    {!lookup&&t.ask!=='比较'&&<g fill={green}>
      <text x="110" y="292">合计</text>
      {counts.map((v,i)=><text key={i} x={groupX(i,n)} y="292">{s>=i+1?v:'＿'}</text>)}
    </g>}
  </g>;
}

export function FrequencyPicture({tool:t,step,fraction}:{tool:Frequency;step:number;fraction:number}){
  const s=step+fraction;
  if(t.ask!=='分组')return <Summary tool={t} s={s}/>;
  const g=t.groups[0],len=g.data.length,n=len>20?6:5,h=Math.min(72,222/Math.ceil(len/n)),w=740/n;
  const items=binNames(t),ranges=t.names?limitsOf(g):[];
  return <g fill={ink} textAnchor="middle">
    {g.data.map((v,i)=>{
      const group=binIndex(t,g,v),x=30+(i%n+.5)*w,y=10+(Math.floor(i/n)+.5)*h;
      const on=group<s,active=on&&s<=group+1;
      const long=String(v).length>=3&&typeof v==='string';
      return <g key={i}>
        <rect x={x-w/2+3} y={y-h/2+3} width={w-6} height={h-6} rx="8"
          fill={on?fills[group]:'#edf3f5'} stroke={active?green:'none'} strokeWidth="3"/>
        <text x={x-w/2+22} y={y+7} fill="#48677a" fontSize="21">{g.ids?.[i]??i+1}</text>
        <text x={x+17} y={y+10} fontSize={long?24:30}>{v}</text>
      </g>;
    })}
    {items.map((v,i)=>{
      const x=binX(i,items.length),width=724/items.length;
      return <g key={i}>
        <rect x={x-width/2} y="243" width={width} height="84" rx="12"
          fill={i<s?fills[i]:'#f2f7f8'} stroke={i===step?green:'#99b9c4'} strokeWidth={i===step?4:2}/>
        <text x={x} y={ranges.length?277:295} fontSize="31">{v}</text>
        {ranges[i]&&<text x={x} y="311" fontSize="26">{ranges[i]}</text>}
      </g>;
    })}
  </g>;
}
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
