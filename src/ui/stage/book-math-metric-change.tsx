/** 显示来源、进率、换算方向和实际移动的结果，已有整份单放一行，按式长给大数留空间。 */
import type { MathPanel } from './book-math-pen.ts';
import {changeWork,type MetricChange} from '../../schema/book-math-metric-change.ts';
export function MetricChangePicture({ pen, tool: t, step, fraction }: MathPanel<MetricChange>) {
  const {move,rate,op,shifted,simple,line}=changeWork(t),n=step+fraction;
  const fit=(s:string)=>Math.min(38,665/(s.length*.68+2));
  return pen(0, {
    content: n>=1?rate:'1'+(move>0?t.from:t.to)+'＝？'+(move>0?t.to:t.from),
    content2: n>=1&&pen(1, { fontSize: fit(op)*.88, op, content: move>0?'右':'左', content2: Math.abs(move) }),
    content3: n>=2&&pen(2, { fontSize: fit(op+shifted), op, shifted }),
    content4: t.whole&&n>=3&&pen(3, { whole: t.whole, to: t.to, simple, to2: t.to }),
    content5: n>=4+Number(!!t.whole)&&pen(4, { fontSize: fit(line), line }),
  });
}
