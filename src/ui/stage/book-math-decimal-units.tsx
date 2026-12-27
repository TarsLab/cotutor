/** 十格条或百格图里的格数、分数和小数用同一个量。试涂只回显着色格数，留给孩子自己换算。 */
import { useState } from 'react';
import { unitCenter,unitsNumber,smallUnit,type DecimalUnits } from '../../schema/book-math-decimal-units.ts';
import './book-math-decimal-units.css';

const ink='#163f58',green='#096758',amber='#995523';
function Portion({tool:t,x,y,show}:{tool:DecimalUnits;x:number;y:number;show:boolean}){
  return <g transform={'translate('+x+' '+y+')'} fontSize="38">
    <text x="-123" y="-5" fill={ink}>{t.amount}</text>
    <path d="M-162 2h78" stroke={ink} strokeWidth="3"/>
    <text x="-123" y="39" fill={ink}>{t.parts}</text>
    <text x="-47" y="15" fill={ink}>{t.unit}</text>
    <text x="9" y="16" fill={ink}>＝</text>
    <text x="122" y="16" fill={show?green:amber}>{show?unitsNumber(t,false)+t.unit:'？'}</text>
  </g>;
}
export function DecimalUnitsPicture({tool:t,step,fraction}:{tool:DecimalUnits;step:number;fraction:number}){
  const strip=t.parts===10,s=step+fraction,shown=s>=3;
  const count=s<1?0:1+Math.round((t.amount-1)*Math.min(1,s-1));
  const x=strip?400:563;
  return <g textAnchor="middle">
    <text x={x} y={strip?44:61} fill={ink} fontSize="34">1{t.unit}分成{t.parts}等份</text>
    {Array.from({length:t.parts},(_,i)=>{
      const [u,v]=unitCenter(t.parts,i),w=strip?65:27,h=strip?83:27;
      return <g key={i}>
        <rect x={u-w/2} y={v-h/2} width={w} height={h} rx={strip?5:3}
          stroke={i<count?green:'#76a6b2'} strokeWidth="1.3" fill={i<count?i===0?'#ffd785':'#94d9ca':'#f2f8fa'}/>
        {i<count&&strip&&<text x={u} y={v+11} fontSize="32" fill={ink}>{i+1}</text>}
      </g>;
    })}
    {s>=1&&<text x={x} y={strip?196:126} fontSize="34" fill={green}>
      {count}{smallUnit(t)}　取{count}份
    </text>}
    {s>=2&&<Portion tool={t} x={x} y={strip?246:197} show={shown}/>}
    {shown&&!!t.whole&&<text x={x} y={strip?325:303} fontSize="31" fill={amber}>
      {t.whole}{t.unit}＋{unitsNumber(t,false)}{t.unit}＝{s>=4?unitsNumber(t)+t.unit:'？'}
    </text>}
  </g>;
}

export function DecimalUnitsLab({tool:t}:{tool:DecimalUnits}){
  const [n,set]=useState(0);
  return <div className="bk-units-lab" data-paper-nav="">
    <div>点到第几格，就涂到那里</div>
    <div role="group" aria-label={'1'+t.unit+'分成'+t.parts+'等份'} data-parts={t.parts}>
      {Array.from({length:t.parts},(_,i)=><button type="button" key={i} aria-pressed={i<n}
        onClick={()=>set(n===i+1?i:i+1)} aria-label={'第'+(i+1)+'格'}/>)}
    </div>
    <div aria-live="polite">{n}格，共{t.parts}格</div>
    <div className="bk-units-direct">
      <button type="button" disabled={n===0} onClick={()=>set(n-1)}>减1格</button>
      <button type="button" onClick={()=>set(0)}>清空</button>
      <button type="button" disabled={n===t.parts} onClick={()=>set(n+1)}>添1格</button>
    </div>
  </div>;
}
