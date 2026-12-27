/** 把火车和洞口画在同一横轴上。跟学保持车长不变，作答时也能前后拉动车头看各个位置。 */
import type {BookInk} from '../../schema/index.ts';
import {entrance,exit,trainLength,trainMoments,trainPosition} from '../../schema/book-math-tunnel.ts';
import './book-math-tunnel.css';

function Passage({at,compact=false}:{at:number;compact?:boolean}){
  const {tail}=trainPosition(at),y=compact?64:54;
  return <g textAnchor="middle" fill="#173d50" fontSize={compact?46:31}>
    <path d="M182 196V112Q182 81 217 81H529Q564 81 564 112V196" fill="#e3edf0" stroke="#67888e" strokeWidth="5"/>
    <path d="M28 198H750" stroke="#547780" strokeWidth="6"/>
    <path d="M30 209H750" stroke="#90a4a9" strokeWidth="8" strokeDasharray="12 14"/>
    {([entrance,exit]).map((x,i)=><g key={x}>
      <text x={x} y={y}>{i?'出口':'入口'}</text>
      <path d={'M'+x+' 72V230'} stroke="#2e535b" strokeWidth="3" strokeDasharray="8 5"/>
    </g>)}
    <g transform={'translate('+tail+' 127)'}>
      <path d="M0 53V0H86Q112 0 126 35V53Z" fill="#027b75" stroke="#194754" strokeWidth="3"/>
      <path d="M81 10H92Q104 12 112 29H81Z" fill="#f6fafa"/>
      {[10,43].map(x=><rect key={x} x={x} y="10" width="23" height="19" rx="3" fill="#f6fafa"/>)}
      {[20,53,102].map(x=><circle key={x} cx={x} cy="60" r="9" fill="#284552"/>)}
      <path d="M1 41H125" stroke="#ffd88e" strokeWidth="6"/>
      <circle cy="32" r="8" fill="#21508e"/><circle cx={trainLength} cy="32" r="8" fill="#d54e16"/>
    </g>
    {!compact&&at>=4&&<g>
      <path d="M182 230v30m0 -15H564m0 -15v30" stroke="#0d7063" strokeWidth="5" fill="none"/>
      <text x="373" y="301" fill="#0d7063">隧道长</text>
      {at>=5&&<>
        <path d="M564 245H690m0 -15v30" stroke="#b24d14" strokeWidth="5" fill="none"/>
        <text x="627" y="301" fill="#b24d14">车长</text>
      </>}
    </g>}
    {!compact&&at<4&&<text x="400" y="295" fontSize="29">橙点是车头，蓝点是车尾（示意图）</text>}
  </g>;
}

export function TunnelPicture({step,fraction}:{tool:{kind:'tunnel'};step:number;fraction:number}){
  return <Passage at={Math.max(0,step-1+fraction)}/>;
}

type Ink=BookInk['ink'];
export function TunnelLab({disabled,ink,onChange}:{disabled:boolean;ink:Ink;onChange(ink:Ink):void}){
  const value=ink[0]?.[0]?.[0]??0;
  const s=Number.isInteger(value)&&value>=0&&value<=300?value:0;
  const move=(v:number)=>onChange(v?[[[v,1]]]:[]);
  return <div className="bk-tunnel" data-paper-nav>
    <small>橙点是车头，蓝点是车尾。示意图不按比例。</small>
    <svg viewBox="0 0 750 240" aria-label="车头和车尾的位置"><Passage at={s/100} compact/></svg>
    <div>
      <button type="button" disabled={disabled||!s} onClick={()=>move(Math.floor((s-1)/100)*100)}>后退</button>
      <input type="range" min={0} max={300} value={s} aria-label="移动车身" disabled={disabled} onChange={e=>move(+e.target.value)}/>
      <button type="button" disabled={disabled||s===300} onClick={()=>move(Math.ceil((s+1)/100)*100)}>前进</button>
    </div>
    <output>{trainMoments[s/100]??'观察两个圆点'}</output>
  </div>;
}
