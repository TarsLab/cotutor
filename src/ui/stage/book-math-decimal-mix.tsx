/** 先圈定本步，再把结果写回原来的位置。括号外的减号不被划进本步。 */
import {mixWork,mixCoords,type DecimalMix} from '../../schema/book-math-decimal-mix.ts';
export function DecimalMixPicture({tool:t,step,fraction}:{tool:DecimalMix;step:number;fraction:number}){
  const {rows}=mixWork(t)!;
  if(rows[0].line!==t.expression){
    if(step===0)return <g textAnchor="middle" fill="#17465a">
      <text x="400" y="80" fontSize={Math.min(45,930/t.expression.length)}>{t.expression}</text>
      <path d={'M210 162h'+380*fraction} stroke="#118878" strokeWidth="9" strokeLinecap="round"/>
      <text x="400" y="240" opacity={fraction} fill="#006956" fontSize={Math.min(45,930/rows[0].line.length)}>{rows[0].line}</text>
      <text x="400" y="312" fontSize="30">{t.route==='配对'||t.route==='拆乘'?'凑成方便算的积':t.route==='提取'?'找两个积中相同的乘数':'分开乘，再合起来'}</text>
    </g>;
    step--;
  }
  const i=Math.min(Math.floor(step/2),rows.length-1);
  const {line,next,start,end,formula,value}=rows[i];
  const {x,pitch}=mixCoords(line),out=mixCoords(next);
  const p=step+fraction-2*i;
  return <g textAnchor="middle">
    <text x="400" y="37" fill="#17577d" fontSize="26">第{i+1}步</text>
    {[...line].map((s,j)=><text key={j} x={x(j)} y="94" fontSize={pitch*1.32}
      fill={p>=1&&j>=start&&j<end?'#9c450d':'#153f5e'}>{s}</text>)}
    <path d={'M'+(x(start)-pitch*.45)+' 111h'+pitch*(end-start-.1)*Math.min(1,p)} stroke="#ac521a" strokeWidth="5" strokeLinecap="round"/>
    {p>=2&&<>
      <text x="400" y="181" fontSize={Math.min(32,930/(formula.length+value.length+1))} fill="#9c450d">{formula}＝{value}</text>
      <text x={out.x(-1)} y="268" fontSize={out.pitch} fill="#0b7063">＝</text>
      {[...next].map((s,j)=><text key={j} x={out.x(j)} y="268" fontSize={out.pitch*1.32} fill="#0b7063">{s}</text>)}
    </>}
  </g>;
}
