/** 三角尺始终沿已知方向平移。画哪一边由孩子选，尺位、试过的线段和正式落笔分开保存。 */
import {useId,useRef,useState,type PointerEvent} from 'react';
import type {BookInk} from '../../schema/index.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {along,between} from '../../schema/book-math-straight.ts';
import {doubleLines,fullLine,parallelMove,readSquare,squareInk,squareModel,traceLeg,
  type SetSquare,type SquareStroke} from '../../schema/book-math-set-square.ts';
import './book-math-set-square.css';

const blue='#1666ae',orange='#ac4814';
const path=(a:Point,b:Point)=>'M'+a+'L'+b;
const short=(a:Point,b:Point,k:number)=>path(a,along(a,b,k));
const flip=(p:Point):Point=>[-p[0],-p[1]];
function Diagram({tool,value,rows,hide=false,progress=1}:{tool:SetSquare;value:number;rows:SquareStroke[];hide?:boolean;progress?:number}) {
  const id=useId(), g=squareModel(tool),dist=tool.mode==='最短',alongBase=parallelMove(tool.mode);
  const {u,v,h,foot}=g, q=g.location(value);
  const side=(axis:Point,prefer:number)=>between(q,fullLine(q,axis)[1])>=prefer?axis:flip(axis);
  const w=side(u,170),n=alongBase?side(v,126):v;
  const pose='matrix('+[...w,...n,...q].join(' ')+')';
  const span=Math.max(140,h+25),dia=alongBase?136:span;
  const road=tool.backdrop==='公路',zebra=tool.backdrop==='斑马线';
  const centre=tool.point;
  const base=fullLine(foot,u);
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs><clipPath id={id}><rect x="18" y="9" width="764" height="322" rx="9"/></clipPath></defs>
    <g clipPath={'url(#'+id+')'}>
      {tool.backdrop==='方格'&&Array.from({length:23},(_,i)=><path key={i} stroke="#d5e5ee" strokeWidth="2"
        d={'M'+(4+i*36)+' 10v320M20 '+(26+i*36)+'h760'}/>)}
      {zebra&&<g transform={'matrix('+[...u,...v,...foot].join(' ')+')'}>
        <rect x="-850" width="1700" height={h} fill="#b9cbcc"/>
        {Array.from({length:5},(_,i)=><rect key={i} x="-850" width="1700" y={h*(i+.37)/5} height={h*.08} fill="white"/>)}
      </g>}
      {road&&<g transform={'matrix('+[...u,...v,...foot].join(' ')+')'}>
        <rect x="-800" y="-80" width="1600" height="80" fill="#d6e4e5" stroke="#748a96" strokeWidth="4"/>
        <path d="M-800 -40h1600" stroke="white" strokeWidth="5" strokeDasharray="24 16"/>
      </g>}
      {tool.detail?.map(([a,b],i)=><path key={i} d={path(a,b)} stroke="#526c82" strokeWidth="4"/>)}
      <path d={path(...(tool.detail?tool.base:base))} stroke="#203e54" strokeWidth="5"/>
      {centre&&(tool.mode==='同距'||zebra)&&<path d={path(...fullLine(centre,u))} stroke="#203e54" strokeWidth="5"/>}
      {!hide&&!dist&&<>
        {alongBase&&<path d={path(...fullLine(foot,v))} stroke="#6d8590" strokeDasharray="7 9" strokeWidth="4"/>}
        <g transform={pose}>
          <path d={'M0 0H174L0 '+dia+'ZM31 31H94L31 '+(dia*.52)+'Z'} fillRule="evenodd" fill="#8acdd4"
            fillOpacity=".44" strokeWidth="3" stroke="#386c7c"/>
          <path d="M0 0H174" stroke={blue} strokeWidth="9"/>
          <path d={'M0 0V'+dia} stroke={orange} strokeWidth="9"/>
          <path d="M25 0V25H0" stroke="#245365" strokeWidth="3"/>
          {Array.from({length:10},(_,i)=><path key={i} d={'M'+(i+2)*13+' 4v'+(i%2?7:14)} stroke={blue} strokeWidth="2.5"/>)}
          <path d="M-1 0h-90" stroke={blue} strokeWidth="3" strokeDasharray="6 7"/>
          <path d="M0 -1v-70" stroke={orange} strokeWidth="3" strokeDasharray="6 7"/>
        </g>
      </>}
      {rows.map(({at,leg},i)=>{
        const [a,b]=g.segment(at,leg),last=i===rows.length-1;
        return <path key={i} d={short(a,b,last?progress:1)} stroke={last?'#6837a6':'#38726e'} strokeWidth={last?7:5}
          strokeDasharray={dist&&!last?'11 12':undefined}/>;
      })}
      {!hide&&dist&&centre&&<g stroke="#116867">
        <path d={path(centre,q)} strokeWidth="5" strokeDasharray="7 9"/>
        {Array.from({length:Math.floor(between(centre,q)/40)},(_,i)=>{
          const [x,y]=along(centre,q,(i+1)*40/between(centre,q));
          return <path key={i} d="M0 -11V11" strokeWidth="4" transform={'translate('+x+' '+y+') rotate('+
            Math.atan2(q[1]-centre[1],q[0]-centre[0])*180/Math.PI+')'}/>;
        })}
      </g>}
      {!hide&&<circle cx={q[0]} cy={q[1]} r="13" fill="white" stroke="#127264" strokeWidth="5"/>}
    </g>
    {centre&&tool.mode!=='同距'&&<g>
      <circle cx={centre[0]} cy={centre[1]} r="10" fill="#ba274b" stroke="#fff" strokeWidth="3"/>
      {tool.name&&<text x={centre[0]+(centre[0]>650?-36:36)} y={centre[1]+(centre[1]<65?39:-13)}
        stroke="#fff" strokeWidth="7" paintOrder="stroke" fontSize="34" textAnchor="middle" fill="#243754">{tool.name}</text>}
    </g>}
  </g>;
}
export function SetSquarePicture({tool,step,fraction}:{tool:SetSquare;step:number;fraction:number}) {
  const g=squareModel(tool),dist=tool.mode==='最短',leg=traceLeg(tool.mode);
  let value=g.start,progress=1;
  const rows:SquareStroke[]=[];
  for(const [i,at] of g.examples.entries()){
    const draw=3+2*i-(dist?1:0);
    if(step===draw-1&&(!dist||i))value+=(at-value)*fraction;
    if(step>=draw) {
      value=at;
      rows.push({at,leg});
      if(step===draw)progress=fraction;
    }
  }
  return <Diagram tool={tool} value={value} rows={rows} progress={progress} hide={step<1||step+fraction>=(dist?5:g.examples.length*2+2)}/>;
}

