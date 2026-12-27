/** 选取转弯点后自动闭合。已找到的图形逐个回看、撤掉，不按标准答案着色。 */
import {useState} from 'react';
import type {BookInk} from '../../schema/index.ts';
import {along} from '../../schema/book-math-straight.ts';
import {dots,letters,loopName,maps,shapeSolutions,sides,traceInk,tracedLoops,type ShapeHunt} from '../../schema/book-math-shape-hunt.ts';
import './book-math-shape-hunt.css';

function Paths({tool,focus='',path='',fraction=0,next='',pick}:{
  tool:ShapeHunt;focus?:string;path?:string;fraction?:number;next?:string;pick?(c:string):void
}) {
  const {ps,lines}=maps[tool.map],points=dots(tool,path);
  if(fraction&&next&&path)points.push(along(points.at(-1)!,dots(tool,next)[0],fraction));
  return <g textAnchor="middle" fill="none" strokeLinejoin="round" strokeLinecap="round">
    {lines.split(' ').map(row=><polyline key={row} points={dots(tool,row).join(' ')} stroke="#425e6e" strokeWidth="4"/>)}
    {focus&&<polygon points={dots(tool,focus).join(' ')} stroke="#007f77" strokeWidth="8" fill="#8de0c96b"/>}
    {points.length>0&&<polyline points={points.join(' ')} stroke="#bf591a" strokeWidth="9"/>}
    {ps.map(([x,y],i)=>{
      const c=letters[i],paint=path.includes(c)?'#ae4d12':focus.includes(c)?'#00756c':'#22384b';
      return <g key={c} onClick={()=>pick?.(c)} style={{cursor:pick?'pointer':undefined}}>
        <circle cx={x} cy={y} r={path.includes(c)?13:8} fill={paint}/>
        <text x={x} y={y+(y>170?49:-17)} fill={paint} fontSize="42" fontWeight={600}>{c}</text>
        <rect x={x-40} y={y-(y>170?23:69)} width="80" height="92" fill="transparent"/>
      </g>;
    })}
  </g>;
}
export function ShapeHuntPicture({tool,step,fraction}:{tool:ShapeHunt;step:number;fraction:number}){
  const s=shapeSolutions(tool)[0];
  return step>=s.length?<Paths tool={tool} focus={s}/>:
    <Paths tool={tool} path={s.slice(0,step+1)} next={s[(step+1)%s.length]} fraction={fraction}/>;
}
type Ink=BookInk['ink'];
export function ShapeHuntLab({tool,id,ink,disabled,onChange}:{tool:ShapeHunt;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}){
  const size=maps[tool.map].ps.length,corners=sides(tool);
  const {done,path}=tracedLoops({kind:'shapeLoops',size,corners,label:''},ink)??{done:[],path:''};
  const [show,setShow]=useState('');
  const focus=path?'':done.includes(show)?show:done.at(-1)??'';
  const pick=(c:string)=>{
    if(disabled)return;
    const next=path+c;
    if(path.includes(c)){onChange(traceInk(done,path.slice(0,path.indexOf(c))));return;}
    if(next.length<corners){onChange(traceInk(done,next));return;}
    const prior=done.find(s=>loopName(s)===loopName(next));
    setShow(prior??next);
    onChange(traceInk(prior||done.length>=12?done:[...done,next]));
  };
  return <div className="bk-hunt" data-paper-cell={id}>
    <small>沿边依次点{corners}个转弯处，自动围成一个图形。重复的只记一次。</small>
    <svg viewBox="58 0 684 340" aria-label="沿图中的线选顶点"><Paths tool={tool} focus={focus} path={path} pick={pick}/></svg>
    <div className="bk-math-options" data-paper-nav>{[...letters.slice(0,size)].map(c=>
      <button type="button" key={c} disabled={disabled} aria-pressed={path.includes(c)} onClick={()=>pick(c)}>{c}</button>)}</div>
    {path&&<div className="bk-math-options" data-paper-nav>已点 {path}
      <button type="button" disabled={disabled} onClick={()=>onChange(traceInk(done,path.slice(0,-1)))}>退一点</button></div>}
    {!!done.length&&<div className="bk-math-options">{done.map(s=>
      <button type="button" key={s} aria-pressed={s===focus} disabled={!!path} onClick={()=>setShow(s)}>{s}</button>)}</div>}
    {focus&&<button data-paper-nav type="button" disabled={disabled} onClick={()=>onChange(traceInk(done.filter(s=>s!==focus)))}>撤掉 {focus}</button>}
  </div>;
}
