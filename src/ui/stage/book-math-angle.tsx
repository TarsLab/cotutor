/**
 * 从同一顶点展开两条边。比角时移动整把三角尺，让直角的一条边和图中射线重合。
 * 图中的角只标弧或直角记号，大小由张口判断，三上还不需要读度数。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { angleDiagram, polar, type Angle } from '../../schema/book-math-angle.ts';
import { along } from '../../schema/book-math-straight.ts';

const ink='#193f50',teal='#067468',ochre='#bc5215',blue='#17679b';
const line=(...p:Point[])=>'M'+p.map(q=>q.join(' ')).join('L');
export const arc=(c:Point,r:number,start:number,turn:number)=>
  'M'+polar(c,r,start).join(' ')+'A'+[r,r,0,0,turn>0?0:1,...polar(c,r,start+turn)].join(' ');

function TriSquare({c,size,start,sign}:{c:Point;size:number;start:number;sign:number}){
  const a=polar(c,size,start), b=polar(c,size*.9,start+90*sign);
  const marker=(x:number,y:number)=>polar(polar(c,x,start),y,start+90*sign);
  const edge=size*.13;
  return <>
    <path d={line(c,a,b)+'Z'+line(marker(.18*size,.16*size),marker(.61*size,.16*size),marker(.18*size,.54*size))+'Z'}
      fillRule="evenodd" fill="#c5e4fa" fillOpacity=".85" stroke={blue} strokeWidth="2.4" strokeLinejoin="round"/>
    {Array.from({length:17},(_,i)=><path key={i}
      d={line(marker((i+1)*size/20,0),marker((i+1)*size/20,(i%5===4 ? .1 : .05)*size))}
      fill="none" stroke={blue} strokeWidth="1.6"/>)}
    <path d={line(marker(edge,0),marker(edge,edge),marker(0,edge))} fill="none" stroke={teal} strokeWidth="3.5"/>
  </>;
}

function Fan({center:c,start,radius:r,open}:{center:Point;start:number;radius:number;open:number}){
  const at=(i:number,h:number)=>polar(c,h*r,start+open*i/18);
  return <g>
    {Array.from({length:18},(_,i)=><g key={i}>
      <path d={line(at(i,.38),at(i,1),at(i+1,1),at(i+1,.38))+'Z'} fill={i%2?'#f4b756':'#ffda84'} stroke="#ba7129" strokeWidth="1"/>
      <path d={line(at(i,.82),at(i,1),at(i+1,1),at(i+1,.82))+'Z'} fill={i%2?'#196964':'#27857d'}/>
      <path d={line(c,at(i,.85))} stroke="#8b502b" strokeWidth={i?2:5} strokeLinecap="round"/>
      {i%3===1 && <circle cx={at(i+.5,.91)[0]} cy={at(i+.5,.91)[1]} r="3.3" fill="#fff5d7"/>}
    </g>)}
    <path d={line(c,at(18,1))} stroke="#8b502b" strokeWidth="6" strokeLinecap="round"/>
    <path d={arc(c,r*.26,start,open)} stroke={ochre} strokeWidth="5" fill="none"/>
    <circle cx={c[0]} cy={c[1]} r="11" fill="#fff0b9" stroke="#80502f" strokeWidth="5"/>
  </g>;
}

function Wedge({c,start,turn,r,shade}:{c:Point;start:number;turn:number;r:number;shade:string}){
  const size=Math.abs(turn)>=90?1:Math.cos(turn*Math.PI/180);
  return <path d={line(c,polar(c,r,start),polar(c,r*size,start+turn))+'Z'} fill={shade} stroke={blue}
    strokeWidth="3" strokeLinejoin="round"/>;
}

/** 以折痕为轴，把半张纸旋转半周。两次都绕纸面内的轴折，直的折边始终贴着轴。 */
function FoldRight({progress}:{progress:number}) {
  const first=Math.cos(Math.PI*Math.min(1,progress));
  const second=Math.cos(Math.PI*Math.max(0,Math.min(1,progress-1)));
  const quarter='M0 0H146A146 146 0 0 0 0 -146Z';
  const half='M-146 0A146 146 0 0 0 146 0Z';
  return <g transform="translate(400 170)" stroke={teal} strokeWidth="2.5" strokeLinejoin="round">
    {progress<1 ? <>
      <path d={half} fill="#d6edb7" transform="scale(1 -1)"/>
      <path d={half} fill={first<0?'#a0d39a':'#d6edb7'} transform={'scale(1 '+first+')'}/>
      <path d="M-146 0H146" fill="none" strokeDasharray="6 6"/>
    </> : <>
      <path d={quarter} fill="#a0d39a"/>
      <path d={quarter} fill={second<0?'#74bd9b':'#a0d39a'} transform={'scale('+(-second)+' 1)'}/>
      <path d="M0 0V-146" fill="none" strokeDasharray={progress<2?'6 6':undefined}/>
    </>}
    {progress>=2 && <>
      <path d="M0 -146V0H146" stroke={blue} strokeWidth="5" fill="none"/>
      <path d="M0 -26H26V0" stroke={ochre} fill="none" strokeWidth="4"/>
    </>}
  </g>;
}

