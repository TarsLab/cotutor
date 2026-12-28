/** 运动跟学保留起点和两个标记。拖动试摆副本不翻面。旋转题可以自己转向，点选涂色另记一笔。 */
import { useState } from 'react';
import { moving, origin, partners, travel, trialTurn, turnStep, type Motion, type Overlay, type Pose } from '../../schema/book-math-motion.ts';
import { mathSelections, toggleChoice, type MathBlank } from '../../schema/book-math-options.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { DotBoard } from './book-math-points.tsx';
import './book-math-motion.css';

const ink='#224e67', blue='#176e94', green='#087366', fire='#c5462f';
const translate=([x,y]:Point)=>'translate('+x+' '+y+')';
function Carriage({item}:{item:Motion['item']}) {
  return <g transform={item==='slide'?'rotate(-25.75)':undefined} stroke={ink} strokeWidth="3">
    <rect x="-63" y="-51" width="126" height="102" rx={item==='box'?3:11} fill="#cdeced"/>
    {item==='lift'?<>
      <path d="M0 -51V51" stroke={ink}/><path d="M-15 -9V9M15 -9V9" strokeLinecap="round" strokeWidth="5"/>
      <rect x="-21" y="-71" width="42" height="20" rx="4" fill={blue}/>
    </>:item==='box'?<path d="M-14 -50H14V-22L0 -30L-14 -22Z" fill="#eda946"/>:
      <path d="M-42 18H38M-24 3L-40 18L-24 33" fill="none" stroke={green} strokeWidth="6"/>}
    <circle cx="-53" cy="-41" r="9" fill="#ef9342"/>
    <circle cx="53" cy="41" r="9" fill="#0c897c"/>
  </g>;
}
export function SpinShape({item}:{item:Motion['item']}) {
  if (item==='clock') return <path d="M0 10V-94M-12 -85L0 -113L12 -85Z" fill={ink} stroke={ink} strokeWidth="9" strokeLinejoin="round"/>;
  if (item==='quarter') return <g>
    <circle r="114" fill="#fafdff" stroke={ink} strokeWidth="4"/>
    <path d="M0 0H-114A114 114 0 0 1 0 -114Z" fill="#78d5c9"/>
    <path d="M-114 0H114M0 -114V114" stroke={ink} strokeWidth="4"/>
  </g>;
  if (item==='triangle') return <path d="M-82 -82V82H82Z" strokeWidth="4" stroke={ink} fill="#abe1db"/>;
  if (item==='wind') return <>{[0,90,180,270].map((a,i)=>
    <g key={a} transform={'rotate('+a+')'}><path d="M0 0Q-28 -71 0 -123L62 -61Z"
      fill={['#f6bb49','#64bdaf','#e97759','#6daed2'][i]} stroke={ink} strokeWidth="2"/>
      <path d="M0 0L0 -122Q14 -60 62 -61Z" fill="#fff" opacity=".34"/></g>)}</>;
  if (item==='rotor') return <>{[0,120,240].map(a=>
    <path key={a} d="M-5 0L-10 -126Q6 -134 13 -121L8 0Z" transform={'rotate('+a+')'} fill={a?blue:fire} stroke={ink} strokeWidth="2"/>)}</>;
  return <>
    <circle r="116" fill={item==='top'?'#eff7fb':'#fbf7e1'} stroke={ink} strokeWidth="5"/>
    {[0,45,90,135].map(a=><path key={a} d="M0 -115V115" stroke={item==='top'?'#9ac9d0':'#da9f25'} strokeWidth="5" transform={'rotate('+a+')'}/>)}
    {item==='top'&&[36,76].map(r=><circle key={r} r={r} fill="none" stroke={blue} strokeWidth="3"/>)}
  </>;
}

