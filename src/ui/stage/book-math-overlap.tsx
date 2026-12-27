/** 两根竿共享一段长度，两张纸共享一个角。试移和跟学按同一比例作图，只标题目给出的尺寸。 */
import { overlapActions,rodLabel,rodShape,type Overlap } from '../../schema/book-math-overlap.ts';
import { MathTrial } from './book-math-trial.tsx';

const ink='#21485f',green='#096858',amber='#9a471b',aqua='#a6e0d0',blue='#a4cdea',gold='#ffda86';
const clip=(n:number)=>Math.max(0,Math.min(n,1));
type Rods=Exclude<Overlap,{mode:'叠角'}>;

function Poles({t,s}:{t:Rods;s:number}){
  const p=rodShape(t),deep=t.mode==='探深';
  const join=deep?1:clip(s-1),x=p.start+(p.end-p.start)*join;
  const shared=Math.max(0,p.base+p.left-x),total=p.end+p.right-p.base;
  const turn=deep?clip(s-1):0;
  // 两端都沿直线走，缩尺与转角由端点决定，探水途中竿尖也不会伸出画面。
  const dx=(1-turn)*total,dy=turn*256,scale=Math.hypot(dx,dy)/total;
  const angle=Math.atan2(dy,dx)*180/Math.PI;
  const transform='translate('+(p.base+(514-p.base)*turn)+' '+(157-117*turn)+') rotate('+angle+') scale('+scale+' '+(1-.54*turn)+')';
  const water=deep?40+256*t.above/(t.left+t.right-t.overlap):0;
  const z=x-p.base;
  return <g textAnchor="middle" fontSize="36">
    {turn>0&&<g opacity={turn}>
      <rect x="50" y={water} width="700" height={320-water} fill="#d8f1fc" rx="8"/>
      <path d={'M50 '+water+'h700'} stroke="#387fa8" strokeWidth="4"/>
    </g>}
    <g transform={transform} strokeWidth="3" stroke={ink}>
      <rect x="0" y="-26" width={p.left} height="52" rx="6" fill={aqua}/>
      <rect x={z} y="-26" width={p.right} height="52" rx="6" fill={blue}/>
      {shared>0&&<rect x={z} y="-26" width={shared} height="52" fill={gold} stroke={amber}/>}
    </g>
    {turn<.2&&<g opacity={1-turn*5} fill={ink}>
      <text x={p.base+p.left/2} y="66">{rodLabel(t.left)}米</text>
      <text x={x+p.right/2} y="66">{rodLabel(t.right)}米</text>
      <path d={'M'+p.base+' 120v-25h'+p.left+'v25M'+x+' 120v-9h'+p.right+'v9'} stroke={ink} strokeWidth="3" fill="none"/>
      {join===1&&<>
        <text x={Math.max(188,Math.min(612,x+p.common/2))} y="228" fill={amber}>重叠 {rodLabel(t.overlap)} 米</text>
        <path d={'M'+p.base+' 241v17h'+total+'v-17'} stroke={green} strokeWidth="5" fill="none"/>
        <text x={p.base+total/2} y="312" fill={green}>接好的全长</text>
      </>}
    </g>}
    {deep&&turn>.8&&<g opacity={turn*5-4} fill={ink}>
      <text x="236" y={Math.max(39,water-19)}>{'露出 '+rodLabel(t.above)+' 米'}</text>
      <path d={'M555 40h21V'+water+'h-21M555 '+water+'h21V296h-21'} stroke={ink} strokeWidth="4" fill="none"/>
      <text x="660" y={Math.min(312,(water+296)/2+13)} fill={green}>水深</text>
    </g>}
  </g>;
}
function Corners({t,s}:{t:Extract<Overlap,{mode:'叠角'}>;s:number}){
  const l=262,w=l*t.width/t.length;
  const left=150-w/2,bottom=254+w/2,x=left+383*(1-clip(s-1));
  return <g fontSize="35" textAnchor="middle">
    <g stroke={ink} strokeWidth="3">
      <rect x={left} y={bottom-l} width={w} height={l} fill={aqua}/>
      <rect x={x} y={bottom-w} width={l} height={w} fill={blue}/>
      {x<left+w&&<rect x={x} y={bottom-w} width={left+w-x} height={w} fill={gold} stroke={amber}/>}
    </g>
    <text x="150" y={bottom-l+54} fill={ink} fontSize="32">{t.width}</text>
    <text x={left-32} y={bottom-l/2} fill={ink}>{t.length}</text>
    <text x={x+l-45} y="266" fill={ink}>{t.length}</text>
    <text x="505" y="56" fill={ink}>长 {t.length} 厘米　宽 {t.width} 厘米</text>
    {s>=2&&<g fill={amber}>
      <path d="M150 254L372 116h35" stroke={amber} strokeWidth="3" fill="none"/>
      <text x="540" y="128">两块都盖着</text>
      {s>=3&&<text x="563" y="192" fill={green}>这部分只算一次</text>}
    </g>}
  </g>;
}

export function OverlapPicture({tool:t,step,fraction}:{tool:Overlap;step:number;fraction:number}){
  const s=step+fraction;
  return t.mode==='叠角'?<Corners t={t} s={s}/>:<Poles t={t} s={s}/>;
}
export function OverlapLab({tool:t}:{tool:Overlap}){
  return <MathTrial label={t.mode} moves={overlapActions(t).map(a=>a[1])}>
    {(step,fraction)=><OverlapPicture tool={t} step={step} fraction={fraction}/>}
  </MathTrial>;
}
