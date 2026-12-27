/** 课本格子乘法的三角形和外圈。跟学按数位着色，答题时自己确定哪些数字要加在一起。 */
import type { ReactNode } from 'react';
import { latticeWork, type Lattice } from '../../schema/book-math-lattice.ts';
import { places } from '../../schema/book-math-product.ts';
import './book-math-lattice.css';

export function LatticePicture({tool,step,fraction}:{tool:Lattice;step:number;fraction:number}) {
  const {cells,bands}=latticeWork(tool);
  const done=step+Number(fraction>=1), cell=cells[step], band=bands[step-4];
  const detail=bands[done-5];
  return <g textAnchor="middle" fontSize="37" fill="#1d4255">
    {Array.from(String(tool.a),(v,i)=><text key={i} x={160+110*i} y="38" fill={cell?.col===i?'#a54e13':'#1d4255'}>{v}</text>)}
    {Array.from(String(tool.b),(v,i)=><text key={i} x="361" y={228-110*(1-i)} fill={cell?.row===i?'#a54e13':'#1d4255'}>{v}</text>)}
    {cells.map(({x,y,digits},i)=><g key={i}>
      {digits.map(({x:cx,y:cy,pos,value},j)=><g key={j}>
        <path d={'M'+(x+110)+' '+y+'l-110 110'+(j?'h110':'v-110')+'Z'} stroke="#44717b" strokeWidth="2"
          fill={i===step?'#ffedd0':pos===band?.pos?'#bce6d9':pos%2?'#f7fafc':'#f3e7df'}/>
        {i<done&&<text x={cx} y={cy+11} fill={pos===band?.pos?'#076153':'#1d4255'}>{value}</text>}
      </g>)}
    </g>)}
    {bands.map(({x,y,pos,value})=><g key={pos}>
      <rect x={x-24} y={y-25} width="48" height="50" rx="7" fill={pos<done-4?'#dfefef':'#f3f7f9'}/>
      {pos<done-4&&<text x={x} y={y+13} fill="#056857">{value}</text>}
    </g>)}
    <rect x="402" y="52" width="370" height="239" rx="23" fill="#f1f8f6"/>
    {cell?<g>
      <text x="587" y="112" fontSize="30">看上面和右边</text>
      <text x="587" y="184" fill="#12665b">{cell.m} × {cell.n}{done>step?' ＝ '+cell.m*cell.n:''}</text>
      <text x="587" y="247" fontSize="26">左上十位，右下个位</text>
    </g>:band?<g>
      <text x="587" y="112" fontSize="30">合并{places[band.pos]}位</text>
      <text x="587" y="182" fill="#12665b" fontSize="34">
        {band.list.map(d=>d.value).join('＋')}{band.incoming?'＋'+band.incoming:''}{done>step?'＝'+band.sum:''}
      </text>
      <text x="587" y="246" fontSize="26">{done>step&&band.carry?'写'+band.value+'，进'+band.carry:
        band.incoming?'还要加进来的'+band.incoming:'沿着同一条斜带看'}</text>
    </g>:<g>
      <text x="587" y="122" fontSize="30">从左边读到底边</text>
      <text x="587" y="189" fill="#12665b" fontSize="38">{tool.a} × {tool.b} ＝ {tool.a*tool.b}</text>
      {detail?.incoming>0&&<text x="587" y="245" fontSize="25">千位加上进来的{detail.incoming}</text>}
    </g>}
  </g>;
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