export function MotionPicture({tool,step,fraction}:{tool:Motion;step:number;fraction:number}) {
  const [a,b,c]=travel(tool);
  const t=step===0?0:step===1?fraction:1;
  if (!c) {
    const pos=moving(a,b,t), slope=tool.item==='slide';
    const r=slope?65:53, s=slope?14:41;
    return <>
      <g opacity=".18" transform={translate(a)}><Carriage item={tool.item}/></g>
      <g opacity=".3" transform={translate(b)}><Carriage item={tool.item}/></g>
      {[-1,1].map(i=><g key={i} transform={translate([r*i,s*i])}>
        <path d={'M'+a.join(' ')+'L'+b.join(' ')} stroke="#889fa9" strokeDasharray="6 6" strokeWidth="3"/>
        <path d={'M'+a.join(' ')+'L'+pos.join(' ')} stroke={i<0?'#d58225':green} strokeWidth="5"/>
        <circle cx={a[0]} cy={a[1]} r="7" fill={i<0?'#d58225':green}/>
      </g>)}
      <g transform={translate(pos)}><Carriage item={tool.item}/></g>
    </>;
  }
  const sign=tool.reverse?-1:1, theta=90*t*sign, clock=tool.item==='clock';
  const end=[115*Math.sin(theta*Math.PI/180),-115*Math.cos(theta*Math.PI/180)];
  return <g transform={translate(a)}>
    {clock && <>
      <circle r="147" stroke={blue} strokeWidth="4" fill="#fbfdfd"/>
      {Array.from({length:12},(_,i)=><text key={i} x={126*Math.sin(i*Math.PI/6)} y={8-126*Math.cos(i*Math.PI/6)}
        fontSize="23" fill={ink} textAnchor="middle">{i||12}</text>)}
    </>}
    <g transform={'rotate('+theta+')'}><SpinShape item={tool.item}/></g>
    <path d={'M0 -115A115 115 0 0 '+(sign>0?1:0)+' '+end.join(' ')} fill="none" stroke={fire} strokeWidth="5"/>
    <circle cx={end[0]} cy={end[1]} r="8" fill="#f08240" stroke={fire} strokeWidth="3"/>
    <circle r="11" fill="#faf5c9" stroke={green} strokeWidth="5"/>
    <text x="-275" y="-8" fill={green} fontSize="28" textAnchor="middle">中心</text>
    <path d="M-311 7H-146" stroke={green} strokeWidth="3" strokeDasharray="6 6"/>
    <circle cx="-275" cy="35" r="8" fill="#faf5c9" stroke={green} strokeWidth="4"/>
    <text x="270" y="-8" fill={fire} fontSize="28" textAnchor="middle">看标记</text>
    <circle cx="270" cy="25" r="8" fill="#f08240" stroke={fire} strokeWidth="3"/>
  </g>;
}

