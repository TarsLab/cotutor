/** 钟面与时间带相连。答卷空钟只标当前试拨的读数，作息草稿只留在当前讲解。 */
import { useState } from 'react';
import { clockCenter,clockPeriod,clockProgress,clockText,dayX,dayY,handPoints,timeLength,type DayClock } from '../../schema/book-math-day-clock.ts';
import { handEnd } from '../../schema/book-math-turn-series.ts';
import './book-math-day-clock.css';
const ink='#173e52',red='#bb4926',green='#086d63',blue='#266395';
function Face({m}:{m:number}){
  const {hour,minute}=handPoints(m),[cx,cy]=clockCenter;
  return <g textAnchor="middle">
    <circle cx={cx} cy={cy} r="106" stroke={green} strokeWidth="5" fill="#fffefa"/>
    {Array.from({length:60},(_,i)=>{
      const [x,y]=handEnd(i*6,101,clockCenter);
      return <circle key={i} cx={x} cy={y} r={i%5?1.2:2.8} fill={ink}/>;
    })}
    {Array.from({length:12},(_,i)=>{
      const [x,y]=handEnd(i*30,85,clockCenter);
      return <text key={i} x={x} y={y+8} fontSize="24" fill={ink}>{i||12}</text>;
    })}
    <path d={'M'+cx+' '+cy+'L'+minute.join(' ')} fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round"/>
    <path d={'M'+cx+' '+cy+'L'+hour.join(' ')} fill="none" stroke={red} strokeWidth="10" strokeLinecap="round"/>
    <circle cx={cx} cy={cy} r="7" fill={ink}/>
  </g>;
}
function Band({minute,spans}:{minute:number;spans:{from:number;now:number}[]}){
  const c=dayX(minute);
  return <g textAnchor="middle">
    <path d="M64 254H400" stroke="#f9dc97" strokeWidth="27"/>
    <path d="M400 254H736" stroke="#acdfdc" strokeWidth="27"/>
    {spans.map(({from,now},i)=><path key={i} d={'M'+dayX(from)+' 254H'+dayX(now)} stroke={i?blue:green} strokeWidth="19"/>)}
    {Array.from({length:25},(_,i)=>{
      const x=dayX(60*i);
      return <g key={i}>
        <path d={'M'+x+' 268v'+(i%3?6:12)} stroke={ink} strokeWidth={i%3?2:3}/>
        {i%3===0&&<text x={x} y="310" fill={ink} fontSize="32">{i}</text>}
      </g>;
    })}
    <text x="775" y="310" fill={ink} fontSize="26">时</text>
    <path d={'M'+(c-11)+' 226h22L'+c+' '+(dayY-4)+'Z'} fill={red}/>
    <circle cx={c} cy={dayY} r="8" fill={red} stroke="white" strokeWidth="2"/>
  </g>;
}

export function DayClockPicture({tool:t,step,fraction}:{tool:DayClock;step:number;fraction:number}){
  const s=step+fraction,{tracks,position,minute}=clockProgress(t,s),v=t.view;
  const read=v.mode==='read',done=s>=tracks.length+2;
  const digital=clockText(minute),ordinary=clockPeriod(minute)+' '+clockText(minute,true);
  const text=read&&v.to==='24时'?ordinary:digital;
  const duration=tracks.reduce((sum,r)=>sum+r.now-r.from,0);
  const result=read?v.to==='24时'?digital:ordinary:'经过 '+timeLength(duration);
  return <g textAnchor="middle">
    <Face m={minute}/>
    <text x="533" y="75" fontSize="49" fill={ink}>{text}</text>
    <rect x="331" y="101" width="404" height="79" rx="17" fill="#eaf4f1"/>
    <text x="533" y="154" fontSize="39" fill={green}>{done?result:read?v.to==='24时'?'24时计时法 ？':'普通计时法 ？':'经过多久 ？'}</text>
    {read&&s>=2&&<text x="533" y="218" fontSize="27" fill={blue}>{minute===720?'正午':minute===1440?'次日 0 时':
      minute>720?'正午以后':'正午以前'}</text>}
    <Band minute={position} spans={tracks}/>
  </g>;
}

