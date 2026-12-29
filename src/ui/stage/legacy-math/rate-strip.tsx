/** 拖动一条按十分之一分格的线段。独立尝试只改变线段长度，不提前给出积或比较符号。 */
import { useState } from 'react';
import { rateExtent, rateTicks, type RateStrip } from '../../../schema/legacy-math/rate-strip.ts';
const blue='#194c61',teal='#097664',gold='#a2470e';
function Strips({tool:t,n,mark,lab}:{tool:RateStrip;n:number;mark:boolean;lab?:boolean}) {
  const max=rateExtent(t),pitch=630/max;
  const ribbon=t.mode==='彩带', units=ribbon?'米':'份', suffix=t.mode==='产量'?'千克':ribbon?'元':'';
  const x=(index:number)=>85+index*pitch, y=lab?81:93;
  return <g textAnchor="middle" fill={blue}>
    <text fontSize="38" x="400" y={y-47}>1{units}　{t.base}{suffix}</text>
    {[10,n].map((size,k)=><g key={k}>
      <rect x="85" y={y-25+91*k} width="630" height="49" rx="6" fill="#eaf2f4"/>
      <rect x="85" y={y-25+91*k} width={size*pitch} height="49" rx="6" fill={k?'#96dcc8':'#a2d2ef'}/>
      {Array.from({length:max+1},(_,i)=>
        <path key={i} d={'M'+x(i)+' '+(y+24+91*k)+'v'+(i%10===0?-49:i%5===0?-27:-15)}
          stroke={i>size?'#8ba5ad':k?teal:blue} strokeWidth={i%10===0?3:1.75}/>)}
    </g>)}
    {mark&&<path d={'M'+x(10)+' '+(y-34)+'v166'} stroke={gold} strokeWidth="4" strokeDasharray="7 5"/>}
    <circle cx={x(n)} cy={y+91} r={lab?14:10} fill={teal} stroke="white" strokeWidth="3"/>
    <text x="400" y={y+165} fontSize={lab?48:37} fill={teal}>{(Math.round(n)/10)}{units}</text>
    {!lab&&<text x="400" y="319" fontSize="32">{ribbon?'每个小格是 0.1 米':'一份平均分成 10 小格'}</text>}
  </g>;
}
export function RateStripPicture({tool,step,fraction}:{tool:RateStrip;step:number;fraction:number}){
  const n=rateTicks(tool);
  return <Strips tool={tool} n={step===0?0:step===1?fraction*n:n} mark={step>=2}/>;
}
export function RateStripLab({tool}:{tool:RateStrip}){
  const [n,set]=useState(10),max=rateExtent(tool);
  const name=tool.mode==='彩带'?'调整彩带长度':'调整份数';
  return <div data-paper-nav style={{maxWidth:506,width:'100%',textAlign:'center',margin:'auto'}}>
    <svg viewBox="0 0 800 265" style={{width:'100%',display:'block'}} role="img" aria-label={name}>
      <Strips tool={tool} n={n} lab mark/>
    </svg>
    <input style={{width:'81%',minHeight:44,accentColor:teal}} aria-label={name} type="range" min="0" max={max} value={n}
      aria-valuetext={n/10+(tool.mode==='彩带'?'米':'份')} onChange={e=>set(e.currentTarget.valueAsNumber)}/>
    <div className="bk-math-options">
      <button type="button" disabled={!n} onClick={()=>set(n-1)}>少一格</button>
      <button type="button" disabled={n===max} onClick={()=>set(n+1)}>多一格</button>
      <button type="button" onClick={()=>set(10)}>还原</button>
    </div>
  </div>;
}
