/**
 * 跟学把同一组物体逐渐转到目标视角，侧边保留路径和方位提示。
 * 独立作答可随时换位置查看实物模型，画面从斜视开始，不替孩子选视角。
 */
import { useState } from 'react';
import { looking, sight, type Observe, type Place } from '../../schema/book-math-observe.ts';
import type { View } from '../../schema/book-math-space.ts';
import { Solids } from './book-math-solids.tsx';

const green='#08766b', ink='#204656';
export function ObservePicture({tool,step,fraction}:{tool:Observe; step:number; fraction:number}) {
  const progress=step>1 ? 1 : step===1 ? fraction : 0;
  const view=sight(tool,progress), at=tool.view;
  const top=at==='上'||at==='下', rotate=!!tool.turn;
  const heading=!step ? '看清原来的摆法' : rotate ? '整件一起转' : '从'+at+'面看';
  const second=rotate ? '不拆开，也不翻面' : top ? (at==='上'?'从正上方向下看':'从正下方向上看') :
    '眼睛与物体齐平';
  return <>
    <Solids objects={tool.objects} view={view}/>
    <g textAnchor="middle" fill={ink}>
      <text x="634" y="54" fill={green} fontSize="32">{heading}</text>
      {rotate ? <g stroke={green} strokeWidth="5" fill="none">
        <path d="M605 154a38 38 0 1 1 38 28"/>
        <path d="M654 167L638 182L658 191"/>
      </g> : <g transform="translate(634 133)">
        <rect x="-49" y="-32" width="98" height="64" fill="#dcf1e9" stroke={green} strokeWidth="2" rx="9"/>
        <text y="9" fontSize="24">{top?'物体':'桌面'}</text>
        {step>0 && <g transform={'rotate('+(top?(at==='上'?180:0):({前:0,右:-90,后:180,左:90})[at])+')'}>
          <path d="M0 66V44m-10 12L0 43L10 56" fill="none" stroke="#be5f17" strokeWidth="5" strokeLinecap="round"/>
        </g>}
      </g>}
      {step>0 && <text x="634" y="230" fontSize="24">{second}</text>}
      <path d="M526 262H746" fill="none" stroke="#bddbd7" strokeWidth="10" strokeLinecap="round"/>
      <path d={'M526 262h'+220*progress} fill="none" stroke={green} strokeWidth="10" strokeLinecap="round"/>
      <circle cx={526+220*progress} cy="262" r="14" fill="#efae4b" stroke="#85491d" strokeWidth="2"/>
      <text x="634" y="315" fontSize="25">{progress===1 ? '和书里的图比一比' : rotate ? '转一转' : '换个位置'}</text>
    </g>
  </>;
}

const places:Place[]=['前','左','右','后','上','下'];
export function ObserveLab({tool}:{tool:Observe}) {
  const [show,open]=useState(false);
  const [turn,spin]=useState(0);
  const [view,set]=useState<View>();
  const [place,choose]=useState<Place>();
  const update=(v?:View,where?:Place)=>{set(v);choose(where);};
  const start=sight(tool,0);
  const camera=tool.turn ? {...start,roll:turn*Math.PI/180} : view??start;
  return <div className="bk-observe-lab bk-fold-try" data-paper-nav>
    <button type="button" aria-expanded={show} onClick={()=>open(!show)}>{show?'收起模型':tool.turn?'转一转':'换个位置看'}</button>
    {show && <>
      <svg role="img" aria-label="可转动的模型" viewBox="0 0 800 340">
        <Solids objects={tool.objects} view={camera} wide/>
      </svg>
      {tool.turn ? <label>转一转<input aria-label="整体转动" type="range" min={-180} max={180} value={turn}
        onChange={e=>spin(+e.currentTarget.value)}/><button type="button" onClick={()=>spin(0)}>摆回去</button></label> : <>
        <div className="bk-math-options">
          {places.map(name=><button type="button" key={name} aria-pressed={place===name}
            onClick={()=>update(looking(name,tool.from),name)}>{name}面</button>)}
          <button type="button" onClick={()=>update()}>斜看</button>
        </div>
        <label>绕一圈<input aria-label="改变观察方向" type="range" min={-180} max={180} value={Math.round(camera.yaw*180/Math.PI)}
          onChange={e=>update({...camera,yaw:+e.currentTarget.value*Math.PI/180})}/></label>
        <label>高低<input aria-label="改变观察高度" type="range" min={-90} max={90} value={Math.round(camera.elevation*180/Math.PI)}
          onChange={e=>update({...camera,elevation:+e.currentTarget.value*Math.PI/180})}/></label>
      </>}
    </>}
  </div>;
}
