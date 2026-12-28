/** 跟学沿折痕翻纸，自己做可以来回试折。按钮只改变纸片的位置，不替孩子勾选答案。 */
import type { MathPanel } from './book-math-pen.ts';
import { useState } from 'react';
import { foldPieces, spin, creaseName, type Mirror } from '../../schema/book-math-mirror.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import './book-math-mirror.css';

const path = (pts:Point[]) => 'M'+pts.map(p=>p.map(v=>v.toFixed(2)).join(' ')).join('L')+'Z';
interface Props { tool:Mirror; angle:number; t:number; line?:number }
function Paper({tool,angle,t,line=1}:Props) {
  const {fixed,lifted}=foldPieces(tool.outline,angle,t);
  const [x1,y1]=spin([0,-146],angle), [x2,y2]=spin([0,146],angle);
  const shade = Math.sin(Math.PI*t);
  return <g strokeWidth="2.8" strokeLinejoin="round">
    <path d={path(tool.outline)} fill="none" stroke="#aababf" strokeDasharray="5 6"/>
    <path d={path(fixed)} fill="#a8dfd7" stroke="#006f69" fillRule="evenodd"/>
    <path d={path(lifted)} fill={t>.5?'#fab852':'#96c5eb'} fillOpacity={.78-shade*.15}
      stroke={t>.5?'#a75513':'#236592'} fillRule="evenodd"/>
    <path d={'M'+x1+' '+y1+'L'+x2+' '+y2} stroke="#426070" strokeDasharray="5 7"/>
    {line>0 && <line x1={x1} y1={y1} x2={x1+line*(x2-x1)} y2={y1+line*(y2-y1)}
      stroke="#a73d23" strokeWidth="3.8" strokeDasharray="10 7"/>}
  </g>;
}

export function MirrorPicture({ pen, tool, step, fraction }: MathPanel<Mirror>) {
  const i=Math.min(Math.floor(step/2),tool.axes.length-1), angle=tool.axes[i];
  const done=step>=tool.axes.length*2, crease=!done && step%2===0, t=done?1:crease?0:fraction;
  const [x,y]=spin([72*Math.cos(Math.PI*t),0],angle);
  return <>
    {pen(0, {
      content: <Paper tool={tool} angle={angle} line={crease?fraction:1} t={t}/>,
      content2: !crease && !done && pen(1, { cx: -x, cy: -y }),
    })}
    {pen(2, {
      content: crease?'找一条折痕':'沿折痕翻过去', content2: creaseName(angle), content3: crease?'猜一猜，对折后会怎样？':'看看有没有露出的部分',
      d: 'M476 281h'+226*t, cx: 476+226*t,
    })}
  </>;
}

export function MirrorLab({tool}:{tool:Mirror}) {
  const [show,open]=useState(false), [angle,set]=useState(tool.axes[0]), [t,fold]=useState(0);
  return <div className="bk-mirror" data-paper-nav>
    <button type="button" onClick={()=>open(!show)} aria-expanded={show} data-paper-nav>{show?'收起纸片':'试着折一折'}</button>
    {show && <>
      <svg viewBox="-154 -154 308 308" role="img" aria-label={'沿'+creaseName(angle)+'方向试折'}>
        <Paper tool={tool} angle={angle} t={t/100}/>
      </svg>
      <div data-paper-nav>
        {tool.axes.length>1 && <div>{tool.axes.map(a=><button key={a} type="button" aria-pressed={angle===a}
          onClick={()=>{ set(a); fold(0); }}>{creaseName(a)}</button>)}</div>}
        <div>
          <button type="button" onClick={()=>fold(0)}>打开</button>
          <input type="range" min="0" max="100" value={t} onChange={e=>fold(Number(e.currentTarget.value))}
            aria-label="调节对折角度" aria-valuetext={Math.round(t*1.8)+'度'}/>
          <button type="button" onClick={()=>fold(100)}>对折</button>
        </div>
      </div>
    </>}
  </div>;
}
