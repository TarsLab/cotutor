/** 跟着手指逐格显示读音。整数部分合读，小数部分一次一位。算筹的小数部分放低一行。 */
import { nameValue,nameColumns,type DecimalName } from '../../schema/book-math-decimal-name.ts';
const green='#09695d',blue='#165482',amber='#a7401c',ink='#173f53';

function Sticks({digit,row}:{digit:string;row:boolean}){
  return <g transform={row?'rotate(90)':undefined} stroke="#97511f" strokeWidth="8" strokeLinecap="round">
    {Array.from({length:+digit},(_,j)=>
      <path d={'M'+(j-(+digit-1)/2)*18+' -32v64'} key={j}/>)}
  </g>;
}
export function DecimalNamePicture({tool:t,step,fraction}:{tool:DecimalName;step:number;fraction:number}){
  const shown=step+Number(fraction>=.5);
  return <g textAnchor="middle">
    {nameColumns(nameValue(t)!).map(({digit,spoken,x,width},i)=>{
      const color=i===0?green:i===1?amber:blue;
      const active=shown>i;
      const y=t.rods?(i===0?92:187):114;
      return <g key={i}>
        {(!t.rods||i!==1)&&<rect x={x-width/2+4} y={y-(t.rods?48:72)} width={width-8} height={t.rods?96:144}
          fill={active?i===0?'#d9f1e8':i===1?'#ffecd7':'#dbedf7':'#f2f5f6'} rx="14"/>}
        {i===1&&!t.write?<circle cx={x} cy="147" r="11" fill={t.rods&&!active?'none':amber}/>:
          t.rods?<g transform={'translate('+x+' '+y+')'}><Sticks digit={digit} row={i===2}/></g>:
          <text x={x} y="147" fill={active?color:ink}
            fontSize={Math.min(94,(width-16)/(t.write?spoken.length:digit.length*.63))}>{t.write?spoken:digit}</text>}
        {!t.rods&&active&&<text x={x} y="224" fontSize={Math.min(26,(width-12)/(i===5?3:i===0?4:3))} fill={color}>
          {['整数部分','小数点','十分位','百分位','千分位','万分位'][i]}
        </text>}
        {active&&<text x={x} y="305" fontSize={Math.min(60,(width-10)/(t.write?digit.length*.64:spoken.length))} fill={color}>{t.rods||t.write?digit:spoken}</text>}
      </g>;
    })}
  </g>;
}
