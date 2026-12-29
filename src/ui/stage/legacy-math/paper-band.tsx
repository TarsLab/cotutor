/** 按空间深度绘制纸带的小片，区分原纸的正反颜色。剪开的间隔为观察放大，保持纸环原来的空间位置。 */
import {useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {bandGroups,bandView,laps,surface,type PaperBand} from '../../../schema/legacy-math/paper-band.ts';

const parts=96;
const outline='#335563';
const stroke=(a:Point,b:Point,c:string,w:number)=><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round"/>;
function Ribbon({mode,p,spin=0}:{mode:PaperBand['mode'];p:number;spin?:number}) {
  const v=bandView(mode,p,spin),glue=mode.endsWith('粘'),paint=mode.endsWith('涂色');
  const strips=glue||paint?1:mode==='沿中线剪'?2:3;
  const groups=bandGroups(!!v.turn,strips),steps=p*laps(mode);
  const tiles=[];
  for(let lane=0;lane<strips;lane++)for(let i=0;i<parts;i++){
    const t=i/parts,u=(i+1)/parts;
    const cut=(k:number)=>steps>t+(k===2?1:0);
    const a=-1+2*lane/strips+(lane&&cut(lane)?.075:0);
    const b=-1+2*(lane+1)/strips-(lane<strips-1&&cut(lane+1)?.075:0);
    const at=(x:number,y:number)=>surface(v,x,y).point;
    const ps=[at(t,a),at(u,a),at(u,b),at(t,b)];
    const [one,two,three,four]=ps;
    const front=(two[0]-one[0])*(four[1]-one[1])-(two[1]-one[1])*(four[0]-one[0])>0;
    const painted=paint&&steps>t+(front?0:1);
    const joined=p===1&&strips>1;
    const fill=joined?(groups[0].includes(lane)?'#53bab2':'#f7b65a'):painted?'#589fd4':front?'#97d6a4':'#f9bbc5';
    const depth=surface(v,(t+u)/2,(a+b)/2).depth;
    tiles.push({depth,face:<g key={lane+'-'+i}>
      <polygon fill={fill} points={ps.join(' ')} stroke={fill} strokeWidth="1.1"/>
      {(lane===0||cut(lane))&&stroke(one,two,outline,2.6)}
      {(lane===strips-1||cut(lane+1))&&stroke(four,three,outline,2.6)}
      {lane<strips-1&&!cut(lane+1)&&i%4<2&&stroke(four,three,'#8c4218',3)}
      {i===0&&stroke(one,four,outline,3)}
      {glue&&i===parts-1&&stroke(two,three,outline,3)}
    </g>});
  }
  const s=steps>=1?steps-1:steps;
  const [x,y]=surface(v,s,strips===3?(steps>=1?1:-1)/3:0).point;
  return <g>
    {tiles.sort((a,b)=>a.depth-b.depth).map(tile=>tile.face)}
    {!glue&&p<1&&<circle cx={x} cy={y} r="10" stroke="white" strokeWidth="4" fill="#ac3a1e"/>}
  </g>;
}
export function PaperBandPicture({tool,step,fraction}:{tool:PaperBand;step:number;fraction:number}){
  return <Ribbon mode={tool.mode} p={Math.min(1,Math.max(0,(step+fraction-1)/2))}/>;
}
export function PaperBandLab({tool:{mode}}:{tool:PaperBand}){
  const [progress,move]=useState(0),[spin,rotate]=useState(0);
  const glue=mode.endsWith('粘'),paint=mode.endsWith('涂色');
  const slider=(name:string,n:number,fn:(v:number)=>void)=><label style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,fontSize:15}}>
    {name}<input type="range" min={0} max={100} value={n} aria-label={name}
      style={{width:'55%',height:35,accentColor:'#14796a'}} onChange={e=>fn(+e.target.value)}/>
  </label>;
  return <div data-paper-nav="" style={{width:'min(100%, 550px)',margin:'0 auto',textAlign:'center'}}>
    <svg viewBox="104 0 592 340" aria-label="转动纸环" style={{width:'100%',display:'block'}}>
      <Ribbon mode={mode} p={progress/100} spin={spin/100}/>
    </svg>
    {slider(glue?'粘合两端':paint?'连续涂色':'沿线剪开',progress,move)}
    {slider('换个方向',spin,rotate)}
    <small>{glue?'看粉色和绿色在接缝处怎样相接。':paint?'笔迹用蓝色表示，看看背面。':'剪缝已放大。剪完后，同色的部分连成一个环。'}</small>
  </div>;
}
