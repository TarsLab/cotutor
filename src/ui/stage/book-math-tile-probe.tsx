/** 先围一个顶点，再在同一个无限铺面的局部查看接缝。编号指原图中哪个角转到中心，同一角始终同号。 */
import {useMemo,useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {tileAnswers,testTiles,type TileProbe,type TilePiece} from '../../schema/book-math-tile-probe.ts';
const colors=['#79cabc','#ffd38a','#8bb9de','#dfadcc'],ink='#184461',teal='#076b60';
const ray=([x,y]:Point,r:number)=>[r*x/Math.hypot(x,y),r*y/Math.hypot(x,y)];
function Tag({piece,zoom}:{piece:TilePiece;zoom:number}){
  const {vertex:i,ps}=piece;
  if(i<0)return null;
  const u=ray(ps[(i+1)%ps.length],1),v=ray(ps[(i+ps.length-1)%ps.length],1);
  const [x,y]=ray([u[0]+v[0],u[1]+v[1]],Math.min(48,zoom*.44));
  const r=Math.min(31,zoom*.28);
  return <g>
    <path d={'M'+ray([u[0],u[1]],r)+'A'+r+','+r+' 0 0 1 '+ray([v[0],v[1]],r)} fill="none" stroke="#b8341a" strokeWidth="2.5"/>
    <text x={x} y={y+6} fontSize="20" fontWeight="bold" fill={ink} stroke="white" strokeWidth="3" paintOrder="stroke" textAnchor="middle">{i+1}</text>
  </g>;
}
function Tiles({tool:t,all=false,n,skew=0,arcs=false}:{tool:TileProbe;all?:boolean;n:number;skew?:number;arcs?:boolean}){
  const {name}=t,circle=name==='圆',pent=name==='正五边形';
  const pieces=useMemo(()=>testTiles(name,skew),[name,skew]);
  const radial=circle?pieces.filter(p=>p.ps[0].every(v=>Math.abs(v)<1.1)):pieces.filter(p=>p.vertex>=0);
  if(!circle&&!pent)radial.sort((a,b)=>{
    const bearing=(p:TilePiece)=>{const [x,y]=p.ps[(p.vertex+1)%p.ps.length];return (Math.atan2(y,x)+Math.PI*2)%(Math.PI*2);};
    return bearing(a)-bearing(b);
  });
  const spread=all&&!pent;
  const zoom=spread?71:pent?84:name==='三角形'?120:circle?135:99;
  const selected=spread?pieces.filter(p=>p.ps.some(([x,y])=>Math.abs(x)<4.3&&Math.abs(y)<3.6)):radial.slice(0,n);
  return <svg role="img" aria-label={name+'的拼合情况'} viewBox="-232 -170 464 340" overflow="hidden">
    <rect x="-232" y="-170" width="464" height="340" fill="#fff9ef"/>
    {selected.map((p,i)=><g key={i} fill={colors[spread?p.shade:i%4]} fillOpacity={pent&&i===3?.65:1} stroke={ink}
      strokeWidth="2.3" strokeLinejoin="round">
      {circle?<circle cx={p.ps[0][0]*zoom} cy={p.ps[0][1]*zoom} r={zoom/2}/>:
        <polygon points={p.ps.map(([x,y])=>[x*zoom,y*zoom]).join(' ')}/>}
    </g>)}
    {arcs&&!spread&&!circle&&!pent&&selected.map((p,i)=><Tag key={i} piece={{...p,ps:p.ps.map(([x,y])=>[x*zoom,y*zoom])}} zoom={zoom}/>)}
    {arcs&&!circle&&<circle cx="0" cy="0" r="5" fill="#b73719" stroke="white" strokeWidth="2"/>}
  </svg>;
}
export function TileProbePicture({tool:t,step,fraction}:{tool:TileProbe;step:number;fraction:number}){
  const p=step+fraction,a=tileAnswers(t),pent=t.name==='正五边形',circle=t.name==='圆';
  const goal=circle?4:pent?3:Number(a.keys[0]);
  const n=p<1?1:p<2?Math.min(goal,2+Math.floor((goal-2)*(p-1))):pent&&p>=3?4:goal;
  const title=p>=4?a.demo.at(-1):p<1?'先放一块':p<2?'沿着边接起来':p<3?circle?'看圆和圆之间':'看一个顶点周围':pent?'再添一块':'再铺开看看';
  return <g>
    <svg x="28" y="4" width="420" height="313" viewBox="0 0 464 340">
      <Tiles tool={t} all={p>=3} n={n} arcs={p>=2&&p<3.5} skew={circle&&p>=3?1:0}/>
    </svg>
    <g textAnchor="middle" fill={ink}>
      <text x="617" y="83" fontSize="31">{t.name}</text>
      <text x="617" y="159" fontSize={Math.min(25,294/title!.length)} fill={teal}>{title}</text>
      {p>=4&&<text x="617" y="234" fontSize={Math.min(25,328/a.demo[0].length)}>{a.demo[0]}</text>}
      {pent&&p>=1&&p<4&&<text x="617" y="234" fontSize="25">每个角108°</text>}
    </g>
  </g>;
}
export function TileProbeLab({tool:t}:{tool:TileProbe}){
  const [n,more]=useState(1),[spread,view]=useState(false),[skew,bend]=useState(0),[arcs,mark]=useState(true);
  const pent=t.name==='正五边形',circle=t.name==='圆',canChange=circle||t.name==='三角形'||t.name==='梯形'||t.name.endsWith('四边形');
  const max=circle||pent?4:Number(tileAnswers(t).keys[0]);
  return <div data-paper-nav style={{width:'100%',maxWidth:480,color:ink,textAlign:'center'}}>
    <Tiles tool={t} all={spread} n={n} arcs={arcs} skew={skew/100}/>
    <div className="bk-math-options">
      <button type="button" disabled={n<=1||spread} onClick={()=>more(n-1)}>拿走一块</button>
      <button type="button" disabled={n>=max||spread} onClick={()=>more(n+1)}>添一块</button>
      {!pent&&<button type="button" aria-pressed={spread} onClick={()=>view(!spread)}>{spread?'回到局部':'铺开看'}</button>}
      {!pent&&!circle&&<button type="button" aria-pressed={arcs} onClick={()=>mark(!arcs)}>{arcs?'收起角号':'标出角号'}</button>}
    </div>
    {canChange&&<label style={{display:'flex',gap:8,alignItems:'center',justifyContent:'center',marginTop:9}}>
      {circle?'错开各行':'改变形状'}<input type="range" min={circle?0:-100} max={100} value={skew} onChange={e=>bend(+e.target.value)}
        style={{width:'50%',accentColor:teal}}/>
    </label>}
    {!pent&&!circle&&!spread&&arcs&&<div style={{fontSize:'.88em'}}>数字是原来角的编号</div>}
  </div>;
}