// 刻度条每五分钟一步，细调按钮能停在每一分钟。00:00 与 24:00 保留为不同的停点。
function SetTime({value,set,name}:{value:number;set(n:number):void;name:string}){
  return <div className="bk-dial-set">
    <button type="button" aria-label={name+'退一分钟'} disabled={value===0} onClick={()=>set(value-1)}>−</button>
    <input type="range" min="0" max="1440" step="1" value={value} aria-label={name} aria-valuetext={clockText(value)}
      onChange={e=>{const n=+e.currentTarget.value;set(Math.abs(value-n)===1?n:5*Math.round(n/5));}}/>
    <button type="button" aria-label={name+'进一分钟'} disabled={value===1440} onClick={()=>set(value+1)}>＋</button>
  </div>;
}
export function DayClockLab(){
  const [m,set]=useState(0);
  return <div data-paper-nav="" className="bk-day-clock">
    <svg viewBox="0 0 800 340" role="img" aria-label="空钟试拨">
      <Face m={m}/>
      <text x="533" y="92" textAnchor="middle" fill={ink} fontSize="62">{clockText(m)}</text>
      <text x="533" y="172" textAnchor="middle" fill={green} fontSize="34">0 时到 24 时</text>
      <Band minute={m} spans={[]}/>
    </svg>
    <SetTime value={m} set={set} name="试拨时刻"/>
    <div className="bk-dial-hour">
      <button type="button" onClick={()=>set(0)}>归零</button>
      <button type="button" onClick={()=>set(Math.max(0,m-60))}>退1小时</button>
      <button type="button" onClick={()=>set(Math.min(1440,m+60))}>进1小时</button>
    </div>
  </div>;
}

const activities=['起床','用餐','学习','运动','家务','阅读','休息','其他'];
type Row={activity:string;start:number;end:number};
export function DayPlanner(){
  const [rows,write]=useState<Row[]>([]);
  const [activity,choose]=useState(activities[0]),[start,begin]=useState(420),[end,finish]=useState(450);
  const prev=rows.at(-1)?.end??0;
  const canAdd=start>=prev&&end>start&&rows.length<4;
  return <div className="bk-planner">
    <label>活动
      <select value={activity} onChange={e=>choose(e.currentTarget.value)}>{activities.map(a=><option key={a}>{a}</option>)}</select>
    </label>
    <div>开始　{clockText(start)}</div>
    <SetTime name="开始" value={start} set={begin}/>
    <div>结束　{clockText(end)}</div>
    <SetTime name="结束" value={end} set={finish}/>
    <div aria-live="polite">{rows.length===4?'四行已经排好':start<prev?'下一段从 '+clockText(prev)+' 或更晚开始':
      end<=start?'把结束时刻拨到开始时刻之后':'时长　'+timeLength(end-start)}</div>
    <div className="bk-planner-actions">
      <button type="button" disabled={!canAdd} onClick={()=>{
        write([...rows,{activity,start,end}]);begin(end);finish(Math.min(1440,end+30));
      }}>记一行</button>
      <button type="button" disabled={!rows.length} onClick={()=>{
        const last=rows.at(-1)!;begin(last.start);finish(last.end);choose(last.activity);write(rows.slice(0,-1));
      }}>改上一行</button>
    </div>
    {rows.map(({activity,start,end},i)=><div key={i} className="bk-planner-row">
      <span>{clockText(start)}—{clockText(end)}</span><span>{activity}</span><span>{timeLength(end-start)}</span>
    </div>)}
    <div>在书上记下自己的安排。退出本讲后清空草稿。</div>
  </div>;
}
