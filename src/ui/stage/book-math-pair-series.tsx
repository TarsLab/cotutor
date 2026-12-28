/** 先标出两对实际的数，再比较和或差。省略号保留在中间，避免把省略的项误当成不存在。 */
import type { MathPanel } from './book-math-pen.ts';
import {seriesPoint,seriesWork,type PairSeries} from '../../schema/book-math-pair-series.ts';
const colors=['#016f69','#a44d15'];
export function PairSeriesPicture({ pen, tool, step, fraction }: MathPanel<PairSeries>) {
  const {logs,minus,visible,indices,group,pairs}=seriesWork(tool);
  const progress=step+fraction;
  const line=(i:number)=>{
    const [a,b]=indices(i),[x,y]=seriesPoint(tool,a),[w,h]=seriesPoint(tool,b);
    const d=logs?'M'+(x+142)+' '+y+'h'+(42-22*i)+'V'+h+'h-'+(42-22*i):
      'M'+x+' 115 V'+(42+37*i)+'H'+w+'V115';
    return pen(0, { i, d, stroke: colors[i], strokeDashoffset: 1-Math.min(1,Math.max(0,progress-i)) });
  };
  return pen(1, {
    content: visible.map((v,i)=>{
        const [x,y]=seriesPoint(tool,i);
        const j=indices(0).includes(i)?0:indices(1).includes(i)?1:2;
        const on=j<2&&progress>j+.4;
        return logs?pen(2, {
          i, y, fill: on?colors[j]:'#546d7d', v,
          content: Array.from({length:v},(_,k)=>pen(3, { k, cx: x+(k-(v-1)/2)*28, y, stroke: on?colors[j]:'#a67947', fill: on?colors[j]:'#f2d89c' })),
        }):pen(4, {
          i, x, y, fill: on?colors[j]:'#e4eef5', on, v, content: i>0&&pen(5, { x, y, content: minus&&i%2?'−':'+' }),
        });
      }),
    content2: line(0), content3: line(1), content4: !logs&&pen(6), logs,
    content5: progress>=1&&pen(7, {
          logs, fill: colors[0], content: visible[0], content2: minus?'−':'+', content3: visible[indices(0)[1]],
          content4: progress>=2.5?group:'？',
        }),
    content6: progress>=2&&pen(8, {
          logs, fill: colors[1], content: visible[indices(1)[0]], content2: minus?'−':'+',
          content3: visible[indices(1)[1]], content4: progress>=2.5?group:'？',
        }),
    content7: progress>=3&&pen(9, { count: tool.count, content: progress>=3.65?pairs:'？' }),
  });
}
