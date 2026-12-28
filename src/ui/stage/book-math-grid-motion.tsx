/** 跟学先标对应点，最后连线或整体平移。独立作图保持书上的格数，小屏可用方向键微调落笔点。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {gridWork,readGridLines,type GridMotion} from '../../schema/book-math-grid-motion.ts';
import {along} from '../../schema/book-math-straight.ts';
import {Fish,FourFish} from './book-math-fish.tsx';
import {DotBoard} from './book-math-points.tsx';

const graphite='#153e62',rust='#b14405',green='#007163';
type Plot={m:GridMotion['map'];at(p:Point):Point};
function Lines({paths,at,color,ghost=false}:{paths:Point[][];at:Plot['at'];color:string;ghost?:boolean}){
  return <g fill="none" stroke={color} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={ghost?'5 6':undefined}>
    {paths.map((p,i)=><polyline key={i} points={p.map(at).join(' ')}/>)}
  </g>;
}
function Sheet({m,at}:Plot){
  const {width:w,height:h,axis,turn}=m;
  const top=typeof axis==='number'?axis:axis==='反斜'?w:0,base=typeof axis==='number'?axis:w-top;
  return <>
    <g stroke="#96c7db" strokeWidth="1.2">
      {Array.from({length:h+1},(_,i)=><path key={i} d={'M'+at([0,i])+'L'+at([w,i])}/>)}
      {Array.from({length:w+1},(_,i)=><path key={i} d={'M'+at([i,0])+'L'+at([i,h])}/>)}
    </g>
    {axis&&<path d={'M'+at([top,0])+'L'+at([base,h])}
      stroke="#bb3242" strokeWidth="3" strokeDasharray="9 5"/>}
    {m.dotted&&<Lines paths={gridWork(m).translations[0].target} color="#677c8b" at={at} ghost/>}
    {m.fish?<g transform={'translate('+at([7,4])+') scale('+(at([8,4])[0]-at([7,4])[0])+')'}>
      <FourFish numbers angle={0}/>
    </g>:<Lines paths={m.paths} at={at} color={graphite}/>}
    {turn&&<g transform={'translate('+at(turn.center)+')'}>
      <circle r="6" fill={rust}/><text x={turn.center[0]===w?-19:10} y={turn.center[1]===h?-8:21}
        fontSize="21" fontWeight="bold" fill={rust} stroke="white" strokeWidth="3" paintOrder="stroke">{turn.name}</text>
    </g>}
  </>;
}
function Mark({at:[x,y],color=rust}:{at:Point;color?:string}){
  return <circle cx={x} cy={y} r="7" fill={color} stroke="white" strokeWidth="1.5"/>;
}
export function GridMotionPicture({tool:{map:m},step,fraction}:{tool:GridMotion;step:number;fraction:number}){
  const {pairs,other,translations,place:at}=gridWork(m),p=step+fraction;
  if(m.turn){
    const c=at(m.turn.center),sign=m.turn.way==='逆'?-1:1;
    return <>
      <Sheet m={m} at={at}/>
      {pairs.map(({from,to},i)=>{
        if(p<=1+i)return null;
        const f=Math.min(1,p-1-i),angle=f*sign*Math.PI/2;
        const [x,y]=at(from),dx=x-c[0],dy=y-c[1];
        const pos:Point=f===1?at(to):[c[0]+dx*Math.cos(angle)-dy*Math.sin(angle),c[1]+dx*Math.sin(angle)+dy*Math.cos(angle)];
        const r=Math.hypot(dx,dy);
        return <g key={i}>
          {p<=i+2&&<g fill="none" stroke={rust} strokeWidth="3">
            <path strokeDasharray="5 4" d={'M'+c+'L'+[x,y]+'A'+r+' '+r+' 0 0 '+(sign>0?1:0)+' '+pos}/>
            <path d={'M'+c+'L'+pos}/>
          </g>}
          <Mark at={pos}/>
        </g>;
      })}
      {p>pairs.length+1&&<g transform={'rotate('+(sign*90*Math.min(1,p-pairs.length-1))+' '+c.join(' ')+')'}>
        <Lines paths={m.paths} at={at} color={green}/>
      </g>}
    </>;
  }
  const shift=pairs.length?pairs.length+2:1;
  return <>
    <Sheet m={m} at={at}/>
    {p>0&&<Mark at={at(m.paths[0][0])}/>}
    {pairs.map(({from,to},i)=>{
      if(p<=1+i)return null;
      const a=at(from),b=at(to),end=along(a,b,Math.min(1,p-1-i));
      return <g key={i}>
        {p<shift&&<path d={'M'+a+'L'+end} stroke={rust} strokeWidth="2.7" strokeDasharray="5 4" fill="none"/>}
        <Mark at={a} color={graphite}/><Mark at={end}/>
      </g>;
    })}
    {p>pairs.length+1&&<g opacity={Math.min(1,p-pairs.length-1)}><Lines paths={other} color={green} at={at}/></g>}
    {translations.map(({from,start,dx,dy},i)=>{
      if(p<=shift+i)return null;
      const f=Math.min(1,p-shift-i),pos=([x,y]:Point)=>at([x+dx*f,y+dy*f]);
      return <g key={i}>
        <path d={'M'+at(from)+'L'+pos(from)} fill="none" stroke={rust} strokeDasharray="6 4" strokeWidth="2.6"/>
        {m.fish?<g transform={'translate('+pos([7,4])+') scale('+(at([8,4])[0]-at([7,4])[0])+')'}><Fish focus/></g>:
          <Lines paths={start} at={pos} color={f<1?rust:green}/>}<Mark at={pos(from)}/>
      </g>;
    })}
  </>;
}

export function GridMotionLab({tool:{map:m},id,ink,disabled,onChange,free=false,background,label}:{
  free?:boolean;background?:Point[][];label?:string;
  tool:GridMotion;id:string;ink:Point[][];disabled:boolean;onChange(v:Point[][]):void
}){
  const [start,choose]=useState<number>(),[cursor,aim]=useState<number>();
  const n=m.width+1,size=n*(m.height+1);
  const at=([x,y]:Point):Point=>[24+x*36,24+y*36];
  const point=(i:number):Point=>[i%n,Math.floor(i/n)];
  const points=Array.from({length:size},(_,i)=>at(point(i)));
  const [placing,mode]=useState(false);
  const strokes=readGridLines(m,ink)??[],edges=strokes.filter(p=>p.length===2);
  const eye=strokes.find(p=>p.length===1)?.[0];
  const markEye=(i:number)=>{
    if(disabled)return;
    const q=point(i);
    if(edges.length<256)onChange(eye&&eye[0]===q[0]&&eye[1]===q[1]?edges:[...edges,[q]]);
    mode(false);
  };
  function connect(a:number,b:number){
    choose(undefined);if(a===b)return;
    const key=([x,y]:Point)=>x+n*y;
    const i=strokes.findIndex(([p,q])=>q&&(key(p)===a&&key(q)===b||key(q)===a&&key(p)===b));
    if(i>=0)onChange(strokes.filter((_,j)=>j!==i));
    else if(strokes.length<256)onChange([...strokes,[point(a),point(b)]]);
  }
  const select=(i:number)=>placing?markEye(i):start===undefined?choose(i):connect(start,i);
  const empty=!strokes.length&&start===undefined;
  return <div style={{width:'100%',maxWidth:Math.min(785,n*48)}}>
    <p data-paper-nav>点两个交点或拖动连线，重复连可擦掉。需要微调时用方向键。</p>
    <DotBoard label={label??(free?'自由画方格纸':'方格作图')} id={id} points={points} width={m.width*36+48} height={m.height*36+48}
      radius={23} disabled={disabled} name={i=>'左上角往右'+i%n+'格，往下'+Math.floor(i/n)+'格'}
      join={placing?undefined:connect} pressed={i=>start===i} select={i=>cursor===undefined?select(i):aim(i)}>
      <Sheet m={free?{width:m.width,height:m.height,paths:[]}:m} at={at}/>
      {background&&<Lines paths={background} at={at} color="#7996a8"/>}
      <Lines paths={edges} at={at} color={green}/>
      {eye&&<circle cx={at(eye)[0]} cy={at(eye)[1]-10} r="3.7" stroke={green} strokeWidth="2.5" fill="white"/>}
      {start!==undefined&&<Mark at={points[start]}/>}
      {cursor!==undefined&&<circle cx={points[cursor][0]} cy={points[cursor][1]} r="12" stroke={rust} strokeWidth="4" fill="none"/>}
    </DotBoard>
    {m.fish&&<div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled} aria-pressed={placing}
        onClick={()=>{choose(undefined);mode(!placing);}}>{placing?'改画线段':'贴鱼眼'}</button>
      {placing&&<span>点新鱼头最下方的顶点</span>}
    </div>}
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled} aria-pressed={cursor!==undefined}
        onClick={()=>aim(cursor===undefined?(start??Math.floor(size/2)):undefined)}>方向键</button>
      <button type="button" disabled={disabled||empty}
        onClick={()=>start===undefined?onChange(strokes.slice(0,-1)):choose(undefined)}>退一步</button>
      <button type="button" disabled={disabled||empty} onClick={()=>{mode(false);choose(undefined);onChange([]);}}>重新画</button>
    </div>
    {cursor!==undefined&&<div className="bk-math-options" data-paper-nav>
      {[-1,-n,n,1].map((delta,i)=><button type="button" key={i} aria-label={'向'+'左上下右'[i]+'一格'}
        disabled={disabled||[cursor%n===0,cursor<n,cursor>=size-n,cursor%n===n-1][i]}
        onClick={()=>aim(cursor+delta)}>{'←↑↓→'[i]}</button>)}
      <button type="button" disabled={disabled} onClick={()=>select(cursor)}>{placing?'贴在这里':start===undefined?'定起点':'连到这里'}</button>
    </div>}
  </div>;
}
