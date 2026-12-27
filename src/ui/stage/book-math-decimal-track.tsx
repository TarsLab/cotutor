/** 原尺看全局，放大尺只展开身边的一个大间隔。小屏上用步进键也能落到半格，重进时按题面数字恢复。 */
import {useState} from 'react';
import type {BookInk} from '../../schema/index.ts';
import {onTrack,trackInk,trackLabel,trackPitch,trackPoints,trackResult,trackX,type DecimalTrack} from '../../schema/book-math-decimal-track.ts';
import './book-math-decimal-track.css';

type LineProps={t:DecimalTrack;points:(number|undefined)[];active?:number;zoom?:boolean};
function Scale({t,points,active,zoom}:LineProps){
  const unit=t.end===500?100:10,p=points[active??0]??0;
  const start=zoom?Math.min(t.end-unit,Math.floor(p/unit)*unit):0;
  const span=zoom?unit:t.end;
  const x=(n:number)=>zoom?66+668*(n-start)/span:trackX(t,n);
  const count=span/(zoom?trackPitch(t):unit/10);
  const main='#1a6182';
  return <g fill={main} textAnchor="middle">
    <path d="M39 174H756l-12 -8m12 8l-12 8" stroke={main} strokeWidth="4" fill="none"/>
    {Array.from({length:count+1},(_,i)=>{
      const n=start+span*i/count,big=n%unit===0;
      return <g key={i}>
        <path d={'M'+x(n)+' 174v-'+(big?47:n%(unit/10)===0?27:12)} stroke={main} strokeWidth={big?4:2}/>
        {big&&<text x={x(n)} y="222" fontSize={zoom?45:34}>{trackLabel(n)}</text>}
      </g>;
    })}
    {points.map((n,i)=>{
      if(n===undefined||n<start||n>start+span)return null;
      const strong=active===i, y=strong||active===undefined&&i%2===0?56:108;
      const color=strong?'#9d3d01':'#027267';
      return <g key={i} fill={color} opacity={active===undefined||strong?1:.66}>
        <path d={'M'+x(n)+' '+(y+9)+'V174'} stroke={color} strokeWidth={strong?5:3}/>
        <circle cx={x(n)} cy="174" r={strong?11:8}/>
        <text x={x(n)} y={y} fontSize={strong?46:34} fontWeight="bold">{t.values[i]}</text>
      </g>;
    })}
  </g>;
}
export function DecimalTrackPicture({tool:t,step,fraction}:{tool:DecimalTrack;step:number;fraction:number}){
  const count=Math.max(0,step-1+Number(fraction>=.8));
  const values=t.values.slice(0,count).map(onTrack);
  return <g fill="#135574" textAnchor="middle">
    <Scale t={t} points={values}/>
    {step===0&&<path d={'M66 117H'+trackX(t,(t.end===500?100:10)*fraction)} stroke="#df8d26" strokeWidth="7"/>}
    <text x="400" y="301" fontSize="35" fill="#014f48">{count>t.values.length?trackResult(t).demo:
      t.end===500?'每小格 0.1　半格 0.05':'每大格 0.1　每小格 0.01'}</text>
  </g>;
}
type Ink=BookInk['ink'];
export function DecimalTrackLab({tool:t,id,ink,onChange,disabled}:{tool:DecimalTrack;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}){
  const values=trackPoints(t,ink)??Array<number|undefined>(t.values.length).fill(undefined);
  const [chosen,choose]=useState(0),i=chosen<t.values.length?chosen:0;
  const pitch=trackPitch(t),unit=t.end===500?100:10;
  const n=values[i],start=Math.min(t.end-unit,Math.floor((n??0)/unit)*unit);
  const move=(v?:number)=>{
    const points=values.slice();
    points[i]=v===undefined?v:Math.max(0,Math.min(t.end,v));
    onChange(trackInk(points));
  };
  const ruler=(zoom:boolean)=><button type="button" disabled={disabled} className="bk-decimal-track"
    aria-label={zoom?'在放大尺上标数':'在直线上标数'}
    onKeyDown={e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();move((n??0)+(e.key==='ArrowLeft'?-pitch:pitch));
      }
    }}
    onClick={e=>{
      if(!e.detail){move(n??0);return}
      const r=e.currentTarget.getBoundingClientRect();
      const f=Math.max(0,Math.min(1,((e.clientX-r.left)/r.width*800-66)/668));
      move((zoom?start:0)+pitch*Math.round(f*(zoom?unit:t.end)/pitch));
    }}>
      <svg viewBox="0 0 800 260" aria-hidden="true">
        <Scale t={t} points={values} active={i} zoom={zoom}/>
      </svg>
    </button>;
  const step=t.end===500?'半格':'一格';
  return <div className="bk-track-lab" data-paper-cell={id}>
    <div className="bk-math-options" data-paper-nav>
      {t.values.map((v,k)=><button type="button" key={k} onClick={()=>choose(k)} aria-pressed={k===i}>{v}{values[k]===undefined?'':' •'}</button>)}
    </div>
    <small data-paper-nav>先选数，再点直线。下方放大一段，可以微调。</small>
    {ruler(false)}
    <div data-paper-nav>放大 {trackLabel(start)} 到 {trackLabel(start+unit)}</div>
    {ruler(true)}
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled||n===0||n===undefined} onClick={()=>move(n!-pitch)}>左移{step}</button>
      <button type="button" disabled={disabled||n===t.end} onClick={()=>move((n??0)+pitch)}>右移{step}</button>
      <button type="button" disabled={disabled||n===undefined} onClick={()=>move()}>移去此点</button>
    </div>
  </div>;
}
