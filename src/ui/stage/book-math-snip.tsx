/**
 * 把一张纸沿指定的两点剪开，点其中一块留下。没选之前两块都能点，
 * 作答时不替孩子数角。切口、保留的形状和手写的个数可以逐一回看。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { cutInk, dividePaper, readCut, rim, sampleCut, slidePiece, square, type Snip } from '../../schema/book-math-snip.ts';
import { DotBoard } from './book-math-points.tsx';

const amber='#9f5322', teal='#077869', blue='#1164a3';
const pairs=(points:Point[])=>points.map(p=>p.join(',')).join(' ');
function Sheet({points,second=false}:{points:Point[];second?:boolean}){
  return <polygon points={pairs(points)} stroke={second?teal:amber} fill={second?'#cff1e9':'#fff0bf'}
    strokeWidth="4" strokeLinejoin="round"/>;
}
function Notch({point:[x,y],on}:{point:Point;on:boolean}){
  return <circle cx={x} cy={y} r={on?12:8} fill={on?blue:'#fff'} stroke={blue} strokeWidth="4"/>;
}
export function SnipPicture({tool,step,fraction}:{tool:Snip;step:number;fraction:number}){
  const {a,b,kept,parts,shift}=sampleCut(tool);
  const [x,y]=rim[a],[u,v]=rim[b];
  if(!step) return <>
    <Sheet points={square}/>
    <path d={'M'+x+' '+y+'L'+u+' '+v} stroke={amber} strokeWidth="3" strokeDasharray="8 7" fill="none"/>
    <path d={'M'+x+' '+y+'L'+(x+(u-x)*fraction)+' '+(y+(v-y)*fraction)} stroke={blue} strokeWidth="6" fill="none"/>
    <Notch point={rim[a]} on={fraction>0}/><Notch point={rim[b]} on={fraction>=1}/>
  </>;
  if(step===1) return <>
    <g opacity={1-fraction}><Sheet points={slidePiece(parts[0],shift[0])}/></g>
    <Sheet points={slidePiece(kept,shift[1],1-fraction)} second/>
  </>;
  return <>
    <Sheet points={kept} second/>
    {kept.map(([x,y],i)=>i<(step>2?kept.length:Math.floor(fraction*kept.length)) &&
      <g key={i} transform={'translate('+x+','+y+')'}>
        <circle r="19" fill={teal}/><text y="9" fontSize="26" fill="#fff" textAnchor="middle">{i+1}</text>
      </g>)}
  </>;
}

export function CutPaper({id,disabled,ink,onChange}:{id:string;disabled:boolean;ink:Point[][];onChange(ink:Point[][]):void}){
  const state=readCut(ink),a=state?.a,cut=state?.cut,side=state?.side;
  function join(i:number,j:number) {
    if(disabled) return;
    onChange(cutInk(dividePaper(i,j)?[i,j]:[j]));
  }
  const done=cut && side!==undefined;
  return <div className="bk-net-paper">
    {cut ? <svg className="bk-dot-board" data-paper-cell={id} viewBox="0 0 800 340" role="group" aria-label="剪开的两块纸">
      {done ? <Sheet points={cut.parts[side]} second/> : cut.parts.map((p,i)=>{
        const keep=()=>{if(!disabled) onChange(cutInk([state.a,state.b,i]));};
        return <polygon key={i} points={pairs(slidePiece(p,cut.shift[i]))} fill={i?'#cff1e9':'#fff0bf'} stroke={i?teal:amber}
          strokeWidth="4" strokeLinejoin="round" data-piece={i} role="button" aria-disabled={disabled}
          aria-label={i?'留下绿色的纸':'留下黄色的纸'} tabIndex={disabled?-1:0} onClick={keep}
          onKeyDown={e=>{if(e.key===' ' || e.key==='Enter'){e.preventDefault();keep();}}}/>;
      })}
    </svg> : <DotBoard id={id} label="剪出一个角" points={rim} name={i=>'纸边第'+(i+1)+'个点'}
      disabled={disabled} radius={50} join={join} select={i=>{
        if(a!==undefined && i!==a) join(a,i);
        else onChange(i===a?[]:cutInk([i]));
      }}>
      <Sheet points={square}/>
      {rim.map((p,i)=><Notch key={i} point={p} on={a===i}/>)}
    </DotBoard>}
    <div className="bk-math-options" data-paper-nav="">
      <span>{done?'沿着留下的纸数一数':cut?'点要留下的那块纸':a===undefined?'点两处或拖过纸面剪开':'点另一条边上的点'}</span>
      {done && <button type="button" disabled={disabled} onClick={()=>onChange(ink.slice(0,2))}>重新选</button>}
      <button type="button" disabled={disabled||!ink.length} onClick={()=>onChange([])}>重剪</button>
    </div>
  </div>;
}
