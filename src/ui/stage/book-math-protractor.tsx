/**
 * 量角器的两圈刻度、零线和射线共用纸面坐标。跟学逐步摆尺，独立答卷让孩子挪尺找刻度。
 * 局部放大条只跟随手选的刻度，不吸附到待量的边。画角时定点、连边分开保存。
 */
import type { MathPanel } from './book-math-pen.ts';
import { memo, useRef, useState, type PointerEvent } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { polar } from '../../schema/book-math-angle.ts';
import { along } from '../../schema/book-math-straight.ts';
import { bearing, degrees, meterLayout, rayInk, readRay, sense, toward, type Protractor } from '../../schema/book-math-protractor.ts';
import { arc } from './book-math-angle.tsx';
import './book-math-protractor.css';

const green='#087366',blue='#215887',ink='#163e51',amber='#bd4a19';
const line=(a:Point,b:Point)=>'M'+a.join(' ')+'L'+b.join(' ');
const clamp=(n:number,end=1)=>Math.max(0,Math.min(end,n));
const fine=Array.from({length:181},(_,i)=>i), tens=fine.filter(n=>n%10===0);
const home:Point=[0,0];
const ticks=fine.map(n=>line(polar(home,250,n),polar(home,n%10===0?225:n%5===0?231:239,n))).join('');
const guides=tens.map(n=>line(polar(home,56,n),polar(home,154,n))).join('');
type Ring='内圈'|'外圈';
type Placement={x:number;y:number;r:number;base:number;ring?:Ring};
const Scale=memo(function Scale({x,y,r,base}:Placement){
  return <g transform={'translate('+x+' '+y+') scale('+r/250+') rotate('+(-base)+')'} textAnchor="middle">
    <path d="M-250 0A250 250 0 0 1 250 0V14H-250Z" fill="#d8f0fa" fillOpacity=".54" stroke="#628f9e" strokeWidth="1.8"/>
    <path d="M-56 0A56 56 0 0 1 56 0" fill="#ffffff" stroke="#628f9e"/>
    <path d={guides} fill="none" stroke="#7895a7" strokeWidth=".9"/>
    <path d={ticks} fill="none" stroke={ink} strokeWidth="1.45"/>
    <path d="M-250 0H250M0 -13V13" stroke={blue} strokeWidth="2.5"/>
    <circle r="7" fill="white" stroke={green} strokeWidth="3"/>
  </g>;
});
const Numbers=memo(function Numbers({x,y,r,base,ring}:Placement){
  return <g transform={'translate('+x+' '+y+') scale('+r/250+') rotate('+(-base)+')'} textAnchor="middle"
    stroke="#f0f9fc" strokeWidth="3.8" strokeLinejoin="round" paintOrder="stroke" pointerEvents="none">
    {(['外圈','内圈'] as Ring[]).map(side=><g key={side} fill={side==='内圈'?green:blue}
      opacity={!ring || ring===side?1:.22} fontSize={side==='内圈'?15:17} fontWeight="650">
      {tens.map(n=>{
        const [u,v]=polar(home,side==='内圈'?168:204,n);
        return <text key={n} transform={'translate('+u+' '+v+') rotate('+(90-n)+')'} y="5"
          textLength={(side==='内圈'?n:180-n)>=100?24:undefined} lengthAdjust="spacingAndGlyphs">{side==='内圈'?n:180-n}</text>;
      })}
    </g>)}
  </g>;
});

function Arms({tool:t,c,r,opening,length=1,extension=0,point,spin=false}:{
  tool:Protractor;c:Point;r:number;opening:number;length?:number;extension?:number;point?:number;spin?:boolean;
}){
  const at=(n:number,len:number)=>polar(c,r*len,n);
  const turn=opening*sense(t),end=at(t.start+turn,length);
  const edge=at(t.start,spin ? .96 : 1.06);
  // 两段圆弧也能表示整周。起始边与终边重合时仍可看清扫过的范围。
  const sweep=(size:number)=>arc(c,size,t.start,turn/2)+arc(c,size,t.start+turn/2,turn/2).replace(/^M[^A]+/,'');
  const p=point===undefined?undefined:at(point,.99);
  return <g strokeLinecap="round" strokeLinejoin="round">
    {opening>0 && spin && <path d={sweep(r*.77)+'L'+c.join(' ')+'Z'} fill="#bce8db" stroke={green} strokeWidth="2"/>}
    <path d={line(c,edge)} stroke={ink} strokeWidth="4.5"/>
    {length>0 && <>
      <path d={line(c,end)} stroke={amber} strokeWidth={spin?5:3.5} strokeDasharray={spin?'10 7':undefined}/>
      {extension>0 && length<1 && <path d={line(end,along(end,at(t.start+turn,1.06),extension))}
        stroke={amber} strokeWidth="2.7" strokeDasharray="6 6"/>}
      {opening>0 && <path d={sweep(r*.18)} stroke={amber} strokeWidth="3" fill="none"/>}
    </>}
    {p && <circle cx={p[0]} cy={p[1]} r="6.5" fill={amber} stroke="white" strokeWidth="2"/>}
    <circle cx={c[0]} cy={c[1]} r="4.6" fill={ink}/>
  </g>;
}

