/** 十格条或百格图里的格数、分数和小数用同一个量。试涂只回显着色格数，留给孩子自己换算。 */
import { useState } from 'react';
import { unitCenter,unitsNumber,smallUnit,type DecimalUnits } from '../../schema/book-math-decimal-units.ts';
import './book-math-decimal-units.css';

export const DecimalUnitsPicture = { unitsNumber, unitCenter, smallUnit };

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
