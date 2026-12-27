/**
 * 把两人的位置标在同一条等分路线上，起点分别在两头。每一行只多走一个时段。
 * 答卷留着题图给的第一行，后面的行只画孩子亲手标的位置。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { atTime, travel, tripInk, tripTicks, roadX, roadY, type Meeting, type Trip } from '../../schema/book-math-meeting.ts';
import { DotBoard } from './book-math-points.tsx';

const ink='#193f50',blue='#1465b2',amber='#a45219';
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
function Road({t,y,a,b,name,at}:{t:Meeting;y:number;a:number;b:number;name:string;at?:number}){
  const x=(n:number)=>roadX(t.parts,n);
  return <g textAnchor="middle">
    <text x="400" y={y-33} fontSize="23" fill={ink}>{name}</text>
    <path d={'M76 '+y+'H724'} stroke="#80a9b7" strokeWidth="4" fill="none"/>
    {Array.from({length:t.parts+1},(_,i)=>
      <path key={i} d={'M'+x(i)+' '+(y-12)+'v23'} stroke={ink} strokeWidth="2.2" fill="none"/>)}
    <path d={'M76 '+y+'H'+x(a)} stroke={blue} strokeWidth="8" fill="none"/>
    <path d={'M724 '+y+'H'+x(b)} stroke={amber} strokeWidth="8" fill="none"/>
    {[[x(a),-1],[x(b),1]].map(([u,v],i)=>{
      const color=i?amber:blue;
      return <g key={i}>
        <path d={'M'+(u-12)+' '+(y+v*29)+'h24L'+u+' '+(y+v*7)+'Z'} fill={color}/>
        <circle cx={u} cy={y} r={at===i?10:6} fill="white" stroke={color} strokeWidth="4"/>
      </g>;
    })}
    <text x="34" y={y+9} fill={blue} fontSize="25">王</text>
    <text x="767" y={y+9} fill={amber} fontSize="25">李</text>
  </g>;
}
export function MeetingPicture({tool:t,step,fraction}:{tool:Meeting;step:number;fraction:number}){
  const progress=step+fraction;
  if(t.mode==='已走') return <>
    <text x="400" y="56" textAnchor="middle" fontSize="30" fill={ink}>全程 {t.km} 千米</text>
    <path d="M76 96V82H724V96" fill="none" stroke={ink} strokeWidth="3"/>
    <Road t={t} y={178} a={t.left*clamp(progress-1)} b={t.parts-t.right*clamp(progress-2)} name={t.minutes+'分钟后'}/>
    <g fontSize="29" textAnchor="middle">
      {progress>=2 && <text x="196" y="270" fill={blue}>从左走了 {t.left} 份</text>}
      {progress>=3 && <text x="600" y="270" fill={amber}>从右走了 {t.right} 份</text>}
    </g>
  </>;
  const {count}=travel(t);
  return <>{Array.from({length:count},(_,i)=>{
    if(i>0 && step<(i-1)*2) return null;
    const p=atTime(t,i),f=progress-2*i+2;
    return <Road key={i} t={t} y={roadY(i)} a={p[0]+t.left*clamp(f)} b={p[1]-t.right*clamp(f-1)}
      name={i?'又过了'+t.minutes*i+'分钟':'题图中的位置'}/>;
  })}</>;
}
export function TripPaper({id,tool:t,field,ink:strokes,disabled,onChange}:{
  id:string;tool:Meeting;field:Trip;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}){
  const ns=tripTicks(field,strokes)??[];
  const rows:Point[]=[atTime(t,1)];
  for(let i=0;i+1<ns.length;i+=2) rows.push([ns[i],ns[i+1]]);
  const last=rows.at(-1)!, next=ns.length%2;
  const done=last[0]>=last[1] || rows.length>t.parts;
  const add=(n:number)=>{if(!done&&!disabled)onChange(tripInk([...ns,n]));};
  const name=(k:number)=>k?'再过'+k*t.minutes+'分钟':'已经走了'+t.minutes+'分钟';
  return <div className="bk-net-paper" data-paper-cell={id}>
    {rows.map(([a,b],i)=><svg key={i} viewBox="0 0 800 122" role="img" aria-label={name(i)} style={{touchAction:'pan-y'}}>
      <Road t={t} y={77} a={a} b={b} name={name(i)}/>
    </svg>)}
    {!done && <DotBoard label={name(rows.length)} height={128} radius={40}
      points={Array.from({length:t.parts+1},(_,i)=>[roadX(t.parts,i),78])}
      disabled={disabled} name={i=>i?'从左起第'+i+'格末':'最左端'} select={add} join={(_,i)=>add(i)}>
      <Road t={t} y={78} name={name(rows.length)} at={next} a={next?ns.at(-1)!:last[0]} b={last[1]}/>
    </DotBoard>}
    <div data-paper-nav="" className="bk-math-options">
      <span>{done?'从题图开始，数一数又走了几个时段':'在最后一行标出'+(next?'李':'王')+'叔叔的新位置'}</span>
      <button type="button" disabled={disabled || !ns.length} onClick={()=>onChange(tripInk(ns.slice(0,-1)))}>退一步</button>
      <button type="button" disabled={disabled || !ns.length} onClick={()=>onChange([])}>重画</button>
    </div>
  </div>;
}
