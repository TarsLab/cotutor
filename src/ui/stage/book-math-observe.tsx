/**
 * 跟学把同一组物体逐渐转到目标视角，侧边保留路径和方位提示。
 * 独立作答可随时换位置查看实物模型，画面从斜视开始，不替孩子选视角。
 */
import { useState } from 'react';
import { looking, sight, type Observe, type Place } from '../../schema/book-math-observe.ts';
import type { View } from '../../schema/book-math-space.ts';
import { Solids } from './book-math-solids.tsx';

export const ObservePicture = { sight, Solids };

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
