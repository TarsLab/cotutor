/** 先对齐一行行的 1 再逐列数。按两段推积时两色对应两段，结尾合成不带间隔的完整数。 */
import type { MathPanel } from './book-math-pen.ts';
import { patternParts, type ProductPattern } from '../../schema/book-math-product-pattern.ts';

const ink='#204358', green='#076958', orange='#a04712';
export function ProductPatternPicture({ pen, tool, step, fraction }: MathPanel<ProductPattern>) {
  const p=patternParts(tool);
  if (!p) return null;
  const done=step+Number(fraction>=1);
  const pitch=Math.min(46,690/p.result.length);
  const x=(i:number)=>400+(i-(p.result.length-1)/2)*pitch;
  return pen(0, {
    ink, a: tool.a, b: tool.b,
    content: p.kind==='叠一'?pen(1, {
        x: 400-pitch*.46, width: pitch*.92, step,
        content: Array.from({length:p.n},(_,r)=>pen(2, {
            r, fontSize: Math.min(36,185/p.n),
            content: Array.from({length:p.n},(_,c)=>{
                const col=p.n-1-r+c;
                const visible=step>0||r===0||r<=fraction*(p.n-1);
                return visible&&pen(3, { c, x: x(col), y: 158+(r-(p.n-1)/2)*Math.min(54,189/p.n), fill: col===p.n-1?orange:green });
              }),
          })),
        ink,
        content2: p.columns.map((v,i)=>(done>=2&&i===p.n-1||done===3||step===2&&fraction>i/p.columns.length)&&
            pen(4, { i, x: x(i), fill: i===p.n-1?orange:green, v })),
      }):pen(5, {
        content: [0,1].map(i=>pen(6, {
            i, transform: 'translate('+(214+i*372)+' 0)', i2: i, stroke: step===i+1?i?orange:green:'none',
            content: step>0&&pen(7, { content: p.labels[i] }), fill: i?orange:green, content2: done>i?p.notes[i]:'？',
          })),
        content2: [...p.result].map((v,i)=>{
            const left=i<p.left.length;
            return done>=(left?2:3)&&pen(8, { i, x: x(i), fill: left?green:orange, v });
          }),
      }),
  });
}
