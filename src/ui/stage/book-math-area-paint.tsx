/** 方格内独立标整格、零头格或三种植物。连拖可涂长方形区域，记录只保存每格最后的颜色。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {DotBoard} from './book-math-points.tsx';
import {paintWork,palmOutline,paintAreaInk,readPaintArea,type AreaPaint} from '../../schema/book-math-area-paint.ts';
const ink='#173d5d',teal='#006e63';
const colors=(garden:boolean)=>garden?['#fff','#e9657b','#ffce44','#66bd78']:['#fff','#56c7aa','#ea9d42'];
const labels=(garden:boolean)=>garden?['擦掉','红花','黄花','绿草']:['擦掉','整格','零头格'];
const at=([x,y]:Point)=>[18+x*54,18+y*54];
function Canvas({tool:t,values,light=false}:{tool:AreaPaint;values:number[];light?:boolean}){
  const {width:w,height:h}=t,garden=t.mode==='种植',palette=colors(garden);
  const outlines=t.mode==='手掌'&&light?palmOutline:t.outlines;
  const path=outlines?.map(ps=>'M'+ps.map(at).join('L')+'Z').join('');
  return <g>
    <rect x={18} y={18} width={w*54} height={h*54} fill="white"/>
    {path&&<path d={path} fill="#fff1b7" fillRule="evenodd"/>}
    {values.map((v,i)=>{
      const [x,y]=at([i%w,Math.floor(i/w)]);
      return v?<g key={i}>
        <rect x={x} y={y} height="54" width="54" fill={palette[v]} opacity={garden?1:.78}/>
        {!garden&&v===2&&<path d={'M'+(x+4)+','+(y+50)+'l46,-46'} stroke="#995111" strokeWidth="4"/>}
      </g>:null;
    })}
    {Array.from({length:w+1},(_,i)=><path key={i} d={'M'+at([i,0])+'v'+(h*54)} stroke="#637e90" strokeWidth="2"/>)}
    {Array.from({length:h+1},(_,i)=><path key={i} d={'M'+at([0,i])+'h'+(w*54)} stroke="#637e90" strokeWidth="2"/>)}
    {path&&<path d={path} fill="none" stroke={ink} strokeWidth="4.5" strokeLinejoin="round"/>}
  </g>;
}
function size(t:AreaPaint){
  return {w:36+54*t.width,h:36+54*t.height};
}
export function AreaPaintPicture({tool:t,step,fraction}:{tool:AreaPaint;step:number;fraction:number}){
  const {w,h}=size(t),a=paintWork(t)!,p=step+fraction,garden=t.mode==='种植';
  const captions=labels(garden),palette=colors(garden);
  const shown=a.cells.map((v,i)=>p>=3||p>=1&&(v===1?p-1:p-2)>i/a.cells.length?v:0);
  return <g textAnchor="middle" fontSize="27" fill={ink}>
    <svg x="18" y="8" width="352" height="297" viewBox={'0 0 '+w+' '+h}>
      <Canvas light tool={t} values={shown}/>
    </svg>
    <text x="565" y="43">{garden?'每格边长2米':'每格1'+t.unit}</text>
    {captions.slice(1).map((s,i)=><g key={s}>
      <rect x={garden?406+112*i:445+139*i} y="76" width="24" height="24" rx="3" fill={palette[i+1]}/>
      <text x={garden?472+112*i:526+139*i} y="99">{s}</text>
    </g>)}
    {p>=3&&<text x="566" y="169" fontSize="26">{a.demo[0]}</text>}
    {p>=4&&<text x="566" y="236" fontSize="27" fill={teal}>{a.demo.at(-1)}{garden?'':'（'+t.unit+'）'}</text>}
  </g>;
}
export function AreaPaintLab({tool:t,id,ink:strokes,disabled,onChange}:{
  tool:AreaPaint;id:string;ink:Point[][];disabled:boolean;onChange:(ink:Point[][])=>void;
}){
  const [brush,choose]=useState(1);
  const [past,save]=useState<Point[][][]>([]);
  const garden=t.mode==='种植',n=t.width*t.height,palette=colors(garden);
  const values=readPaintArea(t,strokes)??Array(n).fill(0) as number[];
  const {w,h}=size(t);
  const points=Array.from({length:n},(_,i)=>at([i%t.width+.5,Math.floor(i/t.width)+.5]) as Point);
  function update(a:number,b:number){
    const [x,y]=points[a],[r,s]=points[b];
    const v=a===b&&values[a]===brush?0:brush;
    const next=values.map((value,i)=>{
      const [u,w]=points[i];
      return (u-x)*(u-r)<=0&&(w-y)*(w-s)<=0?v:value;
    });
    if(next.some((v,i)=>values[i]!==v)){save([...past.slice(-24),strokes]);onChange(paintAreaInk(next));}
  }
  return <div style={{width:'100%',maxWidth:garden?310:480,color:ink,textAlign:'center'}}>
    <div data-paper-nav className="bk-math-options">
      {labels(garden).map((s,i)=><button key={i} type="button" aria-pressed={brush===i} disabled={disabled} onClick={()=>choose(i)}>
        <span style={{display:'inline-block',width:14,height:14,border:'1px solid #73909a',marginRight:3,background:palette[i]}}/>{s}
      </button>)}
    </div>
    <div data-paper-nav style={{fontSize:'0.86em',marginTop:7}}>点一格，或拖一片长方形</div>
    <DotBoard label={garden?'设计种植区':'标出整格和零头格'} id={id} disabled={disabled} width={w} height={h} radius={39}
      points={points} join={update} select={i=>update(i,i)} pressed={i=>!!values[i]}
      name={i=>'第'+(Math.floor(i/t.width)+1)+'行第'+(i%t.width+1)+'格'+(values[i]?'，'+labels(garden)[values[i]]:'')}
      preview={(i,[u,v])=>{
        const [x,y]=points[i];
        return <rect data-paper-nav x={Math.min(x,u)-27} y={Math.min(y,v)-27} width={Math.abs(u-x)+54}
          height={Math.abs(v-y)+54} fill={palette[brush]} opacity=".66" stroke={ink} strokeWidth="4"/>;
      }}>
      <Canvas tool={t} values={values}/>
    </DotBoard>
    <div data-paper-nav className="bk-math-options">
      <button type="button" disabled={disabled||!past.length} onClick={()=>{onChange(past.at(-1)!);save(past.slice(0,-1));}}>撤回上一步</button>
      <button type="button" disabled={disabled||!strokes.length} onClick={()=>{save([...past.slice(-24),strokes]);onChange([]);}}>重涂</button>
    </div>
  </div>;
}
