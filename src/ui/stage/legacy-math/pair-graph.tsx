/** 孩子选两个端点连线，也可从一个点画扇形或换点观察重合。两端重复点选不重复记数。 */
import {useState} from 'react';
import {graphPairs,pairKey,eligible,type Segment,type PairGraph} from '../../../schema/legacy-math/pair-graph.ts';
const ink='#19455d',jade='#168277',gold='#ffbc53',rust='#bf5c0c';
function Graph({n,start,teams,links,onPick,another=-1,radius=117}:{
  n:number;start:number;teams:boolean;links:Segment[];onPick?:(i:number)=>void;another?:number;radius?:number;
}){
  const points=Array.from({length:n},(_,i)=>({x:400+radius*Math.sin(2*Math.PI*i/n),y:160-radius*Math.cos(2*Math.PI*i/n)}));
  return <>
    {!teams&&<polygon points={points.map(p=>[p.x,p.y].join(',')).join(' ')} fill="#f3faff" stroke={ink} strokeWidth="4"/>}
    {links.map(pair=>{
      const [a,b]=pair,x=pair.includes(start),y=pair.includes(another);
      return <line key={pairKey(pair)} x1={points[a].x} y1={points[a].y} x2={points[b].x} y2={points[b].y}
        stroke={x&&y?rust:x?jade:y?'#8a5795':'#77a9c9'} strokeWidth={x&&y?8:x||y?4.5:3}/>;
    })}
    {points.map(({x,y},i)=><g key={i} transform={'translate('+[x,y]+')'} role={onPick?'button':undefined}
      aria-label={onPick?(teams?'队':'顶点')+(i+1):undefined} tabIndex={onPick?0:undefined}
      onKeyDown={onPick?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick(i);}}:undefined}
      onClick={onPick?()=>onPick(i):undefined} style={{cursor:onPick?'pointer':'default'}}>
      <circle r={onPick?26:19} fill={start===i?gold:another===i?'#e5c2f3':'#e0f4fe'} stroke={ink} strokeWidth="2.8"/>
      <text y="8" fontSize={onPick?25:23} fill={ink} textAnchor="middle" style={{pointerEvents:'none'}}>{i+1}</text>
      {onPick&&<circle r="32" fill="transparent"/>}
    </g>)}
  </>;
}
export function PairGraphPicture({tool:t,step,fraction}:{tool:PairGraph;step:number;fraction:number}){
  const p=step+fraction,teams=t.task==='单循环',fan=t.task==='同一顶点';
  const n=teams?10:fan&&p>=2.6?8:6;
  const one=graphPairs(t,n,0),both=graphPairs(t,n).filter(s=>s.includes(0)||s.includes(n/2));
  const lines=p<2?one.slice(0,Math.floor(one.length*Math.max(0,p-1))):fan?one:p<3?both:graphPairs(t,n);
  return <Graph n={n} teams={teams} links={lines} start={0} another={p>=2&&!fan?n/2:-1}/>;
}
export function PairGraphLab({tool:t}:{tool:PairGraph}){
  const teams=t.task==='单循环';
  const [n,size]=useState(teams?4:6),[start,set]=useState(0),[pairs,draw]=useState<Segment[]>([]);
  const add=(items:Segment[])=>{
    const known=new Set(pairs.map(pairKey));
    draw([...pairs,...items.filter(p=>!known.has(pairKey(p)))]);
  };
  const pick=(i:number)=>{
    if(start===i){set(-1);return;}
    if(start<0||!eligible(t,n,start,i)){set(i);return;}
    const line:Segment=[start,i];
    const existing=pairs.findIndex(p=>pairKey(p)===pairKey(line));
    if(existing===-1)add([line]);else draw(pairs.filter((_,j)=>existing!==j));
  };
  return <div data-paper-nav style={{width:'100%',maxWidth:510,color:ink,textAlign:'center',lineHeight:1.5}}>
    <div>{teams?'队数':'边数'}　{n}</div>
    <input type="range" min={teams?2:3} max="10" aria-label={teams?'队数':'边数'} style={{width:'87%',accentColor:jade}}
      value={n} onChange={e=>{size(+e.target.value);set(0);draw([]);}}/>
    <svg role="group" viewBox="225 -14 350 350" aria-label={teams?'比赛连线':'多边形连线'}
      style={{width:'100%',display:'block',maxHeight:295}}>
      <Graph n={n} start={start} teams={teams} links={pairs} onPick={pick} radius={132}/>
    </svg>
    <div>{start===-1?'点一个起点':'从'+(start+1)+'出发'}　已连{pairs.length}条</div>
    <div className="bk-math-options">
      <button type="button" onClick={()=>set(-1)}>换起点</button>
      <button type="button" disabled={start<0} onClick={()=>add(graphPairs(t,n,start))}>从这里连</button>
      <button type="button" onClick={()=>draw([])}>清空</button>
    </div>
    <div style={{fontSize:'0.9em',marginTop:5}}>点{teams?'另一队':'不相邻的点'}连线，再点一次收回。</div>
  </div>;
}
