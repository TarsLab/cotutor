/** 跟学图显示每一次进退位。独立答卷的竖式只露题目，不印进位、退位或运算结果。 */
import type { ReactNode } from 'react';
import { sumParts, sumWork, sumX, type PlaceSum } from '../../schema/book-math-place-sum.ts';
import './book-math-place-sum.css';

export const PlaceSumPicture = { sumWork, sumX };

export function PlaceSumPaper({ tool,count,field }:{ tool:PlaceSum; count:number; field(i:number):ReactNode }) {
  const { scale,left,right } = sumParts(tool.a,tool.b);
  const line = (cells:ReactNode[],sign='') => <div className="bk-place-line">
    {sign && <span>{sign}</span>}
    {cells.map((cell,i)=><span key={i} data-dot={scale>0 && i===cells.length-scale-1 || undefined}>{cell}{scale>0 && i===cells.length-scale-1 && <b>.</b>}</span>)}
  </div>;
  return <div className="bk-place-pad">
    <div>
      {line([...left])}
      {line([...right],tool.op)}
      {tool.paper==='digits' ? line(Array.from({length:count},(_,i)=>field(count-i-1))) :
        <div className="bk-place-total">{field(0)}</div>}
    </div>
  </div>;
}
