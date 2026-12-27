/** 保留位和用来判断的下一位分开着色。看相邻整数时保留数轴中点，便于解释就近取整。 */
import {approxWork,type DecimalApprox} from '../../schema/book-math-decimal-approx.ts';
export function DecimalApproxPicture({tool:t,step,fraction}:{tool:DecimalApprox;step:number;fraction:number}){
  const {exact,rounded,up,n,next,result,low,high}=approxWork(t);
  const act=step+fraction,now=act-(t.unit?2:t.between?1:0);
  const digits=[...exact],last=low.length-1+(n?n+1:0),width=Math.min(63,660/digits.length);
  const x=(i:number)=>400+width*(i-(digits.length-1)/2);
  const blue='#204969',gold='#94480c',green='#006954';
  const original=t.unit?t.value+' ＝ '+(act>=2?exact:'？')+t.unit:
    t.between?exact+' 在哪两个相邻整数之间？':exact+'　'+['保留整数','保留一位小数','保留两位小数'][n];
  return <g textAnchor="middle" fill={blue}>
    <text x="400" y="54" fontSize={original.length>25?31:36}>{original}</text>
    {t.unit&&<text x="400" y="111" fontSize="28" fill={green}>{act>=1?'从个位右边向左数 '+(t.unit==='万'?4:8)+' 位':'找到'+t.unit+'位，想一想小数点要向哪边移'}</text>}
    {t.between&&<>
      <path d="M131 101H669M131 89v24M400 92v18M669 89v24" fill="none" stroke={blue} strokeWidth="3"/>
      {act>=1&&<>
        <text x="88" y="111" fontSize={Math.min(28,117/high.length)}>{low}</text>
        <text x="712" y="111" fontSize={Math.min(28,117/high.length)}>{high}</text>
        <circle cx={131+538*Number('0.'+exact.split('.')[1])} cy="101" r="10" fill={gold}/>
      </>}
    </>}
    {(rounded?now>=0:act>=2)&&digits.map((d,i)=>{
      const keep=rounded&&now>=1&&i===last,check=rounded&&now>=2&&i===last+1+Number(!n);
      return <g key={i} transform={'translate('+x(i)+' 176)'}>
        <rect x={-width*.46} y="-37" width={width*.92} height="72" rx="9" fill={keep?'#caeade':check?'#ffe3bb':'#edf2f7'}/>
        <text y="16" fontSize={Math.min(49,width)} fill={keep?green:check?gold:blue}>{d}</text>
      </g>;
    })}
    {rounded&&now>=1&&<text x="400" y="253" fontSize="28" fill={gold}>{now<2?
      '保留到'+['个位','十分位','百分位'][n]+'，再看右边一位':next===undefined?'位数不够，按要求补足':next+(up?' ≥ 5，向前一位进 1':' ＜ 5，舍去尾数')}</text>}
    {(rounded?now>=3:act>=2)&&<text x="400" y="312" fontSize="39" fill={green}>{rounded?'约为 ':'改写成 '}{result}{t.unit}</text>}
  </g>;
}
