/** 两行原量保留在左侧。隐去整数开头为排版而填的零，小数末尾补的零用浅色，最后才出比较符号。 */
import {compareColumns,type DecimalCompare} from '../../schema/book-math-decimal-compare.ts';
import {decimalColumns} from '../../schema/book-math-decimal-place.ts';
export function DecimalComparePicture({tool:t,step,fraction}:{tool:DecimalCompare;step:number;fraction:number}){
  const {values,raw,x,n,left,right,rows,diff,sign,converted}=compareColumns(t),p=step+fraction-Number(converted);
  const blue='#244c65',green='#026c60',orange='#a3450c';
  const dot=(x(left-1)+x(left))/2,scale=Math.min(1,5/n);
  return <g textAnchor="middle" fill={blue}>
    {p>=1&&Array.from({length:n},(_,i)=>{
      const name=decimalColumns[5-left+i]+'位';
      return <g key={i}>
        <rect x={x(i)-36*scale} y="65" width={72*scale} height="193" rx="11" fill={p>=2&&diff===i?'#ffe1af':'#e5f3f8'}/>
        <text x={x(i)} y="50" fontSize={Math.min(24,Math.floor(70*scale/name.length))}>{name}</text>
      </g>;
    })}
    {raw.map((s,j)=>{
      const [a,b='']=values[j].split('.');
      return <g transform={'translate(0 '+(123+101*j)+')'} key={j}>
        <text x="133" y="0" fontSize={Math.min(38,365/(s.length+t.items[j].unit.length))}>{s}</text>
        {p>=1&&[...rows[j]].map((v,i)=>i<left-a.length?null:
          <text key={i} x={x(i)} y="0" fontSize="48" fill={p>=2&&i===diff?orange:i>=left+b.length?'#6093a6':green}>{v}</text>)}
        {p>=1&&right>0&&<circle cx={dot} cy="-5" r="5" fill={b?green:'#6093a6'}/>}
      </g>;
    })}
    {converted&&p>=0&&<text x="485" y="307" fontSize="28" fill={green}>都用{t.to}作单位</text>}
    {p>=3&&<text x="133" y="177" fill={orange} fontSize="42">{sign}</text>}
  </g>;
}
