/** 折纸时只翻动折线一侧，花纹也一起翻。独立作答可连接圆周上的任意两点，不标出能重合的方向。 */
import {useId,useState} from 'react';
import {axisWork,axesInk,type SymmetryAxes} from '../../schema/book-math-symmetry-axes.ts';
import {readDiagonals} from '../../schema/book-math-polygon-fan.ts';
import {along} from '../../schema/book-math-straight.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {FishPicture,FishLab,FourFish} from './book-math-fish.tsx';
import {DotBoard} from './book-math-points.tsx';
const blue='#175688',green='#007267',gold='#a64309',red='#b81f34';
function Paper({tool}:{tool:SymmetryAxes}){
  const {boundary}=axisWork(tool);
  const edge=boundary.join(' ');
  switch(tool.shape){
    case '四条鱼':return <g transform="scale(32)"><FourFish/></g>;
    case '直行标志':return <><circle r="104" fill="#354da6"/><polygon points={edge} fill="white"/></>;
    case '警告标志':return <><polygon points={edge} strokeWidth="10" fill="#ffbe61" stroke="#372a21" strokeLinejoin="round"/>
      <path d="M-9 -22Q0 -38 9 -22 L4 19H-4Z" fill="#2e241e"/><circle cy="39" r="8" fill="#2e241e"/></>;
    case '双喜剪纸':return <>
      {[-1,1].map(s=><g transform={'scale('+s+' 1)'} key={s} fill="none" stroke={red} strokeWidth="6">
        <path d="M0 -35H57 M28 -47V-25 M4 -24H53 M9 -13H48V-2H9Z M15 0L20 11 M42 0L37 11 M0 12H58 M7 24H50V39H7Z"/>
        {Array.from({length:8},(_,i)=><ellipse transform={'rotate('+45*i+' 82 2)'} key={i} cx="82" cy="-15" rx="6" ry="9" strokeWidth="4"/>)}
        <path d="M22 43Q70 68 93 28 M45 47L71 24" strokeWidth="5"/>
      </g>)}
    </>;
    case '对开门':return <><polygon points={edge} fill="#7d3627" stroke="#582523" strokeWidth="7"/>
      {[-1,1].map(s=><g key={s} transform={'scale('+s+' 1)'} fill="none" stroke="#ffc883" strokeWidth="3">
        <path d="M7 -67H70V-5H7Z M7 4H70V67H7Z M7 -46H70M7 -26H70M28 -67V-5M49 -67V-5 M33 16H58V54H33Z"/>
        <circle cx="18" cy="32" r="5"/>
      </g>)}</>;
    default:return <polygon points={edge} fill="#ddedf9" stroke={blue} strokeWidth="4" strokeLinejoin="round"/>;
  }
}
function Fold({tool,angle,t}:{tool:SymmetryAxes;angle:number;t:number}){
  const id=useId();
  return <g transform={'rotate('+angle+')'}>
    {[-1,1].map(k=><g key={k} transform={k===1?'':'scale('+Math.cos(Math.PI*t)+' 1)'} opacity={k===1?1:.76}>
      <clipPath id={id+k}><rect x={k===1?0:-145} y="-145" width="145" height="290"/></clipPath>
      <g clipPath={'url(#'+id+k+')'}><g transform={'rotate('+(-angle)+')'}><Paper tool={tool}/></g></g>
    </g>)}
  </g>;
}
function Dots({ps,mark}:{ps:Point[];mark?:number}){
  return <>{ps.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={mark===i?13:7} stroke="white" strokeWidth="2" fill={mark===i?gold:blue}/>)}</>;
}
function trace(a:Point,b:Point,key:number,focus=false){
  return <path d={'M'+a+'L'+b} key={key} stroke={focus?gold:green} strokeWidth="4" strokeDasharray="9 5" fill="none"/>;
}
export function SymmetryAxesPicture({tool,step,fraction}:{tool:SymmetryAxes;step:number;fraction:number}){
  if(tool.target)return <FishPicture target={tool.target} step={step} fraction={fraction}/>;
  const {lines,points,n}=axisWork(tool),i=Math.floor(step/2),p=lines[i],fold=step%2===1;
  const done=step+fraction>=lines.length*2+1;
  return <>
    <g transform="translate(233 170)">
      {p&&fold?<Fold tool={tool} angle={180*p[0]/n} t={fraction}/>:<Paper tool={tool}/>}
      {p&&trace(points[p[0]],along(points[p[0]],points[p[1]],fold?1:fraction),i,true)}
      <Dots ps={points}/>
    </g>
    <g transform="translate(585 170) scale(.8)">
      <Paper tool={tool}/>
      {lines.slice(0,Math.floor((step+fraction)/2)).map(([a,b],j)=>trace(points[a],points[b],j))}
    </g>
    <g fill={blue} fontSize="26" textAnchor="middle">
      <text x="585" y="39">{tool.shape}</text>
      <text x="585" y="320">{done?'共 '+lines.length+' 条对称轴':'展开看折痕'}</text>
    </g>
  </>;
}
export function SymmetryAxesLab({tool,id,ink,disabled,onChange}:{
  tool:SymmetryAxes;id:string;ink:Point[][];disabled:boolean;onChange(v:Point[][]):void
}){
  const [start,choose]=useState<number>(),{n,points}=axisWork(tool);
  if(tool.target)return <FishLab target={tool.target}/>;
  const edges=readDiagonals(2*n,ink)??[];
  const connect=(a:number,b:number)=>{
    choose(undefined);if(a===b)return;
    const j=edges.findIndex(([x,y])=>x===Math.min(a,b)&&y===Math.max(a,b));
    onChange(axesInk(j<0?[...edges,[a,b]]:edges.filter((_,i)=>i!==j)));
  };
  return <div style={{width:'100%',maxWidth:384}}>
    <p data-paper-nav>点两个蓝点或拖动来画线。再连一次就擦掉。</p>
    <DotBoard label={'画出'+tool.shape+'的对称轴'} id={id} points={points.map(([x,y])=>[x+160,y+160])}
      width={320} height={320} radius={33} name={i=>'从正上方顺时针数第'+(i+1)+'点'} disabled={disabled} join={connect}
      pressed={i=>start===i} select={i=>start===undefined?choose(i):connect(start,i)}>
      <g transform="translate(160 160)">
        <Paper tool={tool}/>
        {edges.map(([a,b],i)=>trace(points[a],points[b],i))}
        <Dots ps={points} mark={start}/>
      </g>
    </DotBoard>
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled||!edges.length&&start===undefined}
        onClick={()=>start===undefined?onChange(axesInk(edges.slice(0,-1))):choose(undefined)}>退一步</button>
      <button type="button" disabled={disabled||!edges.length&&start===undefined}
        onClick={()=>{choose(undefined);onChange([]);}}>重新画</button>
    </div>
  </div>;
}
