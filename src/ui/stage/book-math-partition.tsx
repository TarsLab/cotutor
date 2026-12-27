/** 跟学分步画，答卷只带空玻璃和刻度。点边缘或拖到对边都能落笔，窄屏可用按钮微调。 */
import { useState } from 'react';
import { cutLines, readDividers, sheetPlot, partitionCuts, type Dividers, type Partition } from '../../schema/book-math-partition.ts';
import { along } from '../../schema/book-math-straight.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { DotBoard } from './book-math-points.tsx';

const ink='#124c64',blue='#1269ae',warm='#b84318';
const path=(p:Point,q:Point)=>'M'+p.join(' ')+'L'+q.join(' ');
function Glass({w,h,at,scale,marks}:{w:number;h:number;at(p:Point):Point;scale:boolean;marks:boolean}){
  const [x,y]=at([0,0]),[r,b]=at([w,h]);
  return <>
    <rect x={x} y={y} width={r-x} height={b-y} fill="#effaf9" stroke={ink} strokeWidth="3"/>
    {scale&&cutLines({width:w,height:h}).map(([p,q],i)=>{
      const a=at(p),z=at(q),t=(p[0]||p[1])%5===0?.055:.028;
      return <g key={i}>
        <path d={path(a,along(a,z,t))+path(z,along(z,a,t))} fill="none" stroke={ink} strokeWidth="2"/>
        {marks&&[a,z].map(([u,v],j)=><circle key={j} cx={u} cy={v} r="6" stroke="white" strokeWidth="1" fill={blue}/>)}
        {marks&&!((p[0]||p[1])%5)&&<text x={p[0]?a[0]:x-24} y={p[0]?y-15:a[1]+8} fontSize="25" textAnchor="middle" fill={ink}>{p[0]||p[1]}</text>}
      </g>;
    })}
    <text x={(x+r)/2} y={b+39} fontSize="26" textAnchor="middle" fill={ink}>{scale?w+'分米':w/10+'米'}</text>
    <text x={r+15} y={(y+b)/2+8} textAnchor="start" fontSize="25" fill={ink}>{scale?h+'分米':h/10+'米'}</text>
  </>;
}
export function PartitionPicture({tool,step,fraction}:{tool:Partition;step:number;fraction:number}){
  const {width:w,height:h,length}=tool,{at,unit}=sheetPlot(tool);
  const {lines,columns,short}=partitionCuts(tool);
  const show=step>lines.length&&(step>lines.length+1||fraction>.4);
  return <>
    <Glass w={w} h={h} at={at} scale={step>0||fraction>.5} marks={false}/>
    {lines.map(([p,q],i)=>step<=i?null:<path key={i} d={path(at(p),along(at(p),at(q),step===i+1?fraction:1))}
      stroke={step===i+1?warm:blue} strokeWidth="5" fill="none"/>)}
    {step>0&&<text x={at([length/2,0])[0]} y={at([0,0])[1]-14} fill={ink} fontSize="24" textAnchor="middle">{length}分米</text>}
    {show&&Array.from({length:tool.pieces},(_,i)=>{
      const [x,y]=at([i%columns*length,Math.floor(i/columns)*short]);
      return <g key={i}>
        {i===0&&<rect x={x+3} y={y+3} width={unit*length-6} height={unit*short-6} fill="#ffdda0"/>}
        <text x={x+length*unit/2} y={y+short*unit/2+8} textAnchor="middle" fontSize={Math.min(24,unit*short*.8)} fill={ink}>{i+1}</text>
      </g>;
    })}
    {show&&<text x={at([0,0])[0]-12} y={at([0,short/2])[1]+9} textAnchor="end" fill={warm} fontSize="24">{short}分米</text>}
  </>;
}

export function DividersPaper({blank,id,ink:strokes,disabled,onChange}:{blank:Dividers;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void}){
  const [pick,choose]=useState<number>();
  const {width:w,height:h}=blank;
  const u=Math.min(34,620/w,340/h),at=([x,y]:Point):Point=>[52+u*x,52+u*y];
  const lines=cutLines(blank),ids=readDividers(blank,strokes)??[];
  const toggle=(k:number)=>{
    choose(undefined);
    onChange((ids.includes(k)?ids.filter(i=>i!==k):[...ids,k]).map(i=>lines[i]));
  };
  const name=(k:number)=>k<w-1?'从左数 '+(k+1)+' 分米':'从上数 '+(k-w+2)+' 分米';
  const cols=1+ids.filter(i=>i<w-1).length,rows=2+ids.length-cols;
  const current=pick??0,vert=current<w-1;
  return <div className="bk-overlap-pad" style={{width:'100%',maxWidth:660}}>
    <p data-paper-nav>一小格长 1 分米。点蓝点画到对边，再点擦掉。也可以在下方选位置画线。</p>
    <DotBoard id={id} label={blank.label} points={lines.flatMap(s=>s.map(at))} width={164+w*u} height={112+h*u}
      radius={u*.7} name={i=>name(i>>1)+(i%2?' 对边':'')} pressed={i=>ids.includes(i>>1)} disabled={disabled}
      select={i=>toggle(i>>1)} join={(i,j)=>{if(i>>1===j>>1)toggle(i>>1);}}
      preview={(i,p)=><path data-paper-nav="" d={path(at(lines[i>>1][i%2]),p)} stroke={warm} strokeWidth="4" fill="none"/>}>
      <Glass w={w} h={h} at={at} scale marks/>
      {ids.map(k=><path key={k} d={path(at(lines[k][0]),at(lines[k][1]))} fill="none" stroke={blue} strokeWidth="5"/>)}
      {pick!==undefined&&!disabled&&<path data-paper-nav="" d={path(at(lines[pick][0]),at(lines[pick][1]))}
        fill="none" stroke={warm} strokeWidth="4" strokeDasharray="10 5"/>}
    </DotBoard>
    <div className="bk-math-options" data-paper-nav>
      <button type="button" aria-pressed={pick!==undefined&&vert} disabled={disabled} onClick={()=>choose(0)}>竖线</button>
      <button type="button" aria-pressed={!vert} disabled={disabled} onClick={()=>choose(w-1)}>横线</button>
      <button type="button" disabled={disabled||!ids.length} onClick={()=>toggle(ids.at(-1)!)}>退一笔</button>
    </div>
    {pick!==undefined&&!disabled&&<div className="bk-math-options" data-paper-nav>
      <button type="button" aria-label="减少一格" disabled={pick===(vert?0:w-1)} onClick={()=>choose(pick-1)}>−</button>
      <span>{name(pick)}</span>
      <button type="button" aria-label="增加一格" disabled={pick===(vert?w-2:lines.length-1)} onClick={()=>choose(pick+1)}>＋</button>
      <button type="button" onClick={()=>toggle(pick)}>{ids.includes(pick)?'擦掉':'画上'}</button>
    </div>}
    <span data-paper-nav>现在有 {cols*rows} 块</span>
  </div>;
}
