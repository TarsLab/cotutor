/** 两条路共用时间轴。跟学逐步推进，孩子可以把时间往回拨，独立作答时不标途中计算值。 */
import type {BookInk} from '../../schema/index.ts';
import {paceModel,paceX,walkPositions,type Pace} from '../../schema/book-math-pace.ts';
import './book-math-pace.css';

function Roads({tool,minute,zoom=false,answer=false,compact=false}:{tool:Pace;minute:number;zoom?:boolean;answer?:boolean;compact?:boolean}) {
  const {until,speeds}=paceModel(tool);
  const rows=walkPositions(tool,minute,zoom);
  return <g fill="#203f50" textAnchor="middle">
    <path d="M132 58V213" stroke="#52717c" strokeWidth="3" strokeDasharray="4 6"/>
    {rows.map(({x,y,finish,name,minutes,metres,arrived},i)=>{
      const color=i?'#ab521b':'#037467';
      return <g key={i} transform={compact?`translate(0 ${8+i*30})`:undefined}>
        <text x="60" y={y+10} fontSize={name.length>2?36:compact?48:36}>{name}</text>
        <text x="400" y={y-31} fontSize={compact?46:32}>{zoom?(answer?speeds[i]+'米/分':'1分钟'):minutes+'分钟走 '+metres+'米'}</text>
        <path d={'M132 '+y+'H692'} strokeWidth="4" stroke="#c2d0d5" strokeDasharray="7 7"/>
        <path d={'M132 '+y+'H'+finish} strokeWidth="13" stroke="#d1e0e3" strokeLinecap="round"/>
        <path d={'M132 '+y+'H'+x} strokeWidth="13" stroke={color} strokeLinecap="round"/>
        <path d={'M'+finish+' '+(y-25)+'v50'} strokeWidth="5" stroke={color}/>
        {arrived&&!zoom&&<text x={Math.min(746,finish+49)} y={y+10} fontSize={compact?42:30} fill={color}>到</text>}
        <circle cx={x} cy={y} r="16" fill={color} stroke="#fff" strokeWidth="3"/>
      </g>;
    })}
    {compact?null:zoom?<text x="400" y="287" fontSize="32">只看第 1 分钟</text>:<>
      <path d="M132 278H692" stroke="#608391" strokeWidth="4"/>
      {Array.from({length:until+1},(_,i)=><g key={i}>
        <path d={'M'+paceX(i,until)+' 267v22'} stroke="#536f73" strokeWidth="3"/>
        {(until<12||i%2===0||i===until)&&<text x={paceX(i,until)} y="325" fontSize={until>12?24:28}>{i}</text>}
      </g>)}
      <text x="749" y="292" fontSize="29">分</text>
      <circle cx={paceX(minute,until)} cy="278" r="16" fill="#384579"/>
    </>}
  </g>;
}

export function PacePicture({tool,step,fraction}:{tool:Pace;step:number;fraction:number}) {
  const {until,first,compare}=paceModel(tool);
  const minute=step===0?0:step===1?first*fraction:step===2?first+(until-first)*fraction:until;
  const done=step+Number(fraction>=1);
  return <Roads tool={tool} minute={minute} zoom={compare==='每分钟'&&done>=4} answer={done>=5}/>;
}
type Ink=BookInk['ink'];
export function PaceLab({tool,disabled,ink,onChange}:{tool:Pace;disabled:boolean;ink:Ink;onChange(ink:Ink):void}) {
  const {until}=paceModel(tool);
  const at=ink[0]?.[0]?.[0]??0;
  const minute=Number.isInteger(at)&&at>=0&&at<=until?at:0;
  const move=(n:number)=>onChange(n?[[[n,1]]]:[]);
  return <div className="bk-pace" data-paper-nav>
    <small>按平均速度同时出发，走完就停。</small>
    <svg viewBox="0 0 800 268" aria-label="两人走过的路程和用时"><Roads tool={tool} minute={minute} compact/></svg>
    <div>
      <button type="button" disabled={disabled||!minute} aria-label="退一分钟" onClick={()=>move(minute-1)}>−</button>
      <input type="range" aria-label="经过的分钟数" min={0} max={until} value={minute} disabled={disabled}
        onChange={e=>move(e.currentTarget.valueAsNumber)}/>
      <button type="button" disabled={disabled||minute===until} aria-label="走一分钟" onClick={()=>move(minute+1)}>＋</button>
      <output>{minute} 分</output>
    </div>
  </div>;
}
