/** 同一堆的端面只出现一次。用另一种颜色放入倒序副本，每行高亮可单独选择。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import {stackDots,stackCounts,type StackRows} from '../../schema/book-math-stack-rows.ts';
const ink='#633619',teal='#006d62';
function Logs({t,stage,selected=-1}:{t:StackRows;stage:number;selected?:number}){
  const {groups,scale}=stackDots(t,Math.min(1,Math.max(0,stage-1)));
  const shift=(t.top+(t.layers-1)/2+2)*scale/2;
  return <g>
    {groups.map((pair,i)=><g key={i} opacity={selected<0||selected===i?1:.28}>
      {pair.map((set,j)=><g key={j} opacity={j?Math.min(stage,1):1}
        transform={'translate('+(j?0:Math.max(0,1-stage)*shift)+' 0)'}>
        {set.map(([x,y],k)=><g key={k} fill={j?'#9ee2ce':'#ffce86'} stroke={j?teal:ink}>
          <circle cx={x} cy={y} r={scale*.478} strokeWidth="2.3"/>
          <circle cx={x} cy={y} r={scale*.29} strokeWidth="1.7"/>
          <circle cx={x} cy={y} r={scale*.085} fill={j?teal:ink}/>
        </g>)}
      </g>)}
    </g>)}
  </g>;
}
export function StackRowsPicture({ pen, tool: t, step, fraction }: MathPanel<StackRows>) {
  const p=step+fraction,a=stackCounts(t);
  return pen(0, {
    content: <Logs t={t} stage={Math.min(2,Math.max(0,p-1))} selected={p>=3&&p<4?Math.min(t.layers-1,Math.floor((p-3)*t.layers)):-1}/>,
    teal,
    content2: p>=4?a.demo[1]:p>=3?a.demo[0]:
        p>=2?'把对应的层靠在一起':p>=1?'再取同样多的一堆，倒着放':'每下一层多一根',
  });
}
export function StackRowsLab({tool:t}:{tool:StackRows}){
  const [stage,set]=useState(0),[selected,select]=useState(-1);
  const s=stackDots(t,stage).scale;
  const w=(stage?2*t.top+1.5*(t.layers-1)+2:t.top+t.layers-1)*s+21;
  return <div data-paper-nav style={{width:'100%',maxWidth:640,textAlign:'center',color:teal}}>
    <svg role="img" aria-label="逐层增加的圆木端面" style={{maxHeight:238,width:'100%'}}
      viewBox={[400-w/2,0,w,281].join(' ')}><Logs t={t} stage={stage} selected={selected}/></svg>
    <div className="bk-math-options">
      {['只看一堆','再放一堆','拼在一起'].map((name,i)=><button type="button" key={name} aria-pressed={stage===i} onClick={()=>set(i)}>{name}</button>)}
    </div>
    <div className="bk-math-options" style={{marginTop:6}}>
      <button type="button" onClick={()=>select((selected+1)%t.layers)}>逐层看</button>
      <button type="button" onClick={()=>select(-1)}>看全部</button>
    </div>
  </div>;
}
