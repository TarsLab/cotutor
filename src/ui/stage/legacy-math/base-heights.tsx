/** 在同一个图上依次突出每条底和直角，按需画出底边的延长线。示意图按比例缩放，标数是题设。 */
import {useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {basePlan,baseWork,type BaseHeights} from '../../../schema/legacy-math/base-heights.ts';
const gold='#b3500a',teal='#086e65',ink='#113f61';
function Heights({t,chosen,done=false,paper=false}:{t:BaseHeights;chosen:number;done?:boolean;paper?:boolean}){
  const {ps,heights}=basePlan(t),all=[...ps,...heights.map(h=>h.foot)];
  const x=all.map(p=>p[0]),y=all.map(p=>p[1]);
  const l=Math.min(...x),r=Math.max(...x),h=Math.max(...y),b=Math.min(...y);
  const scale=Math.min(535/(r-l),192/(h-b));
  const project=([x,y]:Point):Point=>[400+scale*(x-(l+r)/2),136-scale*(y-(h+b)/2)];
  const path=ps.map(project),para=path.length===4;
  const pair=heights[Math.max(chosen,0)],{i,j,k,ratio}=pair;
  const foot=project(pair.foot),a=path[i],e=path[j],top=path[k];
  function towards(p:Point):Point{
    const d=Math.hypot(p[0]-foot[0],p[1]-foot[1]);
    return [(p[0]-foot[0])*16/d,(p[1]-foot[1])*16/d];
  }
  const u=towards(ratio<.5?e:a),v=towards(top);
  const demo=done?baseWork(t)!.demo:undefined;
  return <g fontSize={paper?36:29} fill={ink} textAnchor="middle" strokeLinejoin="round">
    <polygon points={path.join(' ')} fill="#daeff8" stroke={ink} strokeWidth="4"/>
    {para&&<path d={'M'+path[0]+'L'+path[2]+'L'+path[3]+'Z'} fill="#fce6bd" stroke={ink} strokeWidth="3"/>}
    {chosen>=0&&<>
      <path d={'M'+a+'L'+e} stroke={gold} strokeWidth="7"/>
      {(ratio<0||ratio>1)&&<path d={'M'+(ratio<0?a:e)+'L'+foot} stroke={gold} strokeWidth="4" strokeDasharray="7 6"/>}
      <path d={'M'+top+'L'+foot} stroke={teal} strokeWidth="5" strokeDasharray="8 5"/>
      <path d={'M'+foot+'m'+u+'l'+v+'l'+[-u[0],-u[1]]} fill="none" stroke={teal} strokeWidth="4"/>
      {para&&<text x={(top[0]+foot[0])/2+(chosen?-29:paper?55:47)} y={(top[1]+foot[1])/2+(chosen?-29:9)} fill={teal}
        paintOrder="stroke" stroke="white" strokeWidth="5">{chosen?t.other:t.high}米</text>}
    </>}
    {path.map(([x,y],n)=><text x={x+(x<400?-22:22)} y={y+(y<136?-8:25)} key={n} paintOrder="stroke" stroke="white" strokeWidth="4">{'ABCD'[n]}</text>)}
    {!paper&&<text x="400" y="306" fill={teal} fontSize="26">{demo?.at(-1)??(chosen<0?t.name:'以 '+pair.label+' 为底，从 '+'ABCD'[k]+' 作高')}</text>}
  </g>;
}
export function BaseHeightsPicture({tool,step,fraction}:{tool:BaseHeights;step:number;fraction:number}){
  const p=step+fraction;
  return <Heights t={tool} chosen={Math.min(Math.floor(p)-1,tool.high?1:2)} done={p>=4}/>;
}
export function BaseHeightsLab({tool}:{tool:BaseHeights}){
  const [n,set]=useState(-1);
  const [shape,select]=useState(tool.name);
  const t={...tool,name:shape};
  return <div data-paper-nav style={{width:'100%',maxWidth:640,color:ink}}>
    {!tool.high&&<div className="bk-math-options">
      {(['锐角三角形','直角三角形','钝角三角形'] as const).map(s=>
        <button key={s} type="button" aria-pressed={s===shape} onClick={()=>select(s)}>{s.slice(0,2)}</button>)}
    </div>}
    <svg role="img" aria-label={shape+'的底与对应的高'} viewBox="70 -6 660 282"><Heights paper t={t} chosen={n}/></svg>
    <div className="bk-math-options">
      {basePlan(t).heights.map(({label},i)=><button key={label} type="button" aria-pressed={n===i}
        onClick={()=>set(i===n?-1:i)}>{label}作底</button>)}
    </div>
  </div>;
}
