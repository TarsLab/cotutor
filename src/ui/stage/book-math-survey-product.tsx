/** 跟学明示举例，独立作答只照抄孩子自己的数到数量关系式，不计算或提示对错。 */
import type { MathPanel } from './book-math-pen.ts';
import { surveySample, type SurveyProduct } from '../../schema/book-math-survey-product.ts';
import { writeUnits } from '../../schema/book-math-decimal-product.ts';
import { decimalKeysMark } from '../../schema/book-math-decimal-keys.ts';
import type { Point } from '../../schema/book-lesson-story.ts';

function lines(t: SurveyProduct, v:string[]) {
  if (t.mode === '路程') return ['单程　'+v[0]+' 千米','一天　'+v[0]+' × 4 ＝ '+v[1], '五天　'+v[1]+' × 5 ＝ '+v[2]];
  if (t.mode === '果价') return [t.item+'　'+t.weight+' 千克','每千克　'+v[0]+' 元',v[0]+' × '+t.weight+' ＝ '+v[1]+'（元）'];
  const [a,b] = t.factors!, target = writeUnits(BigInt(a*b), t.places!);
  return [a+' × '+b+' ＝ '+a*b, v[0]+' × '+v[1]+' ＝ '+target, v[2]+' × '+v[3]+' ＝ '+target];
}
export function SurveyProductPicture({ pen, tool, step, fraction }: MathPanel<SurveyProduct>) {
  const { values } = surveySample(tool);
  const sequence = tool.mode === '配数' ? [2,2,3,3] : tool.mode === '果价' ? [2,3] : [1,2,3];
  const rows = lines(tool, values.map((v,i) => step + fraction >= sequence[i] ? v : '□'));
  return pen(0, {
    content: tool.mode==='配数'?'举例　还可以换一组':'举例　请用自己的数据试算',
    content2: rows.map((s,i)=>pen(1, { i, y: 54+i*89, active: step===i, y2: 104+i*89, i2: i, fontSize: Math.min(41,900/s.length), s })),
  });
}
export function SurveyProductLab({ tool, input }: { tool:SurveyProduct; input:Point[][][] }) {
  const rows=lines(tool,input.map(ink=>decimalKeysMark('等值',ink)??'□'));
  return <div style={{ textAlign:'center', color:'#15546a', overflowWrap:'anywhere' }} aria-live="polite">
    {rows.map((s,i)=><div key={i}>{s}</div>)}
  </div>;
}
