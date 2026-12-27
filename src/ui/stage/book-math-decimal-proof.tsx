/** 米尺只把要量的这一段放在刻度上，不把截出的部分标成一米。面积图对齐相同的竖条。 */
import {proofRows,type DecimalProof} from '../../schema/book-math-decimal-proof.ts';
export function DecimalProofPicture({tool:t,step,fraction}:{tool:DecimalProof;step:number;fraction:number}){
  const {rows,line}=proofRows(t),n=step+fraction;
  const green='#006c60',blue='#245b7d';
  return <g textAnchor="middle" fill={blue} fontSize="30">
    {t.meter?rows.map(({n:count,v,label},j)=>{
      // 超过 100 毫米时每厘米画一格，避免刻度挤在一起。
      const marks=j===2&&count>100?count/10:count;
      return <g transform={'translate(0 '+(78+84*j)+')'} key={j} opacity={n>=j?1:0}>
        <rect x="91" y="-20" width="493" height="28" fill="#ecf5f7"/>
        <rect x="91" y="-20" width={493*Math.min(1,Math.max(0,n-j))} height="28" fill="#7ad0bc"/>
        <path d="M91 -20H584" stroke={blue} strokeWidth="2"/>
        {Array.from({length:marks+1},(_,i)=><path d={'M'+(91+493*i/marks)+' -20v'+(i%10&&i!==marks?12:28)} key={i} stroke={blue} strokeWidth="2"/>)}
        <text x="339" y="-32">{v} 米</text>{n>=j+1&&<text x="668" y="3" fill={green}>{label}</text>}
      </g>;
    }):rows.map(({v,label},j)=><g transform={'translate('+(83+j*414)+' 24)'} key={j}>
      <rect width="220" height="220" fill="white"/>
      <rect width={22*t.tenths*Math.min(1,Math.max(n-j,0))} height="220" fill="#7ad0bc"/>
      {Array.from({length:11},(_,i)=><g key={i} stroke={blue} strokeWidth="1.5">
        <path d={'M'+22*i+' 0v220'}/>
        {(!i||i===10||j>0&&n>=1+i/10)&&<path d={'M0 '+i*22+'h220'}/>}
      </g>)}
      <text x="110" y="251" fontSize="25">{n>j+1?v+' 是 '+label:v}</text>
    </g>)}
    {n>=4&&<text x="400" y="323" fill={green} fontSize="34">{line}</text>}
  </g>;
}
