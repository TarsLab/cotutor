/** 教师带读时先对齐小数点，再沿选中列读数字和单位。计数题把左侧各列并入同一单位。 */
import type { MathPanel } from './book-math-pen.ts';
import {columnInfo,decimalColumnX,type DecimalPlace} from '../../schema/book-math-decimal-place.ts';
export function DecimalPlacePicture({ pen, tool: t, step, fraction }: MathPanel<DecimalPlace>) {
  const n=Math.floor(step+fraction),i=Math.max(0,Math.floor((n-2)/2));
  const p=t.focus[i]??t.focus.at(-1)!,{digit,unit,num,total,represented}=columnInfo(t.value,p);
  const selected=n>=2,visible=n>=3&&n%2===1;
  const green='#026b60',orange='#a34a15';
  return pen(0, {
    content: Array.from({length:9},(_,j)=>{
        const power=4-j,x=decimalColumnX(power),info=columnInfo(t.value,power);
        const on=selected&&(p===power||t.total&&power>=p&&info.digit!==undefined);
        return pen(1, {
          j, transform: 'translate('+x+' 0)', fill: on?'#ccefe6':power>=0?'#edf3fa':'#fff2dc', stroke: on?green:'none',
          content: [...info.place].map((s,k)=>pen(2, { k, y: 132-(info.place.length-1-k)*21, s })),
          fill2: on?green:'#234861', digit: info.digit, active: info.num.length>4, num: info.num,
        });
      }),
    n, orange,
    content2: visible&&pen(3, { green, content: t.total?t.value+' 里有 '+total+' 个 '+num:digit+' 个'+unit+' ＝ '+represented }),
  });
}
