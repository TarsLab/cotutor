/** 复习先看一张分支图，再从空纸开始放词卡、连线和手写。不设固定布局，关掉弹层仍保留这一讲的草稿。 */
import { useRef,useState,type PointerEvent } from 'react';
import { branchCenter,mapPoint,wordWidth,type StudyMap } from '../../schema/book-math-study-map.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { capturePencil } from './pencil.tsx';
import './book-math-study-map.css';

const ink='#153e55',green='#086957',paper='#d6f0e9';
export function StudyMapPicture({tool:t,step,fraction}:{tool:StudyMap;step:number;fraction:number}){
  return <g textAnchor="middle" fill={ink}>
    {t.rows.map(({name,example},i)=>{
      const y=branchCenter(i,t.rows.length),shown=step>i||step===i&&fraction>.7;
      const span=step>i?1:step===i?fraction:0;
      return <g key={name}>
        <path d={'M179 170C221 170 187 '+y+' 230 '+y} stroke={shown?green:'#85a3b0'} strokeWidth="4" fill="none"/>
        <rect x="226" y={y-28} width="207" height="56" rx="14" fill={shown?paper:'#e8f1f6'}/>
        <text x="330" y={y+10} fontSize="31">{name}</text>
        <path d={'M433 '+y+'h'+35*span} stroke={green} strokeWidth="4"/>
        <rect x="468" y={y-28} width="322" height="56" rx="14" fill={shown?'#ffedc4':'#f5f7f8'}/>
        <text x="629" y={y+10} fontSize="28">{shown?example:'？'}</text>
      </g>;
    })}
    <rect x="10" y="123" width="171" height="94" rx="17" fill={green}/>
    <text x="96" y="181" fontSize="31" fill="#fff">{t.topic}</text>
  </g>;
}

type Mark={points:Point[];word?:string};
type Pen=PointerEvent<SVGSVGElement>;
function at(e:Pen,word?:string){
  const m=e.currentTarget.getScreenCTM();
  if(!m||!m.a||!m.d)return;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
  return mapPoint(p.x,p.y,word);
}
function MapMark({stroke:{points,word}}:{stroke:Mark}){
  const [x,y]=points[0];
  if(!word)return <path d={'M'+points.join('L')+'l.01 0'} fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth="5"/>;
  const width=wordWidth(word);
  return <g>
    <rect x={x-width/2} y={y-31} width={width} height="62" rx="13" fill={paper} stroke={green} strokeWidth="2"/>
    <text x={x} y={y+13} fill={green} fontSize="40" textAnchor="middle">{word}</text>
  </g>;
}

export function MapDraft({tool:t}:{tool:StudyMap}){
  const [word,select]=useState<string|undefined>(t.topic);
  const [marks,save]=useState<Mark[]>([]),[index,seek]=useState(0);
  const [live,show]=useState<Mark>();
  const pen=useRef<{id:number;type:string;stroke:Mark}>();
  function cancel(){
    pen.current=undefined;show(undefined);
  }
  function start(e:Pen){
    if(e.button!==0||pen.current&&(e.pointerType!=='pen'||pen.current.type!=='touch'))return;
    const p=at(e,word);
    if(!p)return;
    capturePencil(e);
    const stroke={points:[p],word};
    pen.current={id:e.pointerId,type:e.pointerType,stroke};
    show(stroke);
  }
  function move(e:Pen){
    const current=pen.current;
    if(!current||current.id!==e.pointerId)return;
    const {word,points}=current.stroke,p=at(e,word);
    if(!p)return;
    const [x,y]=points.at(-1)!;
    if(p[0]===x&&p[1]===y)return;
    current.stroke={word,points:word?[p]:[...points,p]};
    show(current.stroke);
  }
  function finish(e:Pen){
    const current=pen.current;
    if(!current||current.id!==e.pointerId)return;
    move(e);
    save([...marks.slice(0,index),current.stroke]);seek(index+1);
    select(undefined);cancel();
  }
  const visible=marks.slice(0,index);
  if(live)visible.push(live);
  return <div className="bk-map-draft">
    <div role="group" aria-label="选词卡">
      {[t.topic,...t.rows.map(r=>r.name)].map(name=><button type="button" key={name} aria-pressed={word===name}
        onClick={()=>select(word===name?undefined:name)}>{name}</button>)}
    </div>
    <div role="status">{word?'点纸面放上「'+word+'」':'用手指或笔连线，写自己的例子'}</div>
    <svg viewBox="0 0 800 540" role="img" aria-label="我的知识图草稿" onPointerDown={start} onPointerMove={move}
      onPointerUp={finish} onPointerCancel={e=>{if(pen.current?.id===e.pointerId)cancel()}}
      onLostPointerCapture={e=>{if(pen.current?.id===e.pointerId)cancel()}}>
      {/* 连线端点可以伸进词卡里，名称始终可读。 */}
      {visible.map((stroke,i)=>!stroke.word&&<MapMark key={i} stroke={stroke}/>)}
      {visible.map((stroke,i)=>stroke.word&&<MapMark key={i} stroke={stroke}/>)}
    </svg>
    <div>
      <button type="button" aria-pressed={!word} onClick={()=>select(undefined)}>手写</button>
      <button type="button" disabled={index===0} onClick={()=>seek(index-1)}>撤回</button>
      <button type="button" disabled={index===marks.length} onClick={()=>seek(index+1)}>重做</button>
    </div>
    <small>草稿只在这一讲保留</small>
  </div>;
}
