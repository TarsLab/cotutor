/**
 * 展开图沿公共边转动，纸面标签始终正对读者。四个面相接时不撕开纸来冒充折叠。
 * 答卷把平面上的五个标注存下来，临时试折的角度和键盘不进入交卷图。
 */
import { useState } from 'react';
import { corners, faceNames, faceMarks, foldStatus, foldView, putFace, sheets, type Fold } from '../../schema/book-math-fold.ts';
import { dot, type Vec } from '../../schema/book-math-space.ts';
import type { BookInk } from '../../schema/index.ts';

const green = '#0e726b', ink = '#184a61', orange = '#ad5723';
const faceColor = ['#c3ede4','#ffe1c1','#c3ede4','#ffe1c1','#d7e6ff','#d7e6ff'];
const path = (a:Vec,b:Vec)=>'M'+a[0]+' '+a[1]+'L'+b[0]+' '+b[1];
type Motion = { tool:Fold; close:number; turn:number; check?:boolean; labels?:string[]; opened?:number };
type Marking = { selected:number; choose(n:number):void; disabled:boolean };

function Model({tool, close, turn, check, labels, opened=0, marking}:Motion & {marking?:Marking}) {
  const status=foldStatus(tool), joint=status.issue==='corner';
  const tilt=joint ? 0 : close;
  const faces=sheets(tool,tilt,opened);
  const f=faces.find(p=>tool.rows[p.y][p.x]==='F')!.cell;
  const {project,z}=foldView(faces,tilt,turn,status.issue==='overlap');
  const hub=status.hub!==undefined ? faces[status.hub] : undefined;
  const visible=faces.map(p=>({
    p, v:corners(p).map(project), mid:project(p.origin),
  })).sort((a,b)=>a.mid[2]-b.mid[2]);
  return <g textAnchor="middle">
    {visible.map(({p,v,mid:[x,y]},i)=>{
      const slot=p.cell - Number(p.cell>f), fixed=p.cell===f;
      const label=fixed ? '前' : labels?.[slot];
      const active=!fixed && marking && slot===marking.selected && !marking.disabled;
      const blocked=check && (joint && hub ? p.x>=hub.x && p.x<=hub.x+1 && p.y>=hub.y && p.y<=hub.y+1 :
        status.issue==='overlap' && status.overlap.includes(p.cell));
      const light=dot(p.n,z);
      // 两片重合的纸共用一个标签，画在最后覆盖这一面的纸上。
      const shared=blocked && status.issue==='overlap' && tilt>.99 && light>.18 &&
        !visible.slice(i+1).some(({p:q})=>status.labels[q.cell]===status.labels[p.cell]);
      const fill=blocked ? '#ffce9d' : active ? '#fff1cc' : label ? faceColor[faceNames.indexOf(label)] : '#ecf6f4';
      const color=active || blocked ? orange : fixed ? green : '#457993';
      const d='M'+v.map(([x,y])=>x+' '+y).join('L')+'Z';
      const small=Math.min(...[v[0],v[2]].map(a=>Math.hypot(a[0]-v[1][0],a[1]-v[1][1])));
      const select=marking&&!fixed&&!marking.disabled ? ()=>marking.choose(slot) : undefined;
      return <g key={p.cell} data-face={p.cell} data-face-slot={!fixed&&marking ? slot : undefined}
        role={select ? 'button':undefined} aria-pressed={select ? !!active : undefined} tabIndex={select?0:undefined}
        aria-label={select?'第'+(slot+1)+'处，'+(label||'未标'):undefined}
        onClick={select} onKeyDown={select?e=>{if(e.key==='Enter'||e.key===' ') {e.preventDefault();select();}}:undefined}>
        <path d={d} fill={fill} stroke={color} strokeLinejoin="round" strokeWidth={active?5:2.4}/>
        {light<.98 && <path d={d} fill="#22465d" opacity={.14*(1-Math.abs(light))} stroke="none"/>}
        {check && tool.opened!==undefined && [[0,-1],[1,0],[0,1],[-1,0]].map(([dx,dy],j)=>{
          if (faces.some(q=>q.x===p.x+dx && q.y===p.y+dy)) return null;
          return <path key={j} d={path(v[j],v[(j+1)%4])} fill="none" stroke={orange} strokeWidth="4" strokeDasharray="8 5"/>;
        })}
        {shared && small>28 &&
          <text x={x} y={y+7} fill="#7f3513" fontSize={Math.min(23,small*.3)}>两片</text>}
        {label && !shared && light>.2 && small>20 && <text x={x} y={y+Math.min(11,small*.16)}
          fill={ink} fontSize={Math.min(40,small*.48)}>{label}</text>}
        {active && <path d={path(v[0],v[1])} stroke={orange} fill="none" strokeWidth="6"/>}
      </g>;
    })}
    {check && tool.opened!==undefined && close<.2 && faces.flatMap((a,i)=>faces.slice(i+1).filter(b=>
      Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1).map(b=>[a,b])).map(([a,b],i)=>{
        const v=corners(a).map(project), j=a.y===b.y ? 1 : 2, k=j+1;
        const x=(v[j][0]+v[k][0])/2, y=(v[j][1]+v[k][1])/2;
        return <g key={i}>
          <circle cx={x} cy={y} r="14" fill={green}/>
          <text x={x} y={y+7} fontSize="20" fill="#fff">{i+1}</text>
        </g>;
      })}
    {check && joint && hub && (()=> {
      const [x,y]=project(corners(hub)[2]);
      return <circle cx={x} cy={y} r="12" fill="#f58d40" stroke={orange} strokeWidth="3"/>;
    })()}
  </g>;
}

