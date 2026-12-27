/**
 * 先标一处，再走一周，最后才区分线长和面的大小。
 * 答卷上的描线沿原图吸附，可滑过多段，也可点按单段，填色限于轮廓内。
 */
import { useRef,type PointerEvent } from 'react';
import { around,edgeParts,edgeInk,readPaint,nearestEdge,thread,type Border,type Paint } from '../../schema/book-math-border.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { along } from '../../schema/book-math-straight.ts';
import { capturePencil } from './pencil.tsx';

const ink='#315569',blue='#1669aa',fire='#cc4a2b',green='#6ed4b8';
const path=(ps:Point[])=>'M'+ps.map(p=>p.join()).join('L');
function ShapeHint({shape}:{shape:Border['shape']}){
  if(shape==='三角尺')return <path d="M0 -32L92 60H-92Z" stroke="#7a9fb1" strokeWidth="3" fill="white"/>;
  if(shape==='钟面')return <g>
    {Array.from({length:12},(_,i)=><path key={i} d="M0 -110v12" stroke={ink} strokeWidth="4" transform={'rotate('+i*30+')'}/>)}
    <path d="M0 -81V0H55" fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round"/>
  </g>;
  if(shape==='叶片')return <path d="M-87 129Q-33 13 90 -129M-29 27L-47 -33M-29 27L41 -1M11 -31L-2 -62M11 -31L60 -47"
    fill="none" stroke="#8bbda3" strokeWidth="2.5"/>;
  return null;
}
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
export function BorderPicture({tool:t,step,fraction}:{tool:Border;step:number;fraction:number}){
  const stage=step+fraction,curve=t.mode==='绕线',cover=t.mode==='涂面',last=clamp(stage-3);
  const base=curve?thread(t.shape,0):around(t.shape);
  const v=curve?thread(t.shape,last):[...base,base[0]];
  const n=v.length-1, mid=Math.ceil(n/2);
  const r=clamp(stage-1)*mid+clamp(stage-2)*(n-mid);
  const end=r>=n?v[n]:along(v[Math.floor(r)],v[Math.floor(r)+1],r%1);
  return <g transform="translate(400 170)">
    {(!curve||last===0)&&<>
      <path d={path(base)+'Z'} fill={t.shape==='叶片'?'#e0f2db':'#ecf3f5'} stroke={ink} strokeWidth="3"/>
      {!curve&&<ShapeHint shape={t.shape}/>}
      {cover&&<path d={path(base)+'Z'} fill={green} opacity={last}/>}
    </>}
    {last===1&&curve&&<path d="M-255 26H255M-255 13V39M255 13V39" fill="none" stroke={ink} strokeWidth="3"/>}
    {r>0&&<path d={path([...v.slice(0,Math.floor(r)+1),end])} stroke={cover?fire:blue} strokeWidth="8"
      fill="none" strokeLinejoin="round" strokeLinecap="round"/>}
    <circle cx={v[0][0]} cy={v[0][1]} r="10" fill="#fff" stroke={ink} strokeWidth="5"/>
    <circle cx={end[0]} cy={end[1]} r="7" fill={fire}/>
  </g>;
}

type Touch=PointerEvent<SVGSVGElement>;
export function BorderPaper({blank:b,id,ink:strokes,disabled,onChange}:{blank:Paint;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void}) {
  const parts=edgeParts(b.shape),selected=readPaint(b,strokes)??[], n=parts.length;
  const pen=useRef<{pointer:number;first:number;seen:Set<number>;base:number[]}|undefined>(undefined);
  const hit=(e:Touch)=>{
    const m=e.currentTarget.getScreenCTM();
    if(!m)return -1;
    const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
    return nearestEdge(parts,[x-230,y-170],22);
  };
  const select=(i:number)=>{
    if(!disabled)onChange(edgeInk(selected.includes(i)?selected.filter(k=>k!==i):selected.concat(i)));
  };
  const mark=(e:Touch)=>{
    const p=pen.current;if(disabled||p?.pointer!==e.pointerId||p.first===n)return;
    const j=hit(e);
    if(j>=0&& !p.seen.has(j)){
      p.seen.add(j);
      onChange(edgeInk([...new Set([...p.base,...p.seen])]));
    }
  };
  const key=(i:number)=>({
    'aria-pressed':selected.includes(i),'aria-disabled':disabled,role:'button',tabIndex:disabled?-1:0,
    onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i);}},
  });
  return <div className="bk-overlap-pad" style={{width:'100%',maxWidth:490}}>
    <p data-paper-nav>沿边滑动或分段点按。{b.surface?'点里面涂色。':''}再点一次可以擦去。</p>
    <svg data-paper-cell={id} viewBox="0 0 460 340" role="group" aria-label={b.label}
      onPointerDown={e=>{
        if(disabled||e.button!==0||pen.current)return;
        const k=hit(e), first=k<0 && b.surface&&(e.target as Element).hasAttribute('data-inside')?n:k;
        if(first<0)return;
        capturePencil(e);e.stopPropagation();
        pen.current={pointer:e.pointerId,first,seen:new Set([first]),base:selected};
        select(first);
      }} onPointerMove={mark} onPointerUp={e=>{if(pen.current?.pointer===e.pointerId){mark(e);pen.current=undefined;}}}
      onPointerCancel={e=>{if(pen.current?.pointer===e.pointerId)pen.current=undefined;}}
      onLostPointerCapture={e=>{if(pen.current?.pointer===e.pointerId)pen.current=undefined;}}>
      <g transform="translate(230 170)">
        <path d={path(around(b.shape))+'Z'} data-inside="" fill={selected.includes(n)?green:'#fffef9'}
          aria-label={b.surface?'里面涂色':undefined} {...(b.surface?key(n):{})}/>
        <g pointerEvents="none"><ShapeHint shape={b.shape}/></g>
        {parts.map((ps,i)=><path key={i} data-edge={i} d={path(ps)} aria-label={'第'+(i+1)+'段'} fill="none"
          stroke={selected.includes(i)?(b.surface?fire:blue):ink} strokeLinecap="round" strokeWidth={selected.includes(i)?9:3}
          {...key(i)}/>)}
      </g>
    </svg>
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled||!selected.length} onClick={()=>onChange(edgeInk(selected.slice(0,-1)))}>退一笔</button>
      <button type="button" disabled={disabled||!selected.length} onClick={()=>onChange([])}>重新描</button>
    </div>
  </div>;
}