export function ProtractorPicture({ pen, tool: t, step, fraction }: MathPanel<Protractor>) {
  const {c,from,radius:r,base,skew}=meterLayout(t);
  const time=step+fraction, set=along(from,c,clamp(time)), draw=t.mode==='画角';
  if(t.mode==='转角') return <Arms c={c} r={r} tool={t} spin length={.96} opening={t.opening*clamp(time-1)}/>;
  const at=time>=2.15?t.clockwise?'外圈':'内圈':undefined;
  return <>
    {pen(0, {
      opacity: draw?1-clamp(time-4)*.93:1,
      content: <Scale x={set[0]} y={set[1]} r={r} base={base+skew*(1-clamp(time-1))}/>,
    })}
    <Arms c={c} r={r} tool={t} opening={t.opening} extension={clamp(time-3)}
      length={draw?1.08*clamp(time-4):t.arm?t.arm/100:1.06} point={time>3.85?toward(t):undefined}/>
    {(!draw || time<5) && <Numbers x={set[0]} y={set[1]} r={r} base={base+skew*(1-clamp(time-1))} ring={at}/>}
    {at && time<4.1 && pen(1, {
      cx: polar(c,r*(t.clockwise ? .816 : .672),t.start)[0], cy: polar(c,r*(t.clockwise ? .816 : .672),t.start)[1],
      green,
    })}
  </>;
}

function Zoom({tick,ring,choose,disabled}:{tick:number;ring?:Ring;choose(n:number):void;disabled:boolean}){
  const lo=Math.min(170,Math.max(0,tick-5));
  return <svg viewBox="0 0 330 90" className="bk-meter-zoom" aria-label="所点位置附近的十小格"
    onClick={e=>{
      const rect=e.currentTarget.getBoundingClientRect();
      if(!disabled) choose(lo+clamp(Math.round(((e.clientX-rect.left)/rect.width*330-35)/26),10));
    }}>
    {Array.from({length:11},(_,i)=>{
      const v=lo+i, x=35+i*26;
      return <g key={v} textAnchor="middle" fontSize="24" fontWeight="600">
        <path d={'M'+x+' 34v'+(v%5?10:21)} stroke={ink} strokeWidth="2"/>
        {v%5===0 && <>
          {ring!=='内圈' && <text x={x} y="25" fill={blue}>{180-v}</text>}
          {ring!=='外圈' && <text x={x} y="82" fill={green}>{v}</text>}
        </>}
        {v===tick && <circle cx={x} cy="45" r="7" fill={amber}/>}
      </g>;
    })}
  </svg>;
}

function Spin({tool:t,disabled}:{tool:Protractor;disabled:boolean}) {
  const [amount,turn]=useState(100);
  return <div className="bk-meter">
    <svg viewBox="0 0 420 300" aria-label="从起始边转动射线">
      <Arms c={[210,150]} r={143} spin tool={t} opening={amount*t.opening/100} length={.96}/>
    </svg>
    <div className="bk-math-options">
      <span>起点</span>
      <input type="range" aria-label="转动射线" min={0} max={100} value={amount} disabled={disabled}
        onChange={e=>turn(Number(e.target.value))}/>
      <span>终点</span>
      <button type="button" disabled={disabled} onClick={()=>turn(amount===100?0:100)}>{amount===100?'退回起点':'转到终点'}</button>
    </div>
  </div>;
}

