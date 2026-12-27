/** 自画时四次取点，交点可以在纸外。延长与平移使用同一份端点，纸条保留角度变化供回看。 */
import {useState,type PointerEvent} from 'react';
import type {BookInk} from '../../schema/index.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {along,between} from '../../schema/book-math-straight.ts';
import {extended,intersection,pairExample,pairGrid,pairLabels,pairPlotInk,readPairPlot,strips,type LinePair} from '../../schema/book-math-line-pair.ts';
import './book-math-line-pair.css';

function Lines({points,amount,turn,ruler,show=false,dots=false,grid=true}:{points:Point[];amount:number;turn?:number;ruler?:boolean;show?:boolean;dots?:boolean;grid?:boolean}) {
  const at=points.length===4?intersection(points):undefined;
  const [a,b,c,d]=points;
  return <g textAnchor="middle">
    {grid&&pairGrid.map(([x,y],i)=><g key={i}>
      {y===42&&<path d={'M'+x+' 42V298'} stroke="#b9d3e1" strokeWidth="2"/>}
      {x===80&&<path d={'M80 '+y+'H720'} stroke="#b9d3e1" strokeWidth="2"/>}
      {dots&&<circle cx={x} cy={y} r="6" fill="#67889b"/>}
    </g>)}
    {[0,2].map(i=>{
      const p=points[i],q=points[i+1],color=i?'#bb521f':'#185c9d';
      return p&&<g key={i} stroke={color} strokeWidth="6" strokeLinecap="round">
        {q&&<>
          {amount>0&&!ruler&&!turn&&<path strokeDasharray="12 15" d={'M'+extended(q,p,amount)+'L'+extended(p,q,amount)}/>}
          <path d={'M'+p+'L'+q} strokeWidth={turn?36:6} strokeLinecap={turn?'butt':'round'} strokeOpacity={turn ? .75 : 1}/>
        </>}
        {dots&&<><circle cx={p[0]} cy={p[1]} r="12" fill={color}/>
          {q&&<circle cx={q[0]} cy={q[1]} r="12" fill={color}/>}</>}
      </g>;
    })}
    {ruler&&d&&<g transform={'translate('+along(along(a,b,.5),along(c,d,.5),amount)+') rotate('+Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI+')'}>
      <rect x={-between(a,b)/2-18} width={between(a,b)+36} y="0" height="40" rx="2" stroke="#24654d" strokeWidth="3" fill="#53ba9a" fillOpacity=".28"/>
      {Array.from({length:17},(_,i)=><path key={i} d={'M'+(i-8)*between(a,b)/16+' 0v'+(i%4?12:24)} stroke="#15634c" strokeWidth="2.5"/>)}
    </g>}
    {show&&at&&!turn&&<circle cx={at[0]} cy={at[1]} r="11" stroke="white" strokeWidth="3" fill="#39366e"/>}
    {!!turn&&<>
      <circle cx="400" cy="170" r="12" fill="white" stroke="#263c58" strokeWidth="4"/>
      {[0,1,2,3].map(i=>{
        const rad=(turn/2+90*i)*Math.PI/180;
        const n=i%2?180-turn:turn;
        return <text key={i} x={400+116*Math.cos(rad)} y={181-116*Math.sin(rad)} fill="#203355"
          stroke="#fff" paintOrder="stroke" strokeWidth="8" fontSize="35">{Math.round(n)}°</text>;
      })}
    </>}
  </g>;
}
export function LinePairPicture({tool,step,fraction}:{tool:LinePair;step:number;fraction:number}) {
  const progress=Math.min(1,Math.max(0,step+fraction-2)),turn=tool.mode==='纸条'?45+45*progress:undefined;
  const points=turn?strips(turn):tool.points??pairExample;
  const all=step>0||fraction>=1;
  return <Lines points={all?points:points.slice(0,2)} amount={progress} dots={tool.mode==='自画'} grid={tool.mode!=='贴尺'&&!turn}
    turn={all?turn:undefined} ruler={tool.mode==='贴尺'} show={step>=3}/>;
}
type Ink=BookInk['ink'];
export function LinePairLab({tool,id,ink,onChange,disabled}:{tool:LinePair;id?:string;ink:Ink;onChange(ink:Ink):void;disabled:boolean}) {
  const free=tool.mode==='自画',turn=tool.mode==='纸条',ruler=tool.mode==='贴尺';
  const {points,chosen}=readPairPlot(ink)??{points:[]};
  const min=turn?1:0,max=turn?179:100,initial=turn?45:0;
  const n=ink[0]?.[0]?.[0]??initial, value=Number.isInteger(n)&&n>=min&&n<=max?n:initial;
  const slide=(v:number)=>onChange(v===initial?[]:[[[v,1]]]);
  const [long,extend]=useState(false);
  const add=(e:PointerEvent<SVGSVGElement>)=>{
    if(!free||disabled||points.length>=4||!e.isPrimary||e.button!==0)return;
    const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    const p=pairGrid.find(p=>between([v.x,v.y],p)<=32);
    if(!p||points.length%2&&between(p,points.at(-1)!)===0)return;
    onChange(pairPlotInk([...points,p]));
  };
  const action=turn?'转动纸条':ruler?'平移直尺':'延长两条线';
  return <div className="bk-pair" data-paper-cell={id}>
    {free&&<small>{points.length<4?'选第'+(points.length<2?'一':'二')+'条线的第'+(points.length%2+1)+'个点':'选一选两条直线的位置关系'}</small>}
    <svg viewBox="0 0 800 340" aria-label={free?'在格点上取两对点':action} onPointerDown={add} style={{touchAction:free?'none':'pan-y'}}>
      <Lines points={free?points:turn?strips(value):tool.points!} amount={free?Number(long):value/100} dots={free}
        grid={!ruler&&!turn} turn={turn?value:undefined} ruler={ruler}/>
    </svg>
    {free?<div className="bk-math-options">
      <button data-paper-nav type="button" disabled={disabled||!points.length} onClick={()=>onChange(pairPlotInk(points.slice(0,-1)))}>退一点</button>
      <button data-paper-nav type="button" disabled={disabled||!points.length} onClick={()=>{onChange([]);extend(false);}}>重画</button>
      <button data-paper-nav type="button" disabled={disabled||points.length<2} aria-pressed={long} onClick={()=>extend(!long)}>{long?'收回':'延长'}</button>
      <div className="bk-pair-labels">{pairLabels.map(s=>
        <button type="button" key={s} aria-pressed={chosen===s} disabled={disabled||points.length<4} onClick={()=>onChange(pairPlotInk(points,s))}>{s}</button>)}</div>
    </div>:<>
      <small>{action}</small>
      <div className="bk-pair-range" data-paper-nav>
        <button type="button" disabled={disabled||value===min} onClick={()=>slide(min)}>{turn?'1°':'退回'}</button>
        <input type="range" aria-label={action} disabled={disabled} min={min} max={max} value={value} onChange={e=>slide(e.currentTarget.valueAsNumber)}/>
        <button type="button" disabled={disabled||value===max} onClick={()=>slide(max)}>{turn?'179°':ruler?'贴齐':'画长'}</button>
      </div>
      {turn&&<div className="bk-math-options" data-paper-nav>{[30,60,90,120,150].map(v=>
        <button type="button" key={v} disabled={disabled} aria-pressed={value===v} onClick={()=>slide(v)}>{v}°</button>)}</div>}
    </>}
  </div>;
}
