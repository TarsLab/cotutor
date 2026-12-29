/** 允许先在一盘尝试，再动另一盘。盘面显示实际操作，两边相等不代表已经求出未知数。 */
import {useState} from 'react';
import {panState,equalPanWork,panActions,type EqualPan} from '../../../schema/legacy-math/equal-pan.ts';
const ink='#173f62',jade='#087265',gold='#cb7a22';
type Op=typeof panActions[number];
function Scale({tool:t,left,right,done=false}:{tool:EqualPan;left?:Op;right?:Op;done?:boolean}){
  const {left:a,right:b,tilt}=panState(t,left,right);
  const {demo}=equalPanWork(t);
  const angle=tilt*Math.PI/180;
  return <g strokeLinejoin="round" strokeLinecap="round">
    <path d="M400 188L435 298H365Z" fill="#8eadbc" stroke={ink} strokeWidth="4"/>
    <path d="M325 298H475" stroke={ink} strokeWidth="10"/>
    <path d="M210 190H590" stroke={ink} strokeWidth="12" transform={'rotate('+tilt+' 400 190)'}/>
    <circle cx="400" cy="190" r="13" fill={gold} stroke={ink} strokeWidth="4"/>
    {[a,b].map((label,i)=>{
      const d=i?190:-190,op=i?right:left;
      const x=400+d*Math.cos(angle),y=190+d*Math.sin(angle);
      return <g key={i} transform={'translate('+[x,y]+')'} textAnchor="middle">
        <path d="M0 0V-25M-143 -25H143" stroke={i?jade:ink} fill="none" strokeWidth="9"/>
        <rect x="-133" y="-95" width="266" height="62" rx="9" fill={i?'#c9efe3':'#d8eaf5'}/>
        <text x="0" y="-52" fontSize={Math.min(35,375/label.length)} fill={ink}>{label}</text>
        {op&&<text x="0" y="-111" fontSize="30" fill="#a7420c">{op}{t.n}</text>}
      </g>;
    })}
    <text x="400" y="92" fontSize="42" textAnchor="middle" fill={ink}>{tilt>0?'＜':tilt<0?'＞':'＝'}</text>
    {done&&<text x="400" y="42" fontSize="34" textAnchor="middle" fill={jade}>{demo[2]}</text>}
  </g>;
}
export function EqualPanPicture({tool,step,fraction}:{tool:EqualPan;step:number;fraction:number}){
  const {inverse}=equalPanWork(tool),p=step+fraction;
  return <Scale tool={tool} left={p>=2?inverse:undefined} right={p>=3?inverse:undefined} done={p>=4}/>;
}
export function EqualPanLab({tool}:{tool:EqualPan}){
  const [ops,set]=useState<(Op|undefined)[]>([]);
  return <div data-paper-nav style={{width:'100%',maxWidth:620}}>
    <svg viewBox="43 0 714 324" role="img" aria-label="比较天平两边的变化"><Scale tool={tool} left={ops[0]} right={ops[1]}/></svg>
    {['左边','右边'].map((where,i)=><div className="bk-math-options" key={i} style={{alignItems:'center',margin:'4px auto'}}>
      {where}{panActions.map(op=><button key={op} type="button" aria-pressed={ops[i]===op} aria-label={where+op+tool.n}
        disabled={op==='−'&&+tool.total<+tool.n}
        onClick={()=>{const row=ops.slice();row[i]=ops[i]===op?undefined:op;set(row);}}>{op}{tool.n}</button>)}
    </div>)}
    <div className="bk-math-options"><button type="button" onClick={()=>set([])}>回到原式</button></div>
  </div>;
}
