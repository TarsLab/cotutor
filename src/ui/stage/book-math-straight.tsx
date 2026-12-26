/**
 * 经过两个点的作图。跟学把连结和继续延伸拆成不同动作。答卷让孩子自己决定哪头延伸，
 * 只有完成一条线才保存，点另一个位置开始重画时可以退回上一次作图。
 */
import { useState } from 'react';
import { along, beyond, between, lineDots, lineTypes, readTrace, traceInk, type Straight, type LineType } from '../../schema/book-math-straight.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { DotBoard } from './book-math-points.tsx';

const green='#047464',blue='#1c639f',ink='#193f50',orange='#ad4a15';
function Stretch({a,b,t,color}:{a:Point;b:Point;t:number;color:string}) {
  if (t<=0) return null;
  const end=along(b,beyond(a,b),t);
  const length=between(b,end);
  if(length<1) return null;
  const [x,y]=end, [u,v]=along(end,b,Math.min(17/length,1));
  const dx=(x-u)*.55,dy=(y-v)*.55;
  const line='M'+b.join(' ')+'L'+end.join(' ')+'M'+[u-dy,v+dx].join(' ')+'L'+end.join(' ')+'L'+[u+dy,v-dx].join(' ');
  return <path d={line} fill="none" strokeWidth="5" stroke={color} strokeLinecap="round" strokeLinejoin="round"/>;
}
function Line({a,b,mode,progress=4,color=blue}:{a:Point;b:Point;mode:LineType;progress?:number;color?:string}) {
  const f=(i:number)=>Math.max(0,Math.min(1,progress-i));
  if (progress<=1) return null;
  return <>
    <path d={'M'+a.join(' ')+'L'+along(a,b,f(1)).join(' ')} stroke={color} strokeWidth="6" strokeLinecap="round"/>
    {mode!=='线段' && <Stretch a={a} b={b} color={color} t={f(2)}/>}
    {mode==='直线' && <Stretch a={b} b={a} color={color} t={f(3)}/>}
  </>;
}

function Names({tool,from,to,mode,active}:{tool:Straight;from?:Point;to?:Point;mode?:LineType;active?:number}) {
  return <g textAnchor="middle">{tool.points.map((p,i)=>{
    const [x,y]=p, lit=active===i, end=mode && (from===p && mode!=='直线'||to===p && mode==='线段');
    // 字母优先朝点群外排。斜线从字母旁经过时，改放在离线较远的一侧。
    const vertical=from && to && Math.abs(to[0]-from[0])<Math.abs(to[1]-from[1]);
    const onAxis=vertical ? 0 : 1;
    const gap=(side:number)=>{
      const label:Point=[x,y];
      label[onAxis]+=side*35;
      const away=Math.min(...tool.points.filter(q=>q!==p).map(q=>between(label,q)));
      if(!from || !to) return away;
      const line=Math.abs((from[0]-to[0])*(label[1]-to[1])-(from[1]-to[1])*(label[0]-to[0]))/between(from,to);
      return Math.min(away,Math.abs(line));
    };
    const side=gap(1)>gap(-1)+1 ? 1 : -1;
    return <g key={i}>
      {lit && <circle cx={x} cy={y} r="22" stroke={orange} strokeWidth="3" fill="#fff4d9"/>}
      <circle cx={x} cy={y} r={lit || end ? 9 : 6} fill={end ? orange : ink}/>
      <text x={x+(vertical?side*35:0)} y={y+11+(vertical?0:side*35)} fontSize="31" fontStyle="italic" fill={ink}>{tool.letters[i]}</text>
    </g>;
  })}</g>;
}

export function StraightPicture({tool,step,fraction}:{tool:Straight;step:number;fraction:number}){
  const [a,b]=lineDots(tool), progress=step+fraction;
  const last=lineTypes.indexOf(tool.mode)+2;
  return <>
    <Line mode={tool.mode} a={a} b={b} progress={progress} color={green}/>
    <Names tool={tool} from={a} to={b} active={!step ? tool.letters.indexOf(tool.through[0]) : undefined}
      mode={progress>=last ? tool.mode : undefined}/>
    {step>=last && <text x="400" y="322" textAnchor="middle" fill={green} fontSize="27">
      {{线段:'两端都有端点',射线:'从一点出发，向一端无限延伸',直线:'两端都可以无限延伸'}[tool.mode]}</text>}
  </>;
}

export function TracePaper({id,tool,ink,disabled,onChange}:{
  id:string;tool:Straight;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}) {
  const current=readTrace(tool.letters,ink);
  const [first,start]=useState<number>();
  const [kind,choose]=useState<LineType>();
  const mode=kind??current?.mode??'线段';
  const [a,b]=current?.indices.map(i=>tool.points[i])??[];
  const join=(i:number,j:number)=>{
    if(disabled) return;
    onChange(traceInk(mode,[i,j])); choose(undefined); start(undefined);
  };
  const select=(i:number)=>first===undefined ? start(i) : first===i ? start(undefined) : join(first,i);
  return <div className="bk-net-paper">
    <div className="bk-math-options" data-paper-nav="">
      {lineTypes.map(s=><button type="button" key={s} aria-pressed={mode===s} disabled={disabled}
        onClick={()=>current ? onChange(traceInk(s,current.indices)) : choose(s)}>{s}</button>)}
      <button type="button" disabled={disabled||(!current && first===undefined)}
        onClick={()=>{start(undefined);onChange([]);choose(mode);}}>重画</button>
    </div>
    <DotBoard id={id} points={tool.points} disabled={disabled} name={i=>tool.letters[i]} label="在点图上画线" select={select} join={join}>
      {current && <Line a={a} b={b} mode={current.mode}/>}
      <Names tool={tool} active={first} from={a} to={b} mode={current?.mode}/>
    </DotBoard>
    <div data-paper-nav="" className="bk-math-options">{first===undefined?'先选线的种类，再依次点两个点，或从一点拖到另一点':'已选'+tool.letters[first]+'，再选第二点'}</div>
  </div>;
}
