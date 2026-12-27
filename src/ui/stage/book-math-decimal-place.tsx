/** 教师带读时先对齐小数点，再沿选中列读数字和单位。计数题把左侧各列并入同一单位。 */
import {columnInfo,decimalColumnX,type DecimalPlace} from '../../schema/book-math-decimal-place.ts';
export function DecimalPlacePicture({tool:t,step,fraction}:{tool:DecimalPlace;step:number;fraction:number}){
  const n=Math.floor(step+fraction),i=Math.max(0,Math.floor((n-2)/2));
  const p=t.focus[i]??t.focus.at(-1)!,{digit,unit,num,total,represented}=columnInfo(t.value,p);
  const selected=n>=2,visible=n>=3&&n%2===1;
  const green='#026b60',orange='#a34a15';
  return <g textAnchor="middle" fill="#234861" fontSize="24">
    <text x="225" y="43">整数部分</text><text x="610" y="43">小数部分</text>
    {Array.from({length:9},(_,j)=>{
      const power=4-j,x=decimalColumnX(power),info=columnInfo(t.value,power);
      const on=selected&&(p===power||t.total&&power>=p&&info.digit!==undefined);
      return <g key={j} transform={'translate('+x+' 0)'}>
        <rect x="-33" y="59" width="66" height="190" rx="6" fill={on?'#ccefe6':power>=0?'#edf3fa':'#fff2dc'}
          stroke={on?green:'none'} strokeWidth="3"/>
        {[...info.place].map((s,k)=><text key={k} y={132-(info.place.length-1-k)*21} fontSize="21">{s}</text>)}
        <text y="187" fontSize="45" fill={on?green:'#234861'}>{info.digit}</text>
        <text y="233" fontSize={info.num.length>4?'17':'22'}>{info.num}</text>
      </g>;
    })}
    <rect x="405" y="59" width="60" height="190" rx="6" fill={n?'#ffe0bc':'#fbf5ed'}/>
    <text x="435" y="116" fontSize="19" fill={orange}>小数点</text>
    <circle cx="435" cy="181" r="7" fill={orange}/>
    {visible&&<text x="400" y="306" fill={green} fontSize="32">
      {t.total?t.value+' 里有 '+total+' 个 '+num:digit+' 个'+unit+' ＝ '+represented}
    </text>}
  </g>;
}
