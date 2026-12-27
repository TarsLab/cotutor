/** 显示来源、进率、换算方向和实际移动的结果，已有整份单放一行，按式长给大数留空间。 */
import {changeWork,type MetricChange} from '../../schema/book-math-metric-change.ts';
export function MetricChangePicture({tool:t,step,fraction}:{tool:MetricChange;step:number;fraction:number}){
  const {move,rate,op,shifted,simple,line}=changeWork(t),n=step+fraction;
  const fit=(s:string)=>Math.min(38,665/(s.length*.68+2));
  return <g fill="#215679" textAnchor="middle">
    <rect x="134" y="18" width="532" height="70" fill="#edf4f9" rx="18"/>
    <text x="400" y="65" fontSize="34">{n>=1?rate:'1'+(move>0?t.from:t.to)+'＝？'+(move>0?t.to:t.from)}</text>
    {n>=1&&<g fill="#0c675a">
      <text x="241" y="136" fontSize={fit(op)*.88}>{op}</text>
      <text x="566" y="136" fontSize="28">小数点向{move>0?'右':'左'}移 {Math.abs(move)} 位</text>
    </g>}
    {n>=2&&<text x="400" y="202" fontSize={fit(op+shifted)} fill="#99410a">{op}＝{shifted}</text>}
    {t.whole&&n>=3&&<text x="400" y="250" fontSize="30">还有 {t.whole}{t.to}，再加 {simple}{t.to}</text>}
    {n>=4+Number(!!t.whole)&&<text x="400" y="307" fontSize={fit(line)} fill="#056454">{line}</text>}
  </g>;
}
