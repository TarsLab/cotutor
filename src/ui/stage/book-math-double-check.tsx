/** 在三个位置保留同一颜色的得数，逐次展示验算式，指出每一次还原的是哪一个量。 */
import type { MathPanel } from './book-math-pen.ts';
import {checkWork,type DoubleCheck} from '../../schema/book-math-double-check.ts';
export function DoubleCheckPicture({ pen, tool, step, fraction }: MathPanel<DoubleCheck>) {
  const {line,attempts,result}=checkWork(tool),p=step+fraction;
  const x=[155,390,606],hue='#006653';
  return pen(0, {
    content: [line,attempts[0][0],attempts[1][0]].map((s,i)=>{
        if(i&&p<i+1)return null;
        const y=64+102*i;
        const v=i?attempts[i-1][1]:result;
        return pen(1, {
          i, y, i2: i, x: x[0], content: ['原式','第一次验算','第二次验算'][i], x2: x[1], fontSize: Math.min(31,238/s.length*1.55),
          content2: s.split('□').map((a,j)=>pen(2, { j, content: j>0&&pen(3, { hue, result }), a })), x3: x[2],
          fill: v===result?hue:'#964717', content3: p>=2+i?v:'□',
        });
      }),
  });
}
