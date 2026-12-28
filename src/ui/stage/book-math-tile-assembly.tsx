/** 小板按格吸附。触屏可直接拖，也可用方向键微调。试拼和跟学共用板的形状，答卷上不预摆示范。 */
import type { MathPanel } from './book-math-pen.ts';
import {useRef,useState} from 'react';
import type {BookInk} from '../../schema/index.ts';
import {assemblyInk,boardSpot,fieldH,fieldW,pieceNames,piecePoints,placePiece,readAssembly,samplePieces,
  tileCenter,traySpot,type Piece,type TileAssembly} from '../../schema/book-math-tile-assembly.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import './book-math-tile-assembly.css';
const colors=['#ffc1b8','#83d4ee','#ec9ccb','#ffac54','#60cfaf','#a0d655','#ffe77d'];
const tile=(id:number):Piece=>[id,0,0,0];
function Face({p,at,chosen,hide=false}:{p:Piece;at:(q:Point)=>Point;chosen?:boolean;hide?:boolean}){
  return <polygon points={piecePoints(p).map(at).join(' ')} fill={hide?'#c4e5dd':colors[p[0]]}
    stroke={chosen?'#bc4a0e':'#264958'} strokeWidth={chosen?4:hide?1.4:2.5} strokeLinejoin="round"/>;
}
function Grid({at}:{at:(p:Point)=>Point}){
  return <g stroke="#bad2d4" strokeWidth="1.5">
    {Array.from({length:fieldW+1},(_,x)=><path key={'x'+x} d={'M'+at([x,0])+'L'+at([x,fieldH])}/>)}
    {Array.from({length:fieldH+1},(_,y)=><path key={'y'+y} d={'M'+at([0,y])+'L'+at([fieldW,y])}/>)}
  </g>;
}
export function TileAssemblyPicture({ pen, tool, step, fraction }: MathPanel<TileAssembly>) {
  const ps=samplePieces[tool.count],done=ps.slice(0,step),moving=ps[step];
  return pen(0, {
    content: <Grid at={boardSpot}/>,
    content2: pieceNames.map((_,i)=>{
        const [a,b]=traySpot(i),[x,y]=tileCenter(tile(i));
        return pen(1, {
          i, active: done.some(p=>p[0]===i)||moving?.[0]===i&&fraction>0,
          content: <Face p={tile(i)} at={([u,v])=>[a+(u-x)*12,b+(v-y)*12]}/>,
        });
      }),
    content3: done.map(p=><Face key={p[0]} p={p} at={boardSpot} hide={step===ps.length&&fraction>=1}/>),
    content4: moving&&fraction>0&&<Face p={moving} at={p=>{
        const [a,b]=traySpot(moving[0]),[x,y]=tileCenter(moving),[u,v]=boardSpot(p);
        return [(a+(p[0]-x)*12)*(1-fraction)+u*fraction,(b+(p[1]-y)*12)*(1-fraction)+v*fraction];
      }}/>,
  });
}
const at=([x,y]:Point):Point=>[15+x*50,15+y*50];
type Ink=BookInk['ink'];
export function TileAssemblyLab({tool,id,ink,disabled,onChange}:{tool:TileAssembly;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}){
  const items=readAssembly(ink)??[];
  const [active,setActive]=useState(-1),[temp,setTemp]=useState<Piece>();
  const drag=useRef<{id:number;piece:Piece;start:Point}|null>(null);
  const current=items.find(p=>p[0]===active)??items.at(-1);
  const save=(q:Piece)=>{if(!disabled)onChange(assemblyInk([...items.filter(p=>p[0]!==q[0]),q]));};
  const button=(i:number)=>{
    if(disabled)return;
    if(!items.some(p=>p[0]===i)){
      if(items.length>=tool.count)return;
      save(placePiece(i,0,(items.length%2)*5,Math.floor(items.length/2)*4));
    }
    setActive(i);
  };
  const arrows:[string,number,number][]=[['左',-1,0],['右',1,0],['上',0,-1],['下',0,1]];
  const point=(ev:React.PointerEvent<SVGSVGElement>):Point=>{
    const box=ev.currentTarget.getBoundingClientRect();
    return [(ev.clientX-box.left)/box.width*530/50,(ev.clientY-box.top)/box.height*330/50];
  };
  const moved=(ev:React.PointerEvent<SVGSVGElement>)=>{
    const v=drag.current;
    if(disabled||!v||ev.pointerId!==v.id)return;
    const [x,y]=point(ev),[a,b]=v.start,[n,r,l,t]=v.piece;
    return placePiece(n,r,l+x-a,t+y-b);
  };
  const stop=()=>{drag.current=null;setTemp(undefined);};
  const [n,r,l,t]=current??tile(0);
  return <div className="bk-assembly" data-paper-cell={id}>
    <small>选{tool.count}块拼板，拖到格点上。点选一块可以转向或翻面。</small>
    <div className="bk-math-options" data-paper-nav>{pieceNames.map((name,i)=>{
      const used=items.some(p=>p[0]===i);
      return <button type="button" key={name} aria-label={name} aria-pressed={used} disabled={disabled||items.length>=tool.count&&!used}
        onClick={()=>button(i)}>
        <svg viewBox="0 0 54 54" width="43" height="43" aria-hidden="true">
          <Face p={tile(i)} at={([x,y])=>[6+x*10,6+y*10]} chosen={current?.[0]===i}/>
        </svg>
      </button>;
    })}</div>
    <svg viewBox="0 0 530 330" className="bk-assembly-board" aria-label="移动七巧板"
      onPointerMove={ev=>{const q=moved(ev);if(q)setTemp(q);}} onPointerCancel={stop}
      onPointerUp={ev=>{const q=moved(ev);if(q){save(q);stop();}}} onLostPointerCapture={stop}>
      <Grid at={at}/>
      {items.slice().sort((a,b)=>Number(a===current)-Number(b===current)).map(p=>
        <g key={p[0]} onPointerDown={ev=>{
          if(disabled||drag.current)return;
          const board=ev.currentTarget.ownerSVGElement!;
          board.setPointerCapture(ev.pointerId);
          const rect=board.getBoundingClientRect();
          drag.current={id:ev.pointerId,piece:p,start:[(ev.clientX-rect.left)/rect.width*530/50,(ev.clientY-rect.top)/rect.height*330/50]};
          setActive(p[0]);
        }}>
          <Face p={temp?.[0]===p[0]?temp:p} at={at} chosen={p===current}/>
        </g>)}
    </svg>
    {current&&<>
      <small>已选 {items.length} 块　正在移动{pieceNames[n]}</small>
      <div className="bk-math-options" data-paper-nav>
        {arrows.map(([s,x,y])=><button type="button" key={s} disabled={disabled} onClick={()=>save(placePiece(n,r,l+x,t+y))}>{s}</button>)}
      </div>
      <div className="bk-math-options" data-paper-nav>
        <button type="button" disabled={disabled} onClick={()=>save(placePiece(n,4*Math.floor(r/4)+(r+1)%4,l,t))}>转90°</button>
        <button type="button" disabled={disabled} onClick={()=>save(placePiece(n,(r>=4?0:4)+(4-r%4)%4,l,t))}>翻面</button>
        <button type="button" disabled={disabled} onClick={()=>onChange(assemblyInk(items.filter(p=>p!==current)))}>拿走</button>
      </div>
    </>}
  </div>;
}
