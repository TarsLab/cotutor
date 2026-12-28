/** 课本格子乘法的三角形和外圈。跟学按数位着色，答题时自己确定哪些数字要加在一起。 */
import type { ReactNode } from 'react';
import { latticeWork, type Lattice } from '../../schema/book-math-lattice.ts';
import { places } from '../../schema/book-math-product.ts';
import './book-math-lattice.css';

export const LatticePicture = { latticeWork, places };

export function LatticePaper({tool,field}:{tool:Lattice;field(n:number):ReactNode}) {
  return <div className="bk-lattice">
    <div className="bk-lattice-grid">
      {[...String(tool.a)].map((d,i)=><b key={i} style={{gridArea:'1 / '+(2+i*2)+' / 2 / span 2'}}>{d}</b>)}
      {[...String(tool.b)].map((d,i)=><b key={i} style={{gridArea:(2+i*2)+' / 6 / span 2 / 7'}}>{d}</b>)}
      {[0,1,2,3].map(i=><div key={i} className="bk-lattice-box"
        style={{gridArea:(2+2*(i%2))+' / '+(i<2?4:2)+' / span 2 / span 2'}}>
        <svg viewBox="0 0 100 100"><path d="M100 0L0 100" stroke="#53939c" strokeWidth="1.5"/></svg>
        <div>{field(i*2)}</div><div>{field(i*2+1)}</div>
      </div>)}
      {['6 / 4 / 7 / 6','6 / 2 / 7 / 4','4 / 1 / 6 / 2','2 / 1 / 4 / 2'].map((gridArea,i)=>
        <div className="bk-lattice-output" key={i} style={{gridArea}}>{field(i+8)}</div>)}
    </div>
  </div>;
}
