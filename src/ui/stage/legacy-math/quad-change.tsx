/** 双笔、遮挡、小棒和纸片操作。滑杆只改变题图，让孩子自己决定什么性质还能保留。 */
import {useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {along,between} from '../../../schema/legacy-math/straight.ts';
import {cornersAt,crossing,firstTrap,hiddenAt,pencilWindow,rods,rotateAround,stickPoints,type QuadChange} from '../../../schema/legacy-math/quad-change.ts';

const dark='#1f525c',accent='#c34d15';
const unit=(n:number)=>Math.min(1,Math.max(0,n));
const paper=(ps:Point[],fill='#d2efe9',color=dark)=><polygon points={ps.join(' ')} fill={fill} stroke={color} strokeWidth="4" strokeLinejoin="round"/>;
const draw=(a:Point,b:Point,color=dark,w=5)=><path d={'M'+a+'L'+b} stroke={color} strokeWidth={w} strokeLinecap="round"/>;
const letter=(p:Point)=><text x={p[0]} y={p[1]-20} textAnchor="middle" fontSize="37" fill={accent}>A</text>;
function Model({mode,u,trial=0,adjacent=false}:{mode:QuadChange['mode'];u:number;trial?:number;adjacent?:boolean}){
  const at=(i:number)=>unit(u-i);
  if(mode==='双笔画线'){
    const row=(x:number)=>[[x,45],[x+140,295]] as [Point,Point];
    return <g>
      {u>=2&&paper(pencilWindow,'#ffda98')}
      {[95,195].map(y=><g key={y}>
        {draw([152,y],[152+493*at(0),y])}
        {u<=1&&<circle cx={152+493*at(0)} cy={y} r="12" fill={dark}/>}
      </g>)}
      {u>=1&&[266,431].map(x=>{
        const [a,b]=row(x),p=along(a,b,at(1));
        return <g key={x}>{draw(a,p,accent)}{u<=2&&<circle cx={p[0]} cy={p[1]} r="12" fill={accent}/>}</g>;
      })}
    </g>;
  }
  if(mode==='揭纸'){
    const p=hiddenAt(trial||2*at(2));
    return <g>
      {Array.from({length:8},(_,i)=><g key={i}>{draw([230+60*i,31],[230+60*i,331],'#a3c2d0',2)}</g>)}
      {Array.from({length:6},(_,i)=><g key={i}>{draw([230,31+60*i],[650,31+60*i],'#a3c2d0',2)}</g>)}
      {paper(p,'#dbede966')}{draw(p[0],p[3],accent,6)}
      <rect x={194-458*at(1)} y="42" width="257" height="257" fill="#9dd6e5" stroke="#619fb4" strokeWidth="2"/>
    </g>;
  }
  if(mode==='点A向右'){
    const p=cornersAt(at(1)+2*at(2)+at(3)),a=p[1];
    return <g>
      {Array.from({length:28},(_,i)=><circle key={i} cx={122+i%7*86} cy={75+Math.floor(i/7)*63} r="5" fill="#9dbccd"/>)}
      {paper(p,'#d0eee455')}{letter(a)}
      <circle cx={a[0]} cy={a[1]} r="10" fill={accent}/>
      {Math.abs(a[0]-552)<.01&&<path d="M532 264v-20h20" fill="none" stroke={accent} strokeWidth="4"/>}
    </g>;
  }
  if(mode==='叠长方形'||mode==='叠三角形'){
    const tri=mode==='叠三角形';
    const {first,second,common}=crossing(tri,(tri?1:-1)*20*at(3),trial-90*(1-at(1)));
    return <g>{paper(first,'#c6e7dd')}{paper(second,'#cfe3f49e','#34668b')}
      {common.length>2&&paper(common,'#f6a899','#983a20')}</g>;
  }
  if(mode==='拼梯形'||mode==='拼直角梯形'){
    const ps=firstTrap(mode==='拼直角梯形');
    return <g>
      {paper(ps)}{paper(ps.map(p=>rotateAround(p,Math.PI*at(2))),'#ffd79dc7',accent)}
      {draw(ps[1],ps[2])}
      <circle cx="400" cy="170" r="7" fill={dark}/>
    </g>;
  }
  const p=stickPoints(mode,at(3),adjacent);
  return <g>{p.map((a,i)=>{
    const b=p[(i+1)%4],n=between(a,b);
    const line=n>200?dark:n>153?'#7154ad':n>100?'#a55711':'#b33856';
    return <g key={i}>{draw(a,b,line,17)}</g>;
  })}
    {p.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="8" fill="#fff4ce" stroke="#416575" strokeWidth="3"/>)}
  </g>;
}
export function QuadChangePicture({tool,step,fraction}:{tool:QuadChange;step:number;fraction:number}) {
  return <Model mode={tool.mode} u={step+fraction}/>;
}
function slider(label:string,value:number,max:number,put:(n:number)=>void) {
  return <label style={{display:'flex',alignItems:'center',justifyContent:'center',gap:9,fontSize:15}}>{label}
    <input aria-label={label} type="range" value={value} min={0} max={max} onChange={e=>put(+e.target.value)}
      style={{width:'54%',minWidth:0,height:35,accentColor:dark}}/>
  </label>;
}
export function QuadChangeLab({tool:{mode}}:{tool:QuadChange}){
  const [n,put]=useState(0),[pos,move]=useState(0),[together,setTogether]=useState(false);
  const step=mode==='点A向右',hidden=mode==='揭纸',overlap=mode.startsWith('叠');
  const sticks=rods.some(t=>t===mode),rotate=mode.startsWith('拼');
  const u=step?(n<=1?1+n:n===2?2.5:n===3?3:4):hidden?1+n/100:mode==='双笔画线'?n/50:(rotate?2:3)+n/100;
  const label=step?'点A向右':hidden?'移开遮纸':overlap?'转动长方形':sticks?'改变夹角':rotate?'绕腰转动':'画两组线';
  return <div data-paper-nav="" style={{width:'min(100%, 510px)',margin:'0 auto',textAlign:'center'}}>
    <svg aria-label={label} viewBox={rotate?'208 0 384 340':sticks?'157 0 490 340':'77 0 646 340'} style={{display:'block',width:'100%'}}>
      <Model mode={mode} u={u} trial={hidden?pos:pos*(1.1-.68*n/100)} adjacent={together}/>
    </svg>
    {slider(label,n,step?4:100,put)}
    {hidden&&slider('移动左下角',pos,3,move)}
    {overlap&&slider('向下移',pos,100,move)}
    {mode==='两长两短'&&<label style={{display:'inline-flex',gap:9,alignItems:'center',minHeight:44}}>
      <input type="checkbox" checked={together} onChange={e=>setTogether(e.target.checked)} style={{width:22,height:22}}/>两根长棒相邻
    </label>}
  </div>;
}