type Ink=BookInk['ink'];
export function SetSquareLab({tool,disabled,id,ink,onChange}:{tool:SetSquare;disabled:boolean;id:string;ink:Ink;onChange(ink:Ink):void}) {
  const g=squareModel(tool),state=readSquare(ink),dist=tool.mode==='最短',pair=doubleLines(tool.mode);
  const rows=state?.rows.filter(r=>g.clamp(r.at)===r.at)??[],value=g.clamp(state?.value??g.start);
  const held=useRef<number|undefined>(undefined);
  const [hide,setHide]=useState(false);
  const move=(n:number)=>{if(!disabled){setHide(false);onChange(squareInk(g.snap(n),rows));}};
  function place(e:PointerEvent<SVGSVGElement>){
    if(e.pointerId!==held.current||disabled)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    move(g.position([p.x,p.y]));
  }
  const draw=(leg:number)=>{
    if(disabled)return;
    const next=pair||dist?rows.slice(-5):[];
    onChange(squareInk(value,[...next,{at:value,leg}]));
    if(!pair&&!dist)setHide(true);
  };
  const label=dist?'移动线段的端点':'平移三角尺';
  return <div className="bk-square-ruler" data-paper-cell={id}>
    <small>{dist?'在线上移一移，再留下你选的线段。':'拖动尺子或滑杆，再选一条尺边画线。'}</small>
    <svg viewBox="0 0 800 340" aria-label={label} onPointerDown={e=>{
      if(disabled||!e.isPrimary||e.button!==0)return;
      held.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);place(e);
    }} onPointerMove={place} onPointerUp={e=>{place(e);held.current=undefined;}}
      onLostPointerCapture={e=>{if(held.current===e.pointerId)held.current=undefined;}}>
      <Diagram tool={tool} rows={rows} value={value} hide={hide}/>
    </svg>
    {dist&&<small>图上估读　{(Math.hypot(g.h,value)/40).toFixed(2)} 格</small>}
    <input data-paper-nav type="range" min={g.low} max={g.high} step="1" value={value} aria-label={label}
      disabled={disabled} onChange={e=>move(e.currentTarget.valueAsNumber)} onKeyDown={e=>{
        if(!e.key.startsWith('Arrow'))return;
        e.preventDefault();
        const dir=e.key==='ArrowUp'||e.key==='ArrowRight'?1:-1;
        move(value+(value===0&&!pair?11:1)*dir);
      }}/>
    <div className="bk-math-options" data-paper-nav>
      {dist?<button type="button" disabled={disabled} onClick={()=>draw(3)}>选这条</button>:<>
        <button type="button" disabled={disabled} style={{borderColor:blue,color:blue}} onClick={()=>draw(2)}>沿蓝边画</button>
        <button type="button" disabled={disabled} style={{borderColor:orange,color:orange}} onClick={()=>draw(3)}>沿橙边画</button>
        <button type="button" onClick={()=>setHide(!hide)}>{hide?'拿回尺':'移开尺'}</button>
      </>}
      <button type="button" disabled={disabled||!rows.length} onClick={()=>{setHide(false);onChange(squareInk(value,rows.slice(0,-1)));}}>撤一笔</button>
    </div>
    {rows.length>0&&<small>{dist?'紫色是最后选的线段':pair?'已画 '+rows.length+' 条':'已落笔，可以重画'}</small>}
  </div>;
}
