/** 先对齐一行行的 1 再逐列数。按两段推积时两色对应两段，结尾合成不带间隔的完整数。 */
import { patternParts, type ProductPattern } from '../../schema/book-math-product-pattern.ts';

const ink='#204358', green='#076958', orange='#a04712';
export function ProductPatternPicture({tool,step,fraction}:{tool:ProductPattern;step:number;fraction:number}) {
  const p=patternParts(tool);
  if (!p) return null;
  const done=step+Number(fraction>=1);
  const pitch=Math.min(46,690/p.result.length);
  const x=(i:number)=>400+(i-(p.result.length-1)/2)*pitch;
  return <g textAnchor="middle" fill={ink}>
    <text x="400" y="48" fontSize="40">{tool.a} × {tool.b}</text>
    {p.kind==='叠一'?<g>
      <rect x={400-pitch*.46} y="62" width={pitch*.92} height="193" rx="8" fill={step?'#ffecd0':'#f2f7f6'}/>
      {Array.from({length:p.n},(_,r)=><g key={r} fontSize={Math.min(36,185/p.n)}>
        {Array.from({length:p.n},(_,c)=>{
          const col=p.n-1-r+c;
          const visible=step>0||r===0||r<=fraction*(p.n-1);
          return visible&&<text key={c} x={x(col)} y={158+(r-(p.n-1)/2)*Math.min(54,189/p.n)}
            dominantBaseline="central" fill={col===p.n-1?orange:green}>1</text>;
        })}
      </g>)}
      <path d="M49 263H751" stroke={ink} strokeWidth="3"/>
      {p.columns.map((v,i)=>(done>=2&&i===p.n-1||done===3||step===2&&fraction>i/p.columns.length)&&
        <text key={i} x={x(i)} y="309" fontSize="38" fill={i===p.n-1?orange:green}>{v}</text>)}
    </g>:<g>
      {[0,1].map(i=><g key={i} transform={'translate('+(214+i*372)+' 0)'}>
        <rect x="-177" y="73" width="354" height="161" rx="20" fill={i?'#fff1df':'#e8f5f2'}
          stroke={step===i+1?i?orange:green:'none'} strokeWidth="3"/>
        {step>0&&<text x="0" y="124" fontSize="28">{p.labels[i]}</text>}
        <text x="0" y="188" fontSize="31" fill={i?orange:green}>{done>i?p.notes[i]:'？'}</text>
      </g>)}
      {[...p.result].map((v,i)=>{
        const left=i<p.left.length;
        return done>=(left?2:3)&&<text key={i} x={x(i)} y="307" fontSize="43" fill={left?green:orange}>{v}</text>;
      })}
    </g>}
  </g>;
}
