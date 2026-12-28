/** 先圈定本步，再把结果写回原来的位置。括号外的减号不被划进本步。 */
import type { MathPanel } from './book-math-pen.ts';
import {mixWork,mixCoords,type DecimalMix} from '../../schema/book-math-decimal-mix.ts';
export function DecimalMixPicture({ pen, tool: t, step, fraction }: MathPanel<DecimalMix>) {
  const {rows}=mixWork(t)!;
  if(rows[0].line!==t.expression){
    if(step===0)return pen(0, {
      fontSize: Math.min(45,930/t.expression.length), expression: t.expression, d: 'M210 162h'+380*fraction,
      fraction, fontSize2: Math.min(45,930/rows[0].line.length), line: rows[0].line,
      content: t.route==='配对'||t.route==='拆乘'?'凑成方便算的积':t.route==='提取'?'找两个积中相同的乘数':'分开乘，再合起来',
    });
    step--;
  }
  const i=Math.min(Math.floor(step/2),rows.length-1);
  const {line,next,start,end,formula,value}=rows[i];
  const {x,pitch}=mixCoords(line),out=mixCoords(next);
  const p=step+fraction-2*i;
  return pen(1, {
    content: i+1,
    content2: [...line].map((s,j)=>pen(2, { j, x: x(j), fontSize: pitch*1.32, active: p>=1&&j>=start&&j<end, s })),
    d: 'M'+(x(start)-pitch*.45)+' 111h'+pitch*(end-start-.1)*Math.min(1,p),
    content3: p>=2&&<>
        {pen(3, { fontSize: Math.min(32,930/(formula.length+value.length+1)), formula, value })}
        {pen(4, { x: out.x(-1), fontSize: out.pitch })}
        {[...next].map((s,j)=>pen(5, { j, x: out.x(j), fontSize: out.pitch*1.32, s }))}
      </>,
  });
}