type Props={tool:Protractor;id?:string;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void};
export function ProtractorLab({tool:t,id,ink:written,disabled,onChange}:Props) {
  const {c,from,base,skew,width,height,radius:r}=meterLayout(t,true);
  const draw=t.mode==='画角', ray=readRay(written);
  const [center,move]=useState<Point>(ray?c:from),[offset,rotate]=useState(ray?0:skew);
  const [spot,mark]=useState<number>(),[ring,show]=useState<Ring>();
  const [extend,setExtend]=useState(false),[hide,setHide]=useState(false);
  const held=useRef<{id:number;point:Point;action:'move'|'rotate'|'pick';center:Point;angle:number}|null>(null);
  if(t.mode==='转角') return <Spin tool={t} disabled={disabled}/>;
  const centered=center[0]===c[0] && center[1]===c[1], ready=centered && offset===0;
  const tick=draw?(ray?degrees(ray.direction-base):undefined):spot;
  const select=(v:number,joined=false)=>{
    if(!ready || disabled) return;
    if(draw) onChange(rayInk(degrees(base+v),joined));
    else mark(v);
  };
  const pointer=(event:PointerEvent<SVGSVGElement>):Point=>{
    const matrix=event.currentTarget.getScreenCTM()!.inverse();
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix);
    return [p.x,p.y];
  };
  const update=(event:PointerEvent<SVGSVGElement>)=>{
    const h=held.current;
    if(!h || disabled || h.id!==event.pointerId) return;
    const p=pointer(event);
    if(h.action==='move') {
      const x=h.center[0]+p[0]-h.point[0],y=h.center[1]+p[1]-h.point[1];
      move(Math.hypot(x-c[0],y-c[1])<26?c:[c[0]+clamp(x-c[0]+62,124)-62,c[1]+clamp(y-c[1]+44,88)-44]);
    } else if(h.action==='rotate') {
      const off=degrees(h.angle+bearing(c,p)-bearing(c,h.point)+180)-180;
      rotate(Math.abs(off)<4?0:clamp(off+19,38)-19);
    } else {
      if(Math.hypot(p[0]-c[0],p[1]-c[1])<36) return;
      let n=degrees(bearing(c,p)-base);
      if(n>180) n=n>270?0:180;
      select(n);
    }
  };
  const begin=(event:PointerEvent<SVGSVGElement>)=>{
    if(disabled || hide || held.current || event.button!==0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current={id:event.pointerId,point:pointer(event),center,angle:offset,
      action:!centered?'move':offset!==0?'rotate':'pick'};
  };
  const reset=()=>{
    move(from);rotate(skew);mark(undefined);show(undefined);setExtend(false);setHide(false);
    if(draw) onChange([]);
  };
  const direction=tick===undefined?undefined:base+tick;
  const message=!centered?'拖动尺，把中心移到顶点':!ready?'转动尺，让零刻度线贴住深色边':
    hide?'看看两条边的张口':draw?ray?.joined?'再点刻度可以改画':ray?'微调标点，再连到顶点':'点刻度，给另一条边定个点':'点刻度，放大看一看';
  return <div className="bk-meter" data-paper-cell={id}>
    <div>{message}</div>
    <svg viewBox={'0 0 '+width+' '+height} className="bk-meter-dial" aria-label="可移动的半圆量角器"
      onPointerDown={begin} onPointerMove={event=>{if(held.current?.action!=='pick') update(event);}}
      onPointerUp={event=>{if(held.current?.id===event.pointerId){update(event);held.current=null;}}}
      onLostPointerCapture={event=>{if(held.current?.id===event.pointerId) held.current=null;}}>
      {!hide && <Scale x={center[0]} y={center[1]} r={r} base={base+offset}/>}
      <Arms tool={t} c={c} r={r} extension={extend?1:0} point={hide?undefined:direction}
        opening={draw?degrees(((direction??t.start)-t.start)*sense(t)):t.opening}
        length={draw?ray?.joined?1.07:0:t.arm?t.arm/100:1.06}/>
      {!hide && <Numbers x={center[0]} y={center[1]} r={r} base={base+offset} ring={ring}/>}
      {!ready && <circle cx={center[0]} cy={center[1]} r="17" stroke={green} fill="none" strokeWidth="4"/>}
    </svg>
    {ready && !hide && tick!==undefined && <Zoom tick={tick} ring={ring} choose={select} disabled={disabled}/>}
    <div className="bk-math-options">
      {!centered?<button disabled={disabled} onClick={()=>move(c)}>中心合到顶点</button>:
        !ready?<button disabled={disabled} onClick={()=>rotate(0)}>贴齐起始边</button>:<>
          {!hide && <>
            {(['内圈','外圈'] as Ring[]).map(v=><button key={v} aria-pressed={ring===v} disabled={disabled}
              onClick={()=>show(ring===v?undefined:v)}>{v}</button>)}
            {t.arm && <button aria-pressed={extend} disabled={disabled} onClick={()=>setExtend(!extend)}>延长短边</button>}
            {tick===undefined?<button disabled={disabled} onClick={()=>select(90)}>从中间选点</button>:
              [-1,1].map(delta=><button key={delta} disabled={disabled || tick+delta<0 || tick+delta>180}
              onClick={()=>select(tick+delta)} aria-label={delta>0?'往左一小格':'往右一小格'}>{delta>0?'←':'→'} 1°</button>)}
            {draw && <button className="bk-meter-join" disabled={disabled || tick===undefined || ray?.joined}
              onClick={()=>select(tick!,true)}>连到顶点</button>}
          </>}
          <button disabled={disabled} onClick={()=>setHide(!hide)}>{hide?'放回尺':'移开尺'}</button>
        </>}
      <button disabled={disabled} onClick={reset}>重摆</button>
    </div>
  </div>;
}
