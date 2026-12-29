/**
 * 一整行代表同一个整体。孩子按行取一块，顺序和拼出的长度都实时可见。
 * 取多了也保留全部纸带，同时缩短参照的 1，便于自己比较哪里多出来。
 */
import type { Point } from '../../../schema/book-lesson-story.ts';
import { brickInk, readBricks, wallSteps, denominators, whole, type Bricks, type Wall } from '../../../schema/legacy-math/wall.ts';

const ink='#1b4154',teal='#076a61',edge='#6e9a96';
const face=(n:number)=>['#fff0c9','#daf3ed','#e5edff','#f6e9fa'][n%4];
function Label({n,x,y,size}:{n:number;x:number;y:number;size:number}){
  if(n===1 || size<20) return <text x={x} y={y+size*.41} fill={ink} textAnchor="middle"
    fontSize={size*1.24}>{n===1?'1':'1/'+n}</text>;
  return <g fill={ink} textAnchor="middle" fontSize={size}>
    <text x={x} y={y-3}>1</text>
    <path d={'M'+(x-11)+' '+y+'h22'} stroke={ink} strokeWidth="1.8" fill="none"/>
    <text x={x} y={y+size}>{n}</text>
  </g>;
}

function Row({n,h,count=0,active=false}:{n:number;h:number;count?:number;active?:boolean}){
  const w=whole/n,y=8+(n-1)*h;
  return <>
    {Array.from({length:n},(_,i)=>{
      const x=36+i*w;
      return <g key={i}>
        <rect x={x} y={y} width={w} height={h} fill={i<count?'#ffdc86':face(n)} stroke={edge} strokeWidth="1.5"/>
        <Label n={n} x={x+w/2} y={y+h/2} size={h>=50?21:17}/>
      </g>;
    })}
    {active && <rect x="36" y={y} width={w} height={h} fill="none" stroke={teal} strokeWidth="4"/>}
  </>;
}
function Strip({ns,y,h}:{ns:number[];y:number;h:number}){
  const total=ns.reduce((s,n)=>s+1/n,0);
  const scale=whole/Math.max(1,total);
  let start=36;
  return <>
    <rect x="36" y={y} width={scale} height={h} fill="#fffdf7" stroke={teal} strokeWidth="3" strokeDasharray="8 5"/>
    {ns.map(n=>{
      const x=start,w=scale/n;start+=w;
      return <g key={n}>
        <rect x={x} y={y} width={w} height={h} stroke={ink} strokeWidth="2" fill={face(n)}/>
        <Label n={n} x={x+w/2} y={y+h/2} size={h>=50?21:18}/>
      </g>;
    })}
    <path d={'M'+(36+scale)+' '+(y-7)+'v'+(h+14)} stroke={teal} strokeWidth="4" fill="none"/>
    <text x={36+scale+14} y={y+h/2+8} textAnchor="middle" fontSize="25" fill={teal}>1</text>
  </>;
}
function Order({ns,y}:{ns:number[];y:number}){
  const w=whole/Math.max(8,ns.length);
  return <>{ns.map((n,i)=>{
    const x=36+i*w;
    return <g key={n}>
      <rect x={x} y={y-23} width={w*.7} height="46" rx="6" fill={face(n)} stroke={edge}/>
      <Label n={n} x={x+w*.35} y={y} size={20}/>
      {i<ns.length-1 && <text x={x+w*.85} y={y+9} fontSize="24" textAnchor="middle" fill={ink}>＜</text>}
    </g>;
  })}</>;
}

export function WallPicture({tool,step,fraction}:{tool:Wall;step:number;fraction:number}){
  const {max,mode}=tool, steps=wallSteps(tool), k=step+Number(fraction>=1);
  const ns=mode==='排大小'&&k>=steps.length?denominators(max).reverse():steps.slice(0,k).filter(n=>n!==1);
  const h=257/max;
  return <>
    {[1,...denominators(max)].map(n=>{
      const here=steps[step]===n;
      const count=mode==='数块'?here?Math.ceil(n*fraction):k>=steps.length?n:0:ns.includes(n)?1:0;
      return <Row key={n} n={n} h={h} count={count} active={mode!=='数块' && (here||ns.includes(n))}/>;
    })}
    {mode==='拼满'?<Strip ns={ns} y={285} h={40}/>:mode==='排大小'?<Order ns={ns} y={306}/>:
      <text x="400" y="314" textAnchor="middle" fontSize="29" fill={teal}>
        {step>=steps.length?'每一行合起来都是 1':'从左到右数一整行'}
      </text>}
  </>;
}

export function WallPaper({id,field,ink:strokes,disabled,onChange}:{
  id:string;field:Bricks;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}){
  const ns=readBricks(field,strokes)??[], order=field.mode==='排大小';
  const toggle=(n:number)=>{
    if(!disabled)onChange(brickInk(ns.includes(n)?ns.filter(k=>k!==n):[...ns,n]));
  };
  const y=14+52*field.max;
  return <div className="bk-net-paper">
    <svg data-paper-cell={id} role="group" aria-label={field.label} viewBox={'0 0 800 '+(y+86)} style={{touchAction:'pan-y'}}>
      <Row n={1} h={52}/>
      {denominators(field.max).map(n=>{
        const active=ns.includes(n);
        return <g key={n} role="button" data-brick={n} aria-label={n+'分之一'} aria-pressed={active}
          tabIndex={disabled?-1:0} aria-disabled={disabled} onClick={()=>toggle(n)}
          onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle(n);}}}>
          <Row n={n} h={52} count={Number(active)} active={active}/>
        </g>;
      })}
      {order?<Order ns={ns} y={y+39}/>:<Strip ns={ns} y={y+14} h={52}/>}
    </svg>
    <div data-paper-nav="" className="bk-math-options">
      <span>点一行取一块，再点放回</span>
      <button type="button" disabled={disabled || !ns.length} onClick={()=>onChange(brickInk(ns.slice(0,-1)))}>退一块</button>
      <button type="button" disabled={disabled || !ns.length} onClick={()=>onChange([])}>重来</button>
    </div>
  </div>;
}
