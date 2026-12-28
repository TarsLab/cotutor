/** 保留位和用来判断的下一位分开着色。看相邻整数时保留数轴中点，便于解释就近取整。 */
import type { MathPanel } from './book-math-pen.ts';
import {approxWork,type DecimalApprox} from '../../schema/book-math-decimal-approx.ts';
export function DecimalApproxPicture({ pen, tool: t, step, fraction }: MathPanel<DecimalApprox>) {
  const {exact,rounded,up,n,next,result,low,high}=approxWork(t);
  const act=step+fraction,now=act-(t.unit?2:t.between?1:0);
  const digits=[...exact],last=low.length-1+(n?n+1:0),width=Math.min(63,660/digits.length);
  const x=(i:number)=>400+width*(i-(digits.length-1)/2);
  const blue='#204969',gold='#94480c',green='#006954';
  const original=t.unit?t.value+' ＝ '+(act>=2?exact:'？')+t.unit:
    t.between?exact+' 在哪两个相邻整数之间？':exact+'　'+['保留整数','保留一位小数','保留两位小数'][n];
  return pen(0, {
    blue, active: original.length>25, original,
    content: t.unit&&pen(1, { green, content: act>=1?'从个位右边向左数 '+(t.unit==='万'?4:8)+' 位':'找到'+t.unit+'位，想一想小数点要向哪边移' }),
    content2: t.between&&<>
        {pen(2, { blue })}
        {act>=1&&<>
          {pen(3, { fontSize: Math.min(28,117/high.length), low })}
          {pen(4, { fontSize: Math.min(28,117/high.length), high })}
          {pen(5, { cx: 131+538*Number('0.'+exact.split('.')[1]), gold })}
        </>}
      </>,
    content3: (rounded?now>=0:act>=2)&&digits.map((d,i)=>{
        const keep=rounded&&now>=1&&i===last,check=rounded&&now>=2&&i===last+1+Number(!n);
        return pen(6, {
          i, transform: 'translate('+x(i)+' 176)', x: -width*.46, width: width*.92,
          fill: keep?'#caeade':check?'#ffe3bb':'#edf2f7', fontSize: Math.min(49,width),
          fill2: keep?green:check?gold:blue, d,
        });
      }),
    content4: rounded&&now>=1&&pen(7, {
        gold,
        content: now<2?
          '保留到'+['个位','十分位','百分位'][n]+'，再看右边一位':next===undefined?'位数不够，按要求补足':next+(up?' ≥ 5，向前一位进 1':' ＜ 5，舍去尾数'),
      }),
    content5: (rounded?now>=3:act>=2)&&pen(8, { green, content: rounded?'约为 ':'改写成 ', result, unit: t.unit }),
  });
}