export function AnglePicture({tool,step,fraction}:{tool:Angle;step:number;fraction:number}){
  const {first,last,center:c,start,sense,radius,at,fan,square}=angleDiagram(tool);
  const compare=tool.mode==='比角',compose=tool.mode==='拼角';
  const progress=step+fraction, f=(n:number)=>Math.max(0,Math.min(1,progress-n));
  if(tool.mode==='折角') return <FoldRight progress={progress}/>;
  if(fan) return <Fan center={c} start={start} radius={radius} open={sense*(6+(tool.opening-6)*f(1))}/>;
  const moved=f(compare?1:2), second=compare?1:f(square?3:2);
  const reveal=compare?3:square?4:3;
  const right=tool.opening===90;
  const spot=at(tool.opening/2,.37);
  const box=polar(at(0,.115),radius*.115,start+sense*90);
  const placed=progress>=reveal;
  return <g fill={ink} textAnchor="middle">
    {square && (compare || !placed) && <TriSquare c={along([658,177],c,moved)}
      size={109+(.83*radius-109)*moved} start={start} sign={sense}/>}
    {compose && <>
      {f(1)>0 && <Wedge c={c} start={start} turn={sense*tool.split!} r={radius*f(1)} shade="#ffe1ac"/>}
      {second>0 && <Wedge c={c} start={start+sense*tool.split!} turn={sense*(tool.opening-tool.split!)}
        r={radius*second} shade="#aae4d7"/>}
    </>}
    {(compare || f(1)>0) && <path d={line(c,along(c,first,compare?1:f(1)))} fill="none" stroke={compare && progress<2?ink:teal}
      strokeWidth="6" strokeLinecap="round"/>}
    {second>0 && <path d={line(c,along(c,last,second))} fill="none" stroke={compare?ochre:teal} strokeWidth="6" strokeLinecap="round"/>}
    {placed && <path d={right && square ? line(at(0,.115),box,at(90,.115)):arc(c,radius*.23,start,sense*tool.opening)}
      stroke={ochre} strokeWidth="4.5" fill="none"/>}
    {placed && tool.numbered && <text x={spot[0]} y={spot[1]+9} fill={ochre} fontSize="26">1</text>}
    {square && moved===1 && <g fontSize="26" fill={ink}>
      <text x="636" y="124" fill={teal}>顶点重合</text>
      {progress>=2 && <text x="636" y="176">一条边重合</text>}
      {placed && <text x="636" y="228" fill={ochre}>{compare?'再看另一条边':'标上直角记号'}</text>}
    </g>}
    <circle cx={c[0]} cy={c[1]} r="8" fill={ochre}/>
    {tool.vertex && <text x={c[0]} y={c[1]+42} fontSize="30" fontStyle="italic">{tool.vertex}</text>}
  </g>;
}
