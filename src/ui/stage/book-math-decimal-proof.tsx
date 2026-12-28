/** 米尺只把要量的这一段放在刻度上，不把截出的部分标成一米。面积图对齐相同的竖条。 */
import type { MathPanel } from './book-math-pen.ts';
import {proofRows,type DecimalProof} from '../../schema/book-math-decimal-proof.ts';
export function DecimalProofPicture({ pen, tool: t, step, fraction }: MathPanel<DecimalProof>) {
  const {rows,line}=proofRows(t),n=step+fraction;
  const green='#006c60',blue='#245b7d';
  return pen(0, {
    blue,
    content: t.meter?rows.map(({n:count,v,label},j)=>{
        // 超过 100 毫米时每厘米画一格，避免刻度挤在一起。
        const marks=j===2&&count>100?count/10:count;
        return pen(1, {
          transform: 'translate(0 '+(78+84*j)+')', j, active: n>=j, width: 493*Math.min(1,Math.max(0,n-j)), blue,
          content: Array.from({length:marks+1},(_,i)=>pen(2, { d: 'M'+(91+493*i/marks)+' -20v'+(i%10&&i!==marks?12:28), i, blue })),
          v, content2: n>=j+1&&pen(3, { green, label }),
        });
      }):rows.map(({v,label},j)=>pen(4, {
        transform: 'translate('+(83+j*414)+' 24)', j, width: 22*t.tenths*Math.min(1,Math.max(n-j,0)),
        content: Array.from({length:11},(_,i)=>pen(5, {
            i, blue, d: 'M'+22*i+' 0v220', content: (!i||i===10||j>0&&n>=1+i/10)&&pen(6, { d: 'M0 '+i*22+'h220' }),
          })),
        content2: n>j+1?v+' 是 '+label:v,
      })),
    content2: n>=4&&pen(7, { green, line }),
  });
}
