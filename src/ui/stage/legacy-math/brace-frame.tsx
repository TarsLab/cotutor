/** 同时尝试拉两个框，不用形变动画代替刚性杆件。独立实验可以在正方形处拆装斜撑。 */
import {useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {along} from '../../../schema/legacy-math/straight.ts';
import {frameState,type BraceFrame} from '../../../schema/legacy-math/brace-frame.ts';
const blue='#204b6b',orange='#ac4c13',green='#017565';
function Frame({ps,brace,show=false}:{ps:Point[];brace:number;show?:boolean}){
  const [a,b,c,d]=ps;
  return <g strokeLinejoin="round" strokeLinecap="round">
    <path d={'M'+a+'H'+b[0]} stroke="#7f8889" strokeWidth="22"/>
    <polygon points={ps.join(' ')} fill={show?'#e0f4ea':'#fff5db'} stroke={blue} strokeWidth="11"/>
    {brace>0&&d&&<>
      <path d={'M'+a+'L'+along(a,c,brace)} stroke={green} strokeWidth="10"/>
      {show&&<path d={'M'+b+'L'+along(b,d,brace)} stroke={green} strokeWidth="10"/>}
    </>}
    {ps.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="9" fill="white" stroke={orange} strokeWidth={4}/>)}
  </g>;
}
function Frames({tool:t,pull,diagonal}:{tool:BraceFrame;pull:number;diagonal:number}){
  const fence=t.mode==='围栏';
  const {left,right}=frameState(t,pull,diagonal>0);
  return <g>
    <Frame ps={left} brace={0}/><Frame ps={right} brace={fence?1:diagonal} show={fence}/>
    {[195,580].map((x,i)=><g key={x}>
      <text x={x} y="314" fontSize="29" fill={blue} textAnchor="middle">{fence?(i?'右边':'左边'):i?(diagonal?'加上斜撑':'四根棒'):'三根棒'}</text>
      {pull!==0&&<g transform={'translate('+x+' 46) scale('+Math.sign(pull)+' 1)'} stroke={orange} strokeWidth="6" strokeLinecap="round">
        <path d={'M0 0H'+(Math.abs(pull)*92)+'l-14 -11m14 11l-14 11'} fill="none"/>
      </g>}
    </g>)}
  </g>;
}
export function BraceFramePicture({tool,step,fraction}:{tool:BraceFrame;step:number;fraction:number}){
  const f=step+fraction;
  return <Frames tool={tool} pull={f<1?0:f<2?f-1:f<3?3-f:f<4?0:Math.min(1,f-4)}
    diagonal={Math.max(0,Math.min(1,f-3))}/>;
}
export function BraceFrameLab({tool}: {tool:BraceFrame}){
  const [pull,set]=useState(0),[brace,fix]=useState(false);
  return <div className="bk-math-options" data-paper-nav style={{maxWidth:600,width:'100%'}}>
    <svg viewBox="0 0 800 340" style={{width:'100%'}} role="img" aria-label="底边固定的两个框架">
      <Frames tool={tool} pull={pull/100} diagonal={Number(brace)}/>
    </svg>
    <input type="range" min="-100" max="100" step="1" value={pull} aria-label="试着左右拉"
      style={{width:'96%',minHeight:44}} onChange={e=>set(Number(e.target.value))}/>
    <button type="button" onClick={()=>set(-100)}>向左拉</button>
    <button type="button" onClick={()=>set(0)}>回正</button>
    <button type="button" onClick={()=>set(100)}>向右拉</button>
    {tool.mode==='小棒'&&<button type="button" onClick={()=>{set(0);fix(!brace);}}>{brace?'卸下斜撑':'装上斜撑'}</button>}
  </div>;
}
