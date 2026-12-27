/** 题图上的线段和图下的大按钮共用编号。窄屏能从按钮选短边，长线段也能按两个端点准确选取。 */
import {useState} from 'react';
import type {BookInk} from '../../schema/index.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {centerEdge,chooseEdge,edgeInk,edgeName,edgeRelations,readEdges,type EdgeSort,type EdgeState} from '../../schema/book-math-edge-sort.ts';
import './book-math-edge-sort.css';

const colors=['#273a4b','#1166b2','#b14119','#087457','#8344a7','#996307'];
const names=['原色','蓝','橙','绿','紫','棕'];
function Edges({tool,state,pick}:{tool:EdgeSort;state:EdgeState;pick?(i:number):void}) {
  const labels=new Map<string,Point>();
  for(const [i,e] of tool.edges.entries()) if(tool.names) e.forEach((p,j)=>labels.set(tool.names![i][j],p));
  const color=(n:number)=>{
    if(state.draft===n)return '#c43366';
    const i=state.groups.findIndex(g=>g.includes(n));
    return colors[i===-1?0:state.colors[i]??(i%5)+1];
  };
  const active=(n:number)=>state.draft===n||state.groups.some(g=>g.includes(n));
  const order=tool.edges.map((_,i)=>i).sort((a,b)=>Number(active(a))-Number(active(b))||Number(state.draft===a)-Number(state.draft===b));
  return <g fill="none" strokeLinejoin="round" strokeLinecap="round" textAnchor="middle">
    {tool.guides?.map((ps,i)=><path key={i} d={'M'+ps.join('L')} stroke="#617c8c" strokeWidth="4"/>)}
    {tool.curves?.map(([a,b,c,d],i)=><path key={i} d={'M'+a+'C'+b+' '+c+' '+d} stroke="#617c8c" strokeWidth="4"/>)}
    {order.map(i=>{
      const [a,b]=tool.edges[i];
      return <path key={i} d={'M'+a+'L'+b} stroke={color(i)} strokeWidth={active(i)?10:5}/>;
    })}
    {[...labels].map(([s,[x,y]])=><text key={s} x={x} y={y+(y>170?34:-11)} fontSize="33" fontStyle="italic"
      stroke="#fff" strokeWidth="6" paintOrder="stroke" fill="#172f44">{s}</text>)}
    {tool.edges.map(([a,b],i)=>{
      const [x,y]=centerEdge(tool,i);
      return <g key={i} onClick={()=>pick?.(i)} style={{cursor:pick?'pointer':undefined}}>
        {pick&&<path stroke="transparent" strokeWidth="34" d={'M'+a+'L'+b}/>}
        {!tool.names&&<g>
          <circle cx={x} cy={y} r="21" stroke={color(i)} strokeWidth="3.5" fill={active(i)?color(i):'white'}/>
          <text x={x} y={y+10} fontSize="31" fill={active(i)?'white':color(i)}>{i+1}</text>
        </g>}
      </g>;
    })}
  </g>;
}
export function EdgeSortPicture({tool,step,fraction}:{tool:EdgeSort;step:number;fraction:number}){
  const groups=edgeRelations(tool), n=step+Number(fraction>=1);
  const state:EdgeState={groups:n>=4?groups.slice(0,tool.want):n>=2?[groups[0].slice(0,2)]:[],colors:[],draft:n===1?groups[0][0]:undefined};
  return <Edges tool={tool} state={state}/>;
}
type Ink=BookInk['ink'];
export function EdgeSortLab({tool,id,ink,disabled,onChange}:{tool:EdgeSort;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}) {
  const paint=tool.mode==='涂平行';
  const state=readEdges(tool.edges.length,paint,ink)??{groups:[],colors:[],draft:undefined};
  const [color,setColor]=useState(1);
  const pick=(i:number)=>{if(!disabled)onChange(edgeInk(chooseEdge(state,i,paint?color:undefined)));};
  const remove=(i:number)=>{if(!disabled)onChange(edgeInk({groups:state.groups.filter((_,j)=>i!==j),
    colors:state.colors.filter((_,j)=>i!==j),draft:state.draft}));};
  return <div className="bk-edge-lab" data-paper-cell={id}>
    <small>{paint?'选颜色再点线段，同色再点一次可擦掉。':'先后点两条线段记一组。点已记的一组可以撤掉。'}</small>
    <svg viewBox="0 0 800 340" aria-label="可选择的线段"><Edges tool={tool} state={state} pick={disabled?undefined:pick}/></svg>
    {paint&&<div className="bk-math-options" data-paper-nav>{names.slice(1).map((name,i)=>
      <button type="button" disabled={disabled} key={name} aria-pressed={color===i+1} onClick={()=>setColor(i+1)}
        style={{borderColor:colors[i+1],background:color===i+1?colors[i+1]:'white',color:color===i+1?'white':colors[i+1]}}>{name}</button>)}</div>}
    <div className="bk-math-options" data-paper-nav>
      {tool.edges.map((_,i)=>{
        const k=paint?state.colors[state.groups.findIndex(g=>g.includes(i))]:state.draft===i?1:0;
        return <button type="button" disabled={disabled} key={i} onClick={()=>pick(i)} aria-pressed={!!k}
          style={k?{borderColor:colors[k],background:colors[k],color:'white'}:undefined}>{edgeName(tool,i)}</button>;
      })}
    </div>
    {state.draft!==undefined&&<small>已选 {edgeName(tool,state.draft)}，再选一条</small>}
    {!!state.groups.length&&<div className="bk-math-options">
      {state.groups.map((g,i)=><button type="button" key={i} disabled={disabled} style={paint?{color:colors[state.colors[i]]}:undefined}
        onClick={()=>remove(i)}>{paint?names[state.colors[i]]+'组 ':''}{g.map(n=>edgeName(tool,n)).join('、')} ×</button>)}
    </div>}
    {ink.length>0&&<button data-paper-nav type="button" disabled={disabled} onClick={()=>onChange([])}>重新标</button>}
  </div>;
}
