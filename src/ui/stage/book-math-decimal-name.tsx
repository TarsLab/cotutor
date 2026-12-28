/** 跟着手指逐格显示读音。整数部分合读，小数部分一次一位。算筹的小数部分放低一行。 */
import type { MathPanel } from './book-math-pen.ts';
import { nameValue,nameColumns,type DecimalName } from '../../schema/book-math-decimal-name.ts';
const green='#09695d',blue='#165482',amber='#a7401c',ink='#173f53';

function Sticks({digit,row}:{digit:string;row:boolean}){
  return <g transform={row?'rotate(90)':undefined} stroke="#97511f" strokeWidth="8" strokeLinecap="round">
    {Array.from({length:+digit},(_,j)=>
      <path d={'M'+(j-(+digit-1)/2)*18+' -32v64'} key={j}/>)}
  </g>;
}
export function DecimalNamePicture({ pen, tool: t, step, fraction }: MathPanel<DecimalName>) {
  const shown=step+Number(fraction>=.5);
  return pen(0, {
    content: nameColumns(nameValue(t)!).map(({digit,spoken,x,width},i)=>{
        const color=i===0?green:i===1?amber:blue;
        const active=shown>i;
        const y=t.rods?(i===0?92:187):114;
        return pen(1, {
          i,
          content: (!t.rods||i!==1)&&pen(2, {
              x: x-width/2+4, y: y-(t.rods?48:72), width: width-8, active: t.rods,
              fill: active?i===0?'#d9f1e8':i===1?'#ffecd7':'#dbedf7':'#f2f5f6',
            }),
          content2: i===1&&!t.write?pen(3, { x, fill: t.rods&&!active?'none':amber }):
              t.rods?pen(4, { transform: 'translate('+x+' '+y+')', content: <Sticks digit={digit} row={i===2}/> }):
              pen(5, {
                x, fill: active?color:ink, fontSize: Math.min(94,(width-16)/(t.write?spoken.length:digit.length*.63)),
                content: t.write?spoken:digit,
              }),
          content3: !t.rods&&active&&pen(6, {
              x, fontSize: Math.min(26,(width-12)/(i===5?3:i===0?4:3)), color,
              content: ['整数部分','小数点','十分位','百分位','千分位','万分位'][i],
            }),
          content4: active&&pen(7, {
              x, fontSize: Math.min(60,(width-10)/(t.write?digit.length*.64:spoken.length)), color,
              content: t.rods||t.write?digit:spoken,
            }),
        });
      }),
  });
}
