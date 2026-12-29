/** 逐排加点、接桌、叠块与旋转棋阵。换序号就重画实物，孩子自己数和归纳。 */
import {useState} from 'react';
import {rowScene,growthAnswers,type GrowthRows} from '../../../schema/legacy-math/growth-rows.ts';
const ink='#193d5d',deep='#0a766b',blue='#aedaf4',amber='#f6b34e';
const many=(n:number)=>Array.from({length:n},(_,i)=>i);
type Scene={t:GrowthRows['task'];n:number;mark:boolean};
function Join({t,n,mark}:Scene){
  const {chairs:k}=rowScene(t),w=Math.min(116*k,605/n),r=Math.min(w/(k*2.9),24);
  return <g transform={'translate('+(400-n*w/2)+' 162)'} stroke={ink} strokeWidth="2.8">
    {many(n).map(i=><g key={i} transform={'translate('+i*w+' 0)'}>
      <rect y={-r*1.95} width={w} height={r*3.9} fill={i===n-1&&mark?'#ffedc6':'#f5e3cb'} rx="3"/>
      {many(k*2).map(j=><circle key={j} cx={(j%k+.5)*w/k} cy={(j<k?-3.25:3.25)*r} r={r}
        fill={i===n-1&&mark?amber:blue}/>)}
    </g>)}
    <circle cx={-r*1.36} r={r} fill={deep}/><circle cx={w*n+1.36*r} r={r} fill={deep}/>
  </g>;
}
function Pieces({t,n,mark}:Scene){
  const {stones}=rowScene(t);
  const rows=stones?n+1:t==='方阵'||t==='摆圆片'?n:t==='顺数'?1:2;
  const cols=stones?n+2:t==='摆圆片'?2*n:n;
  const gap=Math.min(217/rows,705/cols,61);
  return <g transform={'translate('+[400,160]+')'}>
    {many(rows).map(j=>{
      const count=t==='摆圆片'?2*(j+1):t==='末行少一'&&j?cols-1:cols;
      const mid=t==='摆圆片'?(count-1)/2:(cols-1)/2;
      return <g key={j}>{many(count).map(i=>{
        const x=(i-mid)*gap,y=(j-(rows-1)/2)*gap;
        const extra=t==='摆圆片'?j===rows-1:t==='方阵'?i===cols-1||j===rows-1:i===count-1;
        const black=i<=j;
        const fill=stones?(black?ink:'#fff'):extra&&mark?amber:blue;
        return <circle key={i} cx={x} cy={y} r={gap*.39} stroke={ink} strokeWidth={Math.min(2.4,gap*.064)} fill={fill}/>;
      })}</g>;
    })}
    {stones&&<g style={{transform:mark?'rotate(180deg)':'rotate(0deg)',transition:'transform .85s ease-in-out'}}>
      {many(rows).map(j=>many(j+1).map(i=><circle key={j+'-'+i}
        cx={(i-(cols-1)/2)*gap} cy={(j-(rows-1)/2)*gap} r={gap*.26}
        stroke={mark?deep:'transparent'} strokeWidth={gap*.04} fill={mark?amber:ink}/>))}
    </g>}
  </g>;
}
function Stack({n,mark}:Omit<Scene,"t">){
  const w=Math.min(64,212/(n+1)),x=mark?256:370;
  return <g stroke={ink} strokeLinejoin="round" strokeWidth="2.4">
    <path d={'M'+(x-47)+' 266h'+(2*w+94)} stroke="#be9675" strokeWidth="8"/>
    {many(n).map(i=><g key={i} transform={'translate('+[x,262-w*(i+1)]+')'}>
      <rect width={w} height={w} fill={blue}/>
      <path d={'M'+w+' 0l'+[w*.48,-w*.38]+'v'+w+'l'+[-w*.48,w*.38]+'z'} fill="#5eb3cc"/>
      {i===n-1&&<path d={'M0 0l'+[w*.48,-w*.38]+'h'+w+'l'+[-w*.48,w*.38]+'Z'} fill={amber}/>}
    </g>)}
    {mark&&<g transform={'translate('+[480-w*1.9,264-(n+1)*w]+')'}>
      <rect width={w} height={w} fill={amber}/>
      {many(n*4).map(i=><rect key={i} x={i%4*w} y={(1+Math.floor(i/4))*w} width={w} height={w} fill={i%2?blue:'#83c5cf'}/>)}
    </g>}
  </g>;
}
function Pattern({t,n,mark,answer=false}:Scene&{answer?:boolean}){
  const {chairs,stones}=rowScene(t);
  const desc=chairs?n+'张桌子':stones?'第'+n+'幅　共'+(n+1)+'行':t==='垒方块'?n+'个方块':t==='摆圆片'?'摆到第'+n+'行':'第'+n+'个数';
  return <g textAnchor="middle" fontSize="29" fill={ink}>
    <text x="400" y="35">{desc}</text>
    {chairs?<Join t={t} n={n} mark={mark}/>:t==='垒方块'?<Stack n={n} mark={mark}/>:<Pieces t={t} n={n} mark={mark}/>}
    {answer&&<text x="400" y="309" fill={deep}>{growthAnswers({kind:'growthRows',task:t}).demo.at(-1)}</text>}
  </g>;
}
export function GrowthRowsPicture({tool,step,fraction}:{tool:GrowthRows;step:number;fraction:number}){
  const p=step+fraction,{target}=rowScene(tool.task);
  const n=p>=3?target:p>=2?Math.min(target,3):p>=1.35?2:1;
  return <Pattern t={tool.task} n={n} mark={p>=1.35} answer={p>=4}/>;
}
export function GrowthRowsLab({tool:{task:t}}:{tool:GrowthRows}){
  const {limit,chairs,stones,target}=rowScene(t);
  const [n,set]=useState(Math.min(3,target)),[mark,change]=useState(false);
  const unit=chairs?'张':stones?'幅':t==='摆圆片'?'行':'个';
  const toggle=t==='垒方块'?'展开表面':stones?'转半圈':'标出新增';
  return <div data-paper-nav style={{width:'100%',maxWidth:580}}>
    <svg viewBox={stones?'215 0 370 283':t==='垒方块'?'150 0 500 283':!chairs&&t!=='双点'&&t!=='末行少一'&&t!=='顺数'?'140 0 520 283':'0 0 800 283'}
      style={{display:'block',width:'100%',maxHeight:260}} role="img" aria-label="试着改变数量找规律"><Pattern n={n} t={t} mark={mark}/></svg>
    <div className="bk-math-options">
      <button type="button" disabled={n<=1} onClick={()=>set(n-1)}>少一{unit}</button>
      <button type="button" disabled={n>=limit} onClick={()=>set(n+1)}>多一{unit}</button>
      <button type="button" aria-pressed={mark} onClick={()=>change(!mark)}>{toggle}</button>
    </div>
    <input type="range" aria-label="试摆数量" min="1" max={limit} value={n} onChange={e=>set(+e.target.value)}
      style={{display:'block',width:'90%',margin:'10px auto',accentColor:deep}}/>
  </div>;
}