function title(text:string) {
  return <text x="400" y="36" fill={green} textAnchor="middle" fontSize="28">{text}</text>;
}
export function FoldPicture({tool,step,fraction}:{tool:Fold; step:number; fraction:number}) {
  const status=foldStatus(tool);
  if (status.issue==='corner') return <>
    {title(step ? '有几片在一个点相遇' : '先固定一个面')}
    <Model tool={tool} close={0} turn={0} check={step>0}/>
    <text x="400" y="318" fill={orange} fontSize="27">{step>1 ? '盒子一个顶点只会有三个面' : '找一找公共顶点'}</text>
  </>;
  const first=step>1 ? 1 : step===1 ? fraction : 0;
  const last=step>3 ? 1 : step===3 ? fraction : 0;
  const open=tool.opened!==undefined;
  const close=open ? 1-first+last : first-last;
  const turn=step>2 ? 1 : step===2 ? fraction : 0;
  const check=step>=2 || step===1 && status.issue==='overlap';
  const labels=!status.issue && step>2 ? [...status.answer] : undefined;
  const lead=open ? ['没有开口','一端已打开','两端已打开'][tool.opened!] : '先固定一个面';
  const info=open ? ['沿剪口摊开','五条折痕把六个面连起来','再围回去看看','按原来的盒子数一数'] :
    ['顺着折痕围拢',status.issue ? '看看橙色的两片' : '转到另一面看看','沿原路摊开',status.issue ? '两片到了同一面' : '相对的两个面同色'];
  return <>
    {title(!step ? lead : info[step-1])}
    <Model {...{tool,close,check,labels,turn:open ? 0 : turn,opened:tool.opened}}/>
    <path d="M154 307H646" stroke="#bbd8d1" strokeLinecap="round" strokeWidth="10"/>
    <path d={'M154 307H'+(154+492*close)} stroke={green} strokeWidth="10" strokeLinecap="round"/>
    <circle cx={154+492*close} cy="307" r="15" fill="#f6b34f" stroke="#875024" strokeWidth="2"/>
    <text x="86" y="316" fill={ink} fontSize="25">摊平</text><text x="711" y="316" fill={ink} fontSize="25">围起</text>
  </>;
}

type Ink = BookInk['ink'];
interface Paper {
  tool:Fold; id?:string; ink:Ink; disabled:boolean; onChange(ink:Ink):void;
}
export function FoldPaper({tool,id,ink,disabled,onChange}:Paper) {
  const [selected, choose]=useState(0);
  const [angle, rotate]=useState(0);
  const [look, turn]=useState(0);
  const [trying, toggle]=useState(false);
  const marks=faceMarks(ink)??Array<number>(5).fill(0);
  const labels=id ? marks.map(v=>v?faceNames[v]:'') : undefined;
  const check=angle===100 || angle>0 && foldStatus(tool).issue==='overlap';
  const assign=(n:number)=>{
    if (disabled) return;
    const value=putFace(ink,selected,n===marks[selected] ? 0 : n);
    onChange(value);
    const next=faceMarks(value)?.indexOf(0);
    if (next!==undefined && next>=0) choose(next);
  };
  return <div className="bk-fold-paper">
    <svg viewBox="0 40 800 250" data-paper-cell={id} role={id?'group':'img'} aria-label={id?'标出其余五个面':'展开图'}>
      <Model {...{tool,labels,close:0,turn:0,marking:id?{selected,choose,disabled}:undefined}}/>
    </svg>
    {id && <div className="bk-math-options" data-paper-nav>
      {faceNames.slice(1).map((name,i)=><button key={i} type="button" disabled={disabled}
        aria-pressed={marks[selected]===i+1} onClick={()=>assign(i+1)}>{name}</button>)}
      <button type="button" disabled={disabled||!marks[selected]} onClick={()=>assign(0)}>擦掉</button>
    </div>}
    <div className="bk-fold-try" data-paper-nav>
      <button type="button" aria-expanded={trying} onClick={()=>toggle(!trying)}>{trying?'收起试折':'动手试折'}</button>
      {trying && <>
        <svg viewBox="0 40 800 250" role="img" aria-label="试折时的纸盒">
          <Model {...{tool,labels,close:angle/100,turn:look/180,check,opened:tool.opened}}/>
        </svg>
        <label>摊平<input type="range" min={0} max={100} aria-label="试折" value={angle} onChange={e=>rotate(+e.currentTarget.value)}/>围起</label>
        <label>转一转<input type="range" min={0} max={360} aria-label="转一转" value={look} onChange={e=>turn(+e.currentTarget.value)}/></label>
      </>}
    </div>
  </div>;
}
