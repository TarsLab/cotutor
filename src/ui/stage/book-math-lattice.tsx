/** 课本格子乘法的三角形和外圈。跟学按数位着色，答题时自己确定哪些数字要加在一起。 */
import type { MathPanel } from './book-math-pen.ts';
import type { ReactNode } from 'react';
import { latticeWork, type Lattice } from '../../schema/book-math-lattice.ts';
import { places } from '../../schema/book-math-product.ts';
import './book-math-lattice.css';

export function LatticePicture({ pen, tool, step, fraction }: MathPanel<Lattice>) {
  const {cells,bands}=latticeWork(tool);
  const done=step+Number(fraction>=1), cell=cells[step], band=bands[step-4];
  const detail=bands[done-5];
  return pen(0, {
    content: Array.from(String(tool.a),(v,i)=>pen(1, { i, x: 160+110*i, active: cell?.col===i, v })),
    content2: Array.from(String(tool.b),(v,i)=>pen(2, { i, y: 228-110*(1-i), active: cell?.row===i, v })),
    content3: cells.map(({x,y,digits},i)=>pen(3, {
        i,
        content: digits.map(({x:cx,y:cy,pos,value},j)=>pen(4, {
            j, d: 'M'+(x+110)+' '+y+'l-110 110'+(j?'h110':'v-110')+'Z',
            fill: i===step?'#ffedd0':pos===band?.pos?'#bce6d9':pos%2?'#f7fafc':'#f3e7df',
            content: i<done&&pen(5, { cx, cy, active: pos===band?.pos, value }),
          })),
      })),
    content4: bands.map(({x,y,pos,value})=>pen(6, { pos, x, y, active: pos<done-4, content: pos<done-4&&pen(7, { x, y, value }) })),
    content5: cell?pen(8, { m: cell.m, n: cell.n, content: done>step?' ＝ '+cell.m*cell.n:'' }):band?pen(9, {
        content: places[band.pos], content2: band.list.map(d=>d.value).join('＋'),
        content3: band.incoming?'＋'+band.incoming:'', content4: done>step?'＝'+band.sum:'',
        content5: done>step&&band.carry?'写'+band.value+'，进'+band.carry:
            band.incoming?'还要加进来的'+band.incoming:'沿着同一条斜带看',
      }):pen(10, {
        a: tool.a, b: tool.b, content: tool.a*tool.b,
        content2: detail?.incoming>0&&pen(11, { incoming: detail.incoming }),
      }),
  });
}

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
