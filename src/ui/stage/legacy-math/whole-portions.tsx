/** 试分器把一整份摆成一格。总量不一定刚好铺满，最后一格用不同的颜色标出实际余量。 */
import {useState} from 'react';
import {portionWork,type WholePortions} from '../../../schema/legacy-math/whole-portions.ts';
const dark='#14465e',sea='#0f7368',orange='#a74913';
function Portions({tool:t,amount,show}:{tool:WholePortions;amount:number;show:boolean}){
  const w=portionWork(t), k=Math.min(w.all,amount*w.each);
  const rest=w.all-(t.goal==='整份'?Math.min(w.used,k):k);
  const n=w.containers,pitch=Math.min(155,695/n),start=(800-pitch*n)/2;
  return <g textAnchor="middle" fill={dark}>
    <text x="400" y="44" fontSize="34">共{t.total}{t.unit}　每{t.item}{t.size}{t.unit}</text>
    <rect x="55" y="72" width="690" height="43" rx="6" fill="#edf2f6" stroke="#9cb0be" strokeWidth="2"/>
    <rect x="55" y="72" width={690*rest/w.all} height="43" rx="6" fill="#a8d5ea"/>
    <text x="400" y="158" fontSize="31">{t.goal==='整份'?'未成整份 ':'待分 '}{w.fmt(Math.round(rest))}{t.unit}</text>
    {Array.from({length:n},(_,i)=>{
      const ratio=Math.max(0,Math.min(1,k/w.each-i)),h=83*ratio,x=start+pitch*i+1;
      return ratio>0&&<g key={i}>
        <rect x={x} y={264-h} width={pitch-3} height={h} rx="4" fill={i<w.full?'#96ddd1':'#ffc793'}/>
        <rect x={x} y="181" width={pitch-3} height="83" rx="4" fill="none" stroke={i<w.full?sea:orange} strokeWidth="2"/>
        {pitch>=49&&<text x={x+(pitch-3)/2} y="234" fontSize="27">{i+1}</text>}
      </g>;
    })}
    <text x="400" y="319" fontSize="29" fill={show&&w.left?orange:dark}>
      {show?w.left?'最后余下的'+w.display+t.unit+'不够再凑一整份':'正好分完，没有余量':amount?'看看还够不够一整份':'从总量里取出一份试试'}
    </text>
  </g>;
}
export function WholePortionsPicture({tool,step,fraction}:{tool:WholePortions;step:number;fraction:number}){
  const p=step+fraction,w=portionWork(tool);
  const amount=p<2?Math.min(w.full,Math.max(0,p-1)*w.full):w.full+Math.min(1,p-2);
  return <Portions tool={tool} amount={amount} show={p>=3}/>;
}
export function WholePortionsLab({tool:t}:{tool:WholePortions}){
  const [n,set]=useState(0),w=portionWork(t);
  return <div data-paper-nav style={{width:'100%',maxWidth:540,margin:'auto',textAlign:'center'}}>
    <svg viewBox="0 0 800 340" style={{width:'100%',display:'block'}} role="img" aria-label="按每份的用量试分">
      <Portions tool={t} amount={n} show={false}/>
    </svg>
    <div aria-live="polite" style={{marginBottom:8}}>{n?'已摆 '+Math.min(w.full,n)+' 整格，'+(n>w.full?'另有 '+w.display+t.unit+' 不满一格':'余 '+w.fmt(w.all-n*w.each)+t.unit):'每格代表一份'}</div>
    <div className="bk-math-options">
      <button type="button" disabled={!n} onClick={()=>set(n-1)}>收回一格</button>
      <button type="button" disabled={n>=w.containers} onClick={()=>set(n+1)}>再分一格</button>
      <button type="button" onClick={()=>set(0)}>重分</button>
    </div>
  </div>;
}
