/** 用时间条分清每秒路程和已经下落的总距离。试做只留位置，跟学按每一步逐段显示数值。 */
import {useState} from 'react';
import {fallData,type FallIntervals} from '../../../schema/legacy-math/fall-intervals.ts';
const colors=['#1668a0','#92501c','#057262','#63489b'];
function Flight({tool,t,teach}:{tool:FallIntervals;t:number;teach?:boolean}){
  const {meters,height,y}=fallData(tool),at=y(Math.min(tool.seconds,t));
  return <g textAnchor="middle" fontSize="28" fill="#124361">
    <path d="M80 309H253" stroke="#987b57" strokeWidth="5" strokeLinecap="round"/>
    <path d={'M164 32V'+y(tool.seconds)} stroke="#81a5b9" strokeWidth="3" strokeDasharray="6 6"/>
    {meters.map((value,i)=>{
      const start=y(i),end=y(i+1),show=teach&&t>=i+1;
      return <g key={i} fill={colors[i]}>
        <rect x="156" y={start} width="16" height={Math.max(0,Math.min(end,at)-start)}/>
        <path d={'M130 '+end+'H209'} stroke={colors[i]} strokeWidth="3"/>
        <text x="322" y={62+i*60}>第{i+1}秒</text>
        {t>=i+1&&<rect x="402" y={36+i*60} width={1.12*(end-start)} height="26" rx="6" fill={colors[i]} opacity=".18"/>}
        <text x="691" y={62+i*60}>{show||i===0?value+' 米':'？'}</text>
      </g>;
    })}
    <circle cx="164" cy={at} r="15" fill="#efa32f" stroke="#8a4e17" strokeWidth="3"/>
    <text x="504" y="308" fontWeight="bold">{teach&&t>tool.seconds?'共 '+height+' 米':'每秒比前一秒多 '+tool.deltaDM/10+' 米'}</text>
  </g>;
}
export function FallIntervalsPicture({tool,step,fraction}:{tool:FallIntervals;step:number;fraction:number}){
  return <Flight tool={tool} t={step+fraction} teach/>;
}
export function FallIntervalsLab({tool}:{tool:FallIntervals}){
  const [t,set]=useState(0);
  return <div className="bk-math-options" data-paper-nav style={{maxWidth:630,width:'100%'}}>
    <svg viewBox="30 0 770 340" style={{width:'100%'}} role="img" aria-label="每秒下落的距离">
      <Flight tool={tool} t={t}/>
    </svg>
    <label style={{width:'100%',textAlign:'center'}}>已经过 {t} 秒
      <input style={{width:'96%',minHeight:44}} type="range" min="0" max={tool.seconds} step=".05"
        value={t} aria-label="下落时间" onChange={e=>set(Number(e.target.value))}/>
    </label>
    <button type="button" onClick={()=>set(Math.max(0,Math.ceil(t)-1))} disabled={t===0}>上一秒</button>
    <button type="button" onClick={()=>set(Math.min(tool.seconds,Math.floor(t)+1))} disabled={t===tool.seconds}>下一秒</button>
    <button type="button" onClick={()=>set(0)}>回到起点</button>
  </div>;
}
