/** 纸边的点既可在图上直接点，也可用大号点号键。不同颜色只区分实际分出的纸片。 */
import type {BookInk} from '../../schema/index.ts';
import {cutCount,cutExamples,cutInk,paperShapes,readPaperCuts,type PaperSlice} from '../../schema/book-math-paper-slice.ts';
import {along} from '../../schema/book-math-straight.ts';
import './book-math-paper-slice.css';

const tones=['#cbebea','#ffe0af','#dddafa','#f7cee0'];
function Sheet({tool,rows,pick,fraction=0,next}:{tool:PaperSlice;rows:number[][];pick?(n:number):void;fraction?:number;next?:number}) {
  const {ps,points}=paperShapes[tool.task];
  const v=readPaperCuts(tool.task,cutInk(rows))!;
  const recent=rows.at(-1),current=recent?.length===1?recent[0]:undefined;
  return <g textAnchor="middle" strokeLinejoin="round">
    <polygon points={ps.join(' ')} fill="#f7f2dd" stroke="#2b515d" strokeWidth="5"/>
    {v.pieces.map((part,i)=><polygon key={i} points={part.join(' ')} fill={tones[i%tones.length]} stroke="#254956" strokeWidth="4"/>)}
    {rows.map(([a,b],i)=>b===undefined?null:
      <path key={i} d={'M'+points[a]+'L'+points[b]} stroke="#a43a19" strokeWidth="6" strokeDasharray="10 6"/>)}
    {current!==undefined&&next!==undefined&&<path d={'M'+points[current]+'L'+along(points[current],points[next],fraction)}
      stroke="#a43a19" strokeWidth="6" strokeDasharray="10 6"/>}
    {points.map(([x,y],i)=>{
      const outside=y<140?-34:y>190?35:0;
      const px=x+(outside?0:x>400?40:-40);
      const active=rows.some(r=>r.includes(i));
      return <g key={i} onClick={()=>pick?.(i)} style={{cursor:pick?'pointer':undefined}}>
        <circle cx={x} cy={y} r={active?11:8} fill={active?'#bd481a':'#275264'}/>
        <text x={px} y={y+outside+11} fontSize="33" fontWeight="600" fill={active?'#9b3611':'#284e60'}>{i+1}</text>
        <circle cx={x+(px-x)*.4} cy={y+outside*.4} r="33" fill="transparent"/>
      </g>;
    })}
  </g>;
}
export function PaperSlicePicture({tool,step,fraction}:{tool:PaperSlice;step:number;fraction:number}) {
  const rows=cutExamples[tool.task],n=Math.floor(step/2);
  const done=rows.slice(0,n),row=rows[n];
  if(!row)return <Sheet tool={tool} rows={done}/>;
  const end=step%2===1;
  if(end&&fraction>=1)done.push(row);
  else if(end||fraction>0)done.push([row[0]]);
  return <Sheet tool={tool} rows={done} fraction={end?fraction:0} next={row[1]}/>;
}
type Ink=BookInk['ink'];
export function PaperSliceLab({tool,id,ink,disabled,onChange}:{tool:PaperSlice;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}){
  const {points}=paperShapes[tool.task];
  const rows=readPaperCuts(tool.task,ink)?.lines??[],n=cutCount(tool.task);
  const last=rows.at(-1),draft=last?.length===1?last[0]:undefined;
  const full=rows.length===n&&draft===undefined;
  const undo=()=>onChange(cutInk(rows.slice(0,-1)));
  const pick=(i:number)=>{
    if(disabled||full)return;
    if(i===draft)return undo();
    onChange(cutInk(draft===undefined?[...rows,[i]]:[...rows.slice(0,-1),[draft,i]]));
  };
  return <div className="bk-slice" data-paper-cell={id}>
    <small>依次点两个点连一条线，画{['','一','两','三'][n]}条。{full?'再看看分出的每一块。':''}</small>
    <svg viewBox={points.length===6?'159 0 482 340':'86 0 628 340'} aria-label="在纸上选点"><Sheet tool={tool} rows={rows} pick={pick}/></svg>
    {!full&&<div className="bk-math-options" data-paper-nav>
      {points.map((_,i)=><button key={i} type="button" onClick={()=>pick(i)} disabled={disabled} aria-pressed={draft===i}>{i+1}</button>)}
    </div>}
    {last&&<div className="bk-math-options">
      <span>{rows.map(r=>r.map(x=>x+1).join(' 到 ')).join('，')}</span>
      <button data-paper-nav type="button" disabled={disabled} onClick={undo}>{draft===undefined?'撤掉一条':'取消选点'}</button>
    </div>}
  </div>;
}
