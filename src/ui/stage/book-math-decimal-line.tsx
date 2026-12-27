/** 从整米或上一项移到箭头，保留数过的各格。独立作答只给空尺、原有数和可以往返移动的指针。 */
import { useState } from 'react';
import { lineJump,tickNumber,tickX,type DecimalLine } from '../../schema/book-math-decimal-line.ts';
import './book-math-paper-cut.css';
const ink='#163f58',green='#086957',amber='#a24720',blue='#205d90';

function Scale({t,step=0,fraction=0,cursor}:{t:DecimalLine;step?:number;fraction?:number;cursor?:number}){
  const trial=cursor!==undefined;
  const x=(n:number)=>tickX(t,n);
  const index=Math.max(0,Math.min(t.ticks.length-1,step-1));
  const {from,to,size}=lineJump(t,index);
  const known=t.known??[];
  const head=trial?cursor:step===0?(known[0]??t.start*10):step>t.ticks.length?to:from+Math.round(fraction*size);
  const base=trial?Math.floor(head/10)*10:step===0?head:from;
  const first=step===0&&!trial;
  return <g textAnchor="middle">
    <rect x="35" y="159" width="730" height="62" rx="8" fill="#e3f2f5" stroke="#79a3b7"/>
    <rect x={x(base)} y="161" width={x(head)-x(base)} height="58" fill="#88d7bf"/>
    {Array.from({length:10*t.units+1},(_,k)=>{
      const n=t.start*10+k,whole=n%10===0;
      return <g key={n}>
        <path d={'M'+x(n)+' 159v'+(whole?60:k%5===0?42:27)} stroke={ink} strokeWidth={whole?3:2}/>
        {whole&&<text x={x(n)} y="257" fill={ink} fontSize="34">{n/10}{t.unit}</text>}
      </g>;
    })}
    {[...known,...(trial&&t.known?[]:t.ticks)].map((n,j)=>{
      const i=j-known.length,available=i<0||!trial&&step>=i+2;
      const color=i<0?blue:available?green:amber;
      return <g key={n} fill={color}>
        <path d={'M'+x(n)+' 97v47'} stroke={color} strokeWidth="4"/>
        <path d={'M'+x(n)+' 155l-10 -18h20Z'}/>
        <text x={x(n)} y="85" fontSize="36">{available?tickNumber(n):'？'}</text>
      </g>;
    })}
    {!first&&<path d={'M'+x(head)+' 144v87'} stroke={amber} strokeWidth="6" strokeLinecap="round"/>}
    <text x="400" y="317" fontSize="35" fill={green}>
      {trial?'从 '+base/10+' 向右 '+(head-base)+' 小格':first?t.known?'每次向右走几小格？':'每个大格分成几小格？':
        '从 '+(t.known?tickNumber(from):from/10)+' 向右 '+(head-base)+' 小格'}
    </text>
  </g>;
}
export function DecimalLinePicture({tool,step,fraction}:{tool:DecimalLine;step:number;fraction:number}){
  return <Scale t={tool} step={step} fraction={fraction}/>;
}
export function DecimalLineLab({tool:t}:{tool:DecimalLine}){
  const first=t.start*10,last=first+t.units*10;
  const [n,set]=useState(first);
  return <div className="bk-cutout bk-line-lab" data-paper-nav="">
    <svg viewBox="0 0 800 340" role="img" aria-label="一大格分成十小格的数尺"><Scale t={t} cursor={n}/></svg>
    <div>
      <button type="button" disabled={n===first} onClick={()=>set(n-1)}>退一格</button>
      <input type="range" min={first} max={last} value={n} aria-label="移动指针" aria-valuetext={'走过'+(n-first)+'小格'} onChange={e=>set(+e.currentTarget.value)}/>
      <button type="button" disabled={n===last} onClick={()=>set(n+1)}>进一格</button>
    </div>
  </div>;
}
