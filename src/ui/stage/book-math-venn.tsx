/**
 * 先连起两列同名者，再把两份名单收成重叠的圈。成语题合并的是题给数量的点，
 * 全部包含时内圈落在大圈里面。独立摆名字时，圈里只出现孩子已经放过的姓名。
 */
import { useState } from 'react';
import { byRegion,memberPlaces,moveMember,vennMoves,type Members,type Venn } from '../../schema/book-math-venn.ts';
import { along } from '../../schema/book-math-straight.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { MathTrial } from './book-math-trial.tsx';
import './book-math-venn.css';

const blue='#1367a6',jade='#087464',warm='#a54314',ink='#183c51';
const tones=[blue,warm,jade];
const cap=(v:number)=>Math.min(1,Math.max(0,v));
const coords=(i:number,n:number,cx:number,pitch:number,columns=2,dy=38):Point=>{
  const cols=Math.min(columns,n),rows=Math.ceil(n/cols),row=Math.floor(i/cols);
  const filled=Math.min(cols,n-row*cols);
  return [cx+(i%cols-(filled-1)/2)*pitch,176+(row-(rows-1)/2)*dy];
};
function label(x:number,y:number,title:string,color=ink,size=25){
  return <text x={x} y={y+size*.35} textAnchor="middle" fontSize={size} fill={color}>{title}</text>;
}
export function VennFrame({a,b,apart=false}:{a:string;b:string;apart?:boolean}){
  return <>
    <rect x="26" y="53" width={apart?343:505} height="248" rx="105" fill="#ddedfc" stroke={blue} strokeWidth="3"/>
    <rect x={apart?431:269} y="53" width={apart?343:505} height="248" rx="105" fill="#61c7ac38" stroke={jade} strokeWidth="3"/>
    {label(apart?198:154,25,a,blue)}{label(apart?602:646,25,b,jade)}
  </>;
}
export function VennLabels({groups,a,b,apart=false}:{groups:string[][];a:string;b:string;apart?:boolean}){
  return <>
    <VennFrame a={a} b={b} apart={apart}/>
    {groups.map((g,k)=>g.map((name,i)=>{
      const [x,y]=coords(i,g.length,apart?(k?602:198):[152,400,648][k],95,2,g.length>8?31:39);
      return <g key={k+'-'+i}>{label(x,y,name,tones[k],25)}</g>;
    }))}
  </>;
}
function LinkNames({t,d,s}:{t:Venn;d:Extract<Venn['data'],{mode:'名单'}>;s:number}){
  const sides=[d.left,d.right],groups=byRegion(d),split=!groups[1].length;
  const origin=(k:number,i:number):Point=>[k?580:220,178+(i-(sides[k].length-1)/2)*40];
  const shift=cap(s-3);
  return <>
    {shift>0&&<g opacity={shift}><VennFrame a={t.a} b={t.b} apart={split}/></g>}
    {shift<1&&<g opacity={1-shift}>
      {label(220,25,t.a,blue)}{label(580,25,t.b,jade)}
      {s<2.25&&label(400,163,'比一比',ink,23)}
      {groups[1].map(name=>{
        const p=origin(0,d.left.indexOf(name)),q=origin(1,d.right.indexOf(name));
        const start:Point=[p[0]+53,p[1]],end:Point=[q[0]-53,q[1]];
        return s>2&&<path key={name} d={'M'+start.join(' ')+'L'+along(start,end,cap(s-2)).join(' ')}
          stroke={warm} strokeWidth="3" fill="none"/>;
      })}
    </g>}
    {sides.map((row,k)=>row.map((name,i)=>{
      const group=groups.findIndex(g=>g.includes(name));
      if(k&&group===1&&shift===1)return null;
      const dest=coords(groups[group].indexOf(name),groups[group].length,split?(k?602:198):[152,400,648][group],95,2,39);
      const [x,y]=along(origin(k,i),dest,shift);
      return <g key={k+'-'+name}>
        {k<=s&&s<k+1&&i<=(s-k)*row.length&&<rect x={x-54} y={y-18} width="108" height="36" rx="7" fill="#ffebaf"/>}
        {label(x,y,name,s<2.2?(k?jade:blue):tones[group])}
      </g>;
    }))}
    {s>=4&&label(400,319,split?'两份名单里没有相同的人':'中间的人，两项都获奖',warm,21)}
  </>;
}
function Counts({t,d,s}:{t:Venn;d:Extract<Venn['data'],{mode:'个数'}>;s:number}){
  const {left,right,both}=d,v=cap(s-2),inside=right===both,identical=inside&&left===right;
  const counts=[left-both,both,right-both];
  const from=(n:number,x:number,i:number)=>coords(i,n,x,44,Math.min(4,Math.ceil(Math.sqrt(n))),42);
  return <>
    {v<1&&<g opacity={1-v}><VennFrame a={t.a+' '+left+'个'} b={t.b+' '+right+'个'} apart/></g>}
    {v>0&&<g opacity={v}>
      {inside?<><rect x="40" y="52" width="720" height="246" rx="110" fill="#e0effa" stroke={blue} strokeWidth="4"/>
        <rect x={identical?47:406} y={identical?59:71} width={identical?706:328} height={identical?232:208} rx="98"
          fill="#cef1df" stroke={jade} strokeWidth="3"/>
        {label(215,25,t.a+' '+left+'个',blue)}{label(570,25,t.b+' '+right+'个',jade)}
      </>:<VennFrame a={t.a+' '+left+'个'} b={t.b+' '+right+'个'}/>}
    </g>}
    {[left,right].flatMap((n,k)=>Array.from({length:n},(_,i)=>{
      const hit=i<both,g=hit?1:k?2:0;
      if(k&&hit&&v===1)return null;
      const dest=coords(hit?i:i-both,counts[g],inside?(identical?400:g?570:221):[152,400,648][g],40,4,40);
      const [x,y]=along(from(n,k?602:198,i),dest,v);
      return <circle key={k+'-'+i} cx={x} cy={y} r="13" fill={hit&&s>=1.45?warm:k?jade:blue} stroke="white" strokeWidth="2"/>;
    }))}
    {s>=1.45&&label(400,319,'橙色的点表示相同的成语',warm,21)}
  </>;
}
export function VennPicture({tool:t,step,fraction}:{tool:Venn;step:number;fraction:number}){
  const d=t.data,s=step+fraction;
  return d.mode==='名单'?<LinkNames t={t} d={d} s={s}/>:<Counts t={t} d={d} s={s}/>;
}
export function VennLab({tool}:{tool:Venn}){
  return <MathTrial label={tool.a+'和'+tool.b} moves={vennMoves(tool).map(m=>m[1])}>
    {(step,fraction)=><VennPicture tool={tool} step={step} fraction={fraction}/>}
  </MathTrial>;
}
export function MembersPaper({blank,id,ink,disabled,onChange,tool:t}:{blank:Members;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void;tool:Venn}){
  const [place,select]=useState(0);
  const groups=memberPlaces(blank,ink)??[[],[],[]];
  const labels=['只在'+t.a,'两项都有','只在'+t.b];
  return <div className="bk-venn">
    <div data-paper-nav="">
      <p>先选放在哪儿，再点姓名。同一个人只放一回。换位置再点可移动，在原位置再点可取回。</p>
      <div role="group" aria-label="放在哪儿" className="bk-math-options">
        {labels.map((v,i)=><button type="button" key={i} disabled={disabled} aria-pressed={place===i} onClick={()=>select(i)}>{v}</button>)}
      </div>
      {[blank.left,blank.right].map((row,k)=><div key={k} className="bk-venn-list" role="group" aria-label={k?t.b:t.a}>
        <strong>{k?t.b:t.a}</strong>
        {row.map(name=>{
          const where=groups.findIndex(g=>g.includes(name));
          return <button key={name} type="button" aria-pressed={where>=0} disabled={disabled} data-region={where}
            onClick={()=>onChange(moveMember(blank,ink,name,place))}>{name}
            {where>=0&&<small>{['左','中','右'][where]}</small>}
          </button>;
        })}
      </div>)}
    </div>
    <svg data-paper-cell={id} viewBox="0 0 800 340" role="img" aria-label={blank.label}>
      <VennLabels a={t.a} b={t.b} groups={groups}/>
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" disabled={!ink.length||disabled} onClick={()=>onChange([])}>全部取回</button>
    </div>
  </div>;
}
