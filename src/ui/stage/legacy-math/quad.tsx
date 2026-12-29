/** 让孩子自己试着对齐。画面只表达圆规、纸片的实际位置，是否重合由孩子观察后另答。 */
import {useState} from 'react';
import {quadPoints,type Quad} from '../../../schema/legacy-math/quad.ts';
import {along,between} from '../../../schema/legacy-math/straight.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';

const line='#205564',color='#b94c18',dark='#087970';
const clamped=(n:number)=>Math.min(1,Math.max(0,n));
function paper(points:Point[],fill='#d7efeb',stroke=line) {
  return <polygon points={points.join(' ')} fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round"/>;
}
function path(a:Point,b:Point,stroke=line,width=5) {
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={stroke} strokeWidth={width} strokeLinecap="round"/>;
}
function tag(x:number,y:number,s:string,fill=line) {
  return <text x={x} y={y+10} fontSize="30" fontWeight="650" textAnchor="middle" fill={fill}>{s}</text>;
}
function compass(a:Point,b:Point) {
  const c=along(a,b,.5),len=between(a,b);
  const joint:Point=[c[0]+(a[1]-b[1])*99/len,c[1]-Math.abs(b[0]-a[0])*99/len];
  return <g>
    {path(a,joint,dark,10)}{path(joint,b,color,10)}
    {[a,b,joint].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i===2?13:7} fill="#ffefbd" stroke={line} strokeWidth="4"/>)}
  </g>;
}
export function QuadPicture({tool,step,fraction}:{tool:Quad;step:number;fraction:number}) {
  const p=quadPoints(tool),[a,b,c,d]=p,mode=tool.mode;
  const u=step+fraction,k=clamped(u-1);
  if(mode==='辨形')return <g>
    {paper(p)}
    {[0,2,1,3].map((i,j)=>u>j&&<g key={i}>
      {path(p[i],along(p[i],p[(i+1)%4],clamped(u-j)),i%2?color:dark,9)}
    </g>)}
  </g>;
  if(mode==='量长边'||mode==='量斜边'){
    const [l,r,v,w]=mode==='量长边'?[a,b,d,c]:[a,d,b,c];
    const start=along(l,v,clamped(u-2)),end=along(r,w,clamped(u-2));
    return <g>{paper(p)}
      {p.map(([x,y],i)=><g key={i}>{tag(x+(i===0||i===3?-18:18),y+(i<2?-24:25),'ABCD'[i])}</g>)}
      {path(l,r,dark,6)}{u>2&&path(v,w,color,6)}
      {u>=1?compass(start,along(start,end,.45+.55*k)):<circle cx={l[0]} cy={l[1]} r="9" fill={color}/>}
    </g>;
  }
  if(mode==='撕拼'||mode==='拼邻角'){
    const obtuse=mode==='拼邻角';
    const left=along(a,b,.5),bottom=along(d,c,.5);
    const seam=[left,...Array.from({length:11},(_,i):Point=>{
      const [x,y]=along(left,bottom,(i+1)/12);
      return [x+(i%2?10:-9),y];
    }),bottom];
    const dy=-58*Math.sin(k*Math.PI);
    return <g>
      {paper([a,...seam,d])}{obtuse?<>{tag(404,130,'2')}{tag(314,213,'3')}</>:<>{tag(392,103,'4')}{tag(356,235,'1')}</>}
      <g transform={'translate('+(-232*k)+' '+dy+')'}>
        {paper([b,...seam,c],'#ffedc7',color)}
        {obtuse?<>{tag(549,130,'1',color)}{tag(456,213,'135°',color)}</>:<>{tag(557,103,'3',color)}{tag(522,235,'2',color)}</>}
      </g>
      {u>=3&&path([d[0]-74,d[1]],[d[0]+75,d[1]],color,7)}
      {u>=4&&path([a[0]-74,a[1]],[a[0]+75,a[1]],color,7)}
    </g>;
  }
  if(mode==='折腰')return <g>
    {paper([[400,64],b,c,[400,276]])}
    <g transform={'translate(400 0) scale('+Math.cos(k*Math.PI)+' 1) translate(-400 0)'} opacity={1-.5*k}>
      {paper([a,[400,64],[400,276],d],'#ffe3a3',color)}
    </g>
    {tag(554,246,'2')}{k<.5&&tag(400-152*Math.cos(k*Math.PI),246,'1',color)}
    <path d="M400 49V289" stroke={line} strokeDasharray="8 7" strokeWidth="4"/>
    {u>=3&&path(b,c,color,7)}
  </g>;
  const cut=mode==='转半圈';
  const [x,y]=along(a,c,.5);
  return <g>
    {paper(cut?[b,c,d]:[a,c,d])}
    <g transform={'rotate('+(180*k)+' '+x+' '+y+')'}>
      {paper(cut?[a,b,d]:[a,c,d],'#ffcf80bb',color)}
      {cut&&k<.7&&tag(375,126,'4',color)}
    </g>
    <path d={'M'+(cut?d:a)+'L'+(cut?b:c)} stroke={line} strokeDasharray="8 7" strokeWidth="4"/>
    <circle cx={x} cy={y} r="6" fill={line}/>
    {cut&&tag(425,214,'2')}
    {cut&&k>=.99&&tag(478,245,'4',color)}
  </g>;
}
const moves={量长边:'移动圆规',量斜边:'移动圆规',转半圈:'转动纸片',撕拼:'交换位置',拼邻角:'交换位置',折腰:'左右对折',拼尺:'转动三角尺',拼斜图:'转动三角尺',辨形:'依次看对边'};
export function QuadLab({tool}:{tool:Quad}){
  const [n,put]=useState(0);
  const see=tool.mode==='辨形',span=see?4:1,base=tool.mode.startsWith('量')?2:see?0:1;
  const move=moves[tool.mode];
  return <div data-paper-nav="" style={{width:'min(100%, 470px)',margin:'0 auto'}}>
    <svg viewBox={see?'65 12 650 315':tool.mode==='撕拼'||tool.mode==='拼邻角'?'110 1 537 304':
        tool.mode==='转半圈'?'221 0 358 340':'117 7 566 326'} style={{width:'100%',display:'block'}} aria-label={move}>
      <QuadPicture tool={tool} step={base} fraction={span*n/100}/>
    </svg>
    <label style={{display:'flex',gap:10,alignItems:'center',justifyContent:'center',fontSize:15}}>
      {move}<input type="range" min="0" max="100" value={n} aria-label={move} onChange={e=>put(Number(e.target.value))}
        style={{minWidth:0,width:'54%',height:35,accentColor:dark}}/>
    </label>
  </div>;
}
