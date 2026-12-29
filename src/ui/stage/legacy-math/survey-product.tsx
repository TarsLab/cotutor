/** 跟学明示举例，独立作答只照抄孩子自己的数到数量关系式，不计算或提示对错。 */
import { surveySample, type SurveyProduct } from '../../../schema/legacy-math/survey-product.ts';
import { writeUnits } from '../../../schema/legacy-math/decimal-product.ts';
import { decimalKeysMark } from '../../../schema/legacy-math/decimal-keys.ts';
import type { Point } from '../../../schema/book-lesson-story.ts';

function lines(t: SurveyProduct, v:string[]) {
  if (t.mode === '路程') return ['单程　'+v[0]+' 千米','一天　'+v[0]+' × 4 ＝ '+v[1], '五天　'+v[1]+' × 5 ＝ '+v[2]];
  if (t.mode === '果价') return [t.item+'　'+t.weight+' 千克','每千克　'+v[0]+' 元',v[0]+' × '+t.weight+' ＝ '+v[1]+'（元）'];
  const [a,b] = t.factors!, target = writeUnits(BigInt(a*b), t.places!);
  return [a+' × '+b+' ＝ '+a*b, v[0]+' × '+v[1]+' ＝ '+target, v[2]+' × '+v[3]+' ＝ '+target];
}
export const SurveyProductPicture = { surveySample, lines };
export function SurveyProductLab({ tool, input }: { tool:SurveyProduct; input:Point[][][] }) {
  const rows=lines(tool,input.map(ink=>decimalKeysMark('等值',ink)??'□'));
  return <div style={{ textAlign:'center', color:'#15546a', overflowWrap:'anywhere' }} aria-live="polite">
    {rows.map((s,i)=><div key={i}>{s}</div>)}
  </div>;
}
