/** 小棒按刚性线段绕底边两端转动。独立试摆让孩子选择一组并自己合拢，不自动填入答案。 */
import {useState} from 'react';
import {rodPose,stickWork,type StickTriangle} from '../../../schema/legacy-math/stick-triangle.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';

function Rod({a,b,color,width}:{a:Point;b:Point;color:string;width:number}){
  return <g stroke={color} strokeLinecap="round">
    <line x1={a[0]} x2={b[0]} y1={a[1]} y2={b[1]} strokeWidth={width}/>
    {[a,b].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={5} fill="white" strokeWidth={2}/>)}
  </g>;
}
function Rods({sides,fraction,label}:{sides:number[];fraction:number;label?:string}){
  const {start,end,left,right}=rodPose(sides,fraction);
  return <g textAnchor="middle" fontSize="31" fill="#254b69">
    <text x="400" y="39">{sides.join('、')} 厘米</text>
    <Rod a={start} b={end} color="#224d73" width={19}/>
    <Rod a={start} b={left} color="#0d967e" width={10}/>
    <Rod a={end} b={right} color="#ca6d13" width={10}/>
    {label&&<text x="400" y="314" fill="#076255">{label}</text>}
  </g>;
}
export function StickTrianglePicture({tool,step,fraction}:{tool:StickTriangle;step:number;fraction:number}){
  const {rows}=stickWork(tool),row=rows[Math.min(rows.length-1,Math.max(0,step-1))];
  const progress=step===0?0:step>rows.length?1:fraction;
  const {line,can}=rodPose(row);
  return <Rods sides={row} fraction={progress} label={progress===1?line+'　'+(can?'能围成':'不能围成'):'把较短的两根转向中间'}/>;
}
export function StickTriangleLab({tool}: {tool:StickTriangle}){
  const [open,toggle]=useState(false),[index,choose]=useState(0),[percent,set]=useState(0);
  const {rows,free}=stickWork(tool);
  return <div className="bk-math-options" data-paper-nav style={{width:'100%',maxWidth:575}}>
    <button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>{open?'收起小棒':'试摆小棒'}</button>
    {open&&<>
      {rows.length>1&&<div className="bk-math-options">{rows.map((row,i)=><button key={i} type="button"
        aria-pressed={index===i} onClick={()=>{choose(i);set(0);}}>{free?'再取'+row[2]+'厘米':row.join('、')}</button>)}</div>}
      <svg viewBox="60 0 680 283" style={{width:'100%'}} aria-label="绕两端转动的三根小棒">
        <Rods sides={rows[index]} fraction={percent/100}/>
      </svg>
      <input type="range" min="0" max="100" aria-label="转动两根小棒" value={percent}
        onChange={e=>set(Number(e.target.value))} style={{width:'95%',minHeight:42}}/>
      <button type="button" onClick={()=>set(0)}>立起来</button>
      <button type="button" onClick={()=>set(100)}>往中间转</button>
    </>}
  </div>;
}
