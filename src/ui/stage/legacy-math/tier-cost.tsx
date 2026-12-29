/** 分段色带。浅色斜线区标记实际量以外补足的计费部分，试拖只呈现分段，不代填价款。 */
import { useState } from 'react';
import { tierWork,type TierCost } from '../../../schema/legacy-math/tier-cost.ts';
const dark='#174960',accent='#066a5d',orange='#a3430e';
function TierLine({tool:t,amount,progress}:{tool:TierCost;amount:number;progress:number}){
  const {car,water,unit,free,first,limit,over,steps}=tierWork(t,amount);
  const n=water?24:10, x=(k:number)=>70+k*66/n;
  const split=progress>=2,extend=progress>=3&&!water&&!!(over%10), end=free+limit;
  const boundary=split?end:limit,actual=x(amount);
  return <g textAnchor="middle" fill={dark}>
    <text x="400" y="47" fontSize="35">{car?'消费'+t.spent+'元　停车':water?'用水':'乘车'}{amount/10}{unit}</text>
    <rect x="70" width="660" y="128" height="50" fill="#e8f0f1"/>
    {split?<g>
      <rect x="70" width={x(free)-70} y="128" height="50" fill="#b0bbc4"/>
      <rect x={x(free)} width={x(first)-70} y="128" height="50" fill="#8fcfef"/>
      <rect x={x(end)} width={x(over)-70} y="128" height="50" fill="#f7b682"/>
      {extend&&<rect x={actual} width={x(end+steps*10)-actual} y="128" height="50"
        fill="#ffedc8" stroke={orange} strokeWidth="3" strokeDasharray="5 5"/>}
    </g>:<rect x="70" width={Math.max(0,actual-70)} y="128" height="50" fill="#bde5de"/>}
    {car&&!split&&progress>=0&&free>0&&<rect x="70" y="128" width={x(free)-70} height="50" fill="#b0bbc4"/>}
    {Array.from({length:n+1},(_,i)=><g key={i}>
      <path d={'M'+x(i*10)+' 178v-19'} stroke={dark} strokeWidth="2"/>
      {(!water||i%3===0)&&<text x={x(i*10)} y="214" fontSize="27">{i}</text>}
    </g>)}
    {split&&<path d={'M'+x(boundary)+' 118V182'} stroke={dark} strokeWidth="3" strokeDasharray="4 4"/>}
    <path d={'M'+actual+' 105v77'} stroke={accent} strokeWidth="4"/>
    <text x={Math.min(717,Math.max(82,actual))} y="96" fontSize="29" fill={accent}>{amount/10}</text>
    <text x="400" y="269" fontSize="31" fill={dark}>{car?
      (progress>=0?'满200元可免1小时　首小时5元':'购物是否满200元？'):water?'前12吨每吨2.5元':'3千米以内共8元'}</text>
    <text x="400" y="317" fontSize="30" fill={orange}>{water?'超出部分每吨3.8元':extend?
      '虚线补到下个整'+unit:car?'每超出1小时加2.5元':'每超出1千米加1.5元'}</text>
  </g>;
}
export function TierCostPicture({tool,step,fraction}:{tool:TierCost;step:number;fraction:number}){
  const at=step+fraction-(tool.scene==='停车'?1:0);
  return <TierLine tool={tool} amount={tool.scene==='停车'?tool.amount:Math.round(tool.amount*Math.min(1,at))} progress={at}/>;
}
export function TierCostLab({tool:t}:{tool:TierCost}){
  const [a,set]=useState(t.amount);
  const water=t.scene==='用水', step=water?10:1;
  const max=water?240:100;
  return <div data-paper-nav style={{width:'100%',maxWidth:540,margin:'auto',textAlign:'center'}}>
    <svg viewBox="0 0 800 340" role="img" aria-label="用量和两段收费标准" style={{width:'100%',display:'block'}}>
      <TierLine tool={t} amount={a} progress={3}/>
    </svg>
    <input type="range" min={step} max={max} step={step} value={a} style={{width:'83%',minHeight:44,accentColor:accent}}
      aria-label="试改用量" aria-valuetext={a/10+tierWork(t).unit} onChange={e=>set(e.currentTarget.valueAsNumber)}/>
    <div className="bk-math-options">
      <button type="button" disabled={a<=step} onClick={()=>set(a-step)}>减{step/10}</button>
      <button type="button" disabled={a>=max} onClick={()=>set(a+step)}>加{step/10}</button>
      <button type="button" onClick={()=>set(t.amount)}>回到题目</button>
    </div>
  </div>;
}