function Piece({item,pose,source=false,on=false,ghost=false}:{item:Overlay['item'];pose:Pose;source?:boolean;on?:boolean;ghost?:boolean}) {
  const {x,y,angle,flip}=pose;
  const color=source?'#ed765c':on?'#7dd4c7':'#fbfcf9', line=source?'#aa3d30':on?green:ink;
  return <g transform={translate([x,y])+' rotate('+angle+') scale('+(flip?-1:1)+' 1)'} opacity={ghost ? .54 : 1}
    strokeWidth="3.2" strokeLinejoin="round">
    {item==='triangle'?<>
      <path d="M-28 45H28V-45Z" fill={color} stroke={line}/>
      <circle cx="12" cy="17" r="9" fill="white" stroke={line} strokeWidth="2.5"/>
    </>:item==='fish'?<>
      <path d="M-25 0Q-45 -3 -61 -21L-56 0L-61 21Q-42 7 -25 0M-17 -11Q-8 -33 15 -32L20 -15M0 14L16 32L24 11"
        fill={color} stroke={line}/>
      <path d="M-35 0Q20 -48 62 0Q20 47 -35 0Z" fill={color} stroke={line}/>
      <path d="M29 -18Q16 0 29 18" fill="none" stroke={line}/>
      <circle cx="42" cy="-5" r="4.2" fill={ink}/>
    </>:<>
      <rect x="-40" y="-17" width="80" height="54" fill={on?'#a6e4d8':'#fffdf5'} stroke={line}/>
      <path d="M-40 -17L0 -44L40 -17Z" fill={source?fire:on?green:'#e9a485'} stroke={line}/>
      <rect x="6" y="2" width="19" height="35" fill="#f1c18a" stroke={line}/>
      <circle cx="11" cy="21" r="2.8" fill={ink}/>
    </>}
  </g>;
}
function Arrangement({tool,picked=[]}:{tool:Overlay;picked?:string[]}) {
  return <>{tool.poses.map((p,i)=><g key={i}>
    <Piece item={tool.item} pose={p} source={i===tool.from} on={picked.includes(String(i+1))}/>
    <text x={p.x} y={p.y+(tool.item==='fish'?71:69)} textAnchor="middle" fontSize="25" fontWeight="600"
      fill={i===tool.from?fire:ink}>{i+1}</text>
  </g>)}</>;
}
export function OverlayPicture({tool,step,fraction}:{tool:Overlay;step:number;fraction:number}) {
  const src=tool.poses[tool.from], from=origin(src), to=tool.poses[partners(tool)[step-1]];
  if(tool.turn&&to)return <>
    <Arrangement tool={tool}/>
    <Piece item={tool.item} source ghost pose={{...src,x:to.x,y:to.y,angle:src.angle+fraction*trialTurn(src,to)}}/>
  </>;
  const [x,y]=to?moving(from,origin(to),fraction):from;
  return <>
    <Arrangement tool={tool}/>
    {to && <>
      <path d={'M'+from.join(' ')+'L'+origin(to).join(' ')} fill="none" stroke={fire} strokeWidth="2" strokeDasharray="7 6"/>
      <Piece item={tool.item} pose={{...src,x,y}} source ghost/>
    </>}
  </>;
}
export function OverlayPaper({tool,blank,ink,disabled,id,onChange}:{tool:Overlay;blank:Extract<MathBlank,{kind:'choice'}>;
  ink:Point[][];disabled:boolean;id:string;onChange(ink:Point[][]):void}) {
  const [over,apply]=useState<number>();
  const [angle,rotate]=useState(0);
  function turn(by:number){rotate(a=>(a+by+360)%360)}
  const pick=mathSelections(ink,blank.choices,true), from=tool.from;
  const ghost=(i:number,p:Point)=><g data-paper-nav><Piece item={tool.item} source ghost
    pose={{...tool.poses[i],x:p[0],y:p[1],angle:tool.poses[i].angle+angle}}/></g>;
  return <div className="bk-overlap-pad">
    <p data-paper-nav>{tool.turn?'把红板拖到另一块上，转动副本比一比。点图形选编号。':'拖红色图形比一比。点其他图形涂色，再点一次取消。'}</p>
    <DotBoard id={id} label={blank.label} points={tool.poses.map(origin)} disabled={disabled} radius={66}
      name={i=>i===from?'原图，点按收回副本':'图形'+(i+1)} pressed={i=>i===from?undefined:pick.includes(String(i+1))}
      preview={(i,p)=>i===from?ghost(i,p):null} join={(i,j)=>apply(i===from?j:undefined)}
      select={i=>{apply(undefined);rotate(0);if(i!==from)onChange(toggleChoice(blank,ink,partners(tool).indexOf(i)));}}>
      <Arrangement tool={tool} picked={pick}/>
      {over!==undefined && ghost(from,origin(tool.poses[over]))}
    </DotBoard>
    {over!==undefined && <div className="bk-overlay-try" data-paper-nav>
      {tool.turn&&<>
        <button type="button" onClick={()=>turn(-turnStep)}>向左转</button>
        <button type="button" onClick={()=>turn(turnStep)}>向右转</button>
        <button type="button" onClick={()=>turn(180)}>转半圈</button>
        <button type="button" onClick={()=>rotate(0)}>摆正</button>
      </>}
      <button type="button" onClick={()=>{apply(undefined);rotate(0)}}>收回副本</button>
    </div>}
  </div>;
}
