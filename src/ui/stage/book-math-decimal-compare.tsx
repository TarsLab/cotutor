/** 两行原量保留在左侧。隐去整数开头为排版而填的零，小数末尾补的零用浅色，最后才出比较符号。 */
import type { MathPanel } from './book-math-pen.ts';
import {compareColumns,type DecimalCompare} from '../../schema/book-math-decimal-compare.ts';
import {decimalColumns} from '../../schema/book-math-decimal-place.ts';
export function DecimalComparePicture({ pen, tool: t, step, fraction }: MathPanel<DecimalCompare>) {
  const {values,raw,x,n,left,right,rows,diff,sign,converted}=compareColumns(t),p=step+fraction-Number(converted);
  const blue='#244c65',green='#026c60',orange='#a3450c';
  const dot=(x(left-1)+x(left))/2,scale=Math.min(1,5/n);
  return pen(0, {
    blue,
    content: p>=1&&Array.from({length:n},(_,i)=>{
        const name=decimalColumns[5-left+i]+'位';
        return pen(1, {
          i, x: x(i)-36*scale, width: 72*scale, active: p>=2&&diff===i, x2: x(i),
          fontSize: Math.min(24,Math.floor(70*scale/name.length)), name,
        });
      }),
    content2: raw.map((s,j)=>{
        const [a,b='']=values[j].split('.');
        return pen(2, {
          transform: 'translate(0 '+(123+101*j)+')', j, fontSize: Math.min(38,365/(s.length+t.items[j].unit.length)), s,
          content: p>=1&&[...rows[j]].map((v,i)=>i<left-a.length?null:
              pen(3, { i, x: x(i), fill: p>=2&&i===diff?orange:i>=left+b.length?'#6093a6':green, v })),
          content2: p>=1&&right>0&&pen(4, { dot, fill: b?green:'#6093a6' }),
        });
      }),
    content3: converted&&p>=0&&pen(5, { green, to: t.to }), content4: p>=3&&pen(6, { orange, sign }),
  });
}
