/** 先标出两对实际的数，再比较和或差。省略号保留在中间，避免把省略的项误当成不存在。 */
import {seriesPoint,seriesWork,type PairSeries} from '../../schema/book-math-pair-series.ts';
const colors=['#016f69','#a44d15'];
export function PairSeriesPicture({tool,step,fraction}:{tool:PairSeries;step:number;fraction:number}){
  const {logs,minus,visible,indices,group,pairs}=seriesWork(tool);
  const progress=step+fraction;
  const line=(i:number)=>{
    const [a,b]=indices(i),[x,y]=seriesPoint(tool,a),[w,h]=seriesPoint(tool,b);
    const d=logs?'M'+(x+142)+' '+y+'h'+(42-22*i)+'V'+h+'h-'+(42-22*i):
      'M'+x+' 115 V'+(42+37*i)+'H'+w+'V115';
    return <path key={i} d={d} fill="none" stroke={colors[i]} strokeWidth="5" strokeLinejoin="round"
      pathLength="1" strokeDasharray="1" strokeDashoffset={1-Math.min(1,Math.max(0,progress-i))}/>;
  };
  return <g textAnchor="middle" fill="#284b60" fontSize="30">
    {visible.map((v,i)=>{
      const [x,y]=seriesPoint(tool,i);
      const j=indices(0).includes(i)?0:indices(1).includes(i)?1:2;
      const on=j<2&&progress>j+.4;
      return logs?<g key={i}>
        <text x="55" y={y+8} fontSize="23" fill={on?colors[j]:'#546d7d'}>{v}</text>
        {Array.from({length:v},(_,k)=><circle key={k} cx={x+(k-(v-1)/2)*28} cy={y} r="12"
          stroke={on?colors[j]:'#a67947'} fill={on?colors[j]:'#f2d89c'}/>)}
      </g>:<g key={i}>
        <rect x={x-35} y={y-28} width="70" height="56" rx="10" fill={on?colors[j]:'#e4eef5'}/>
        <text x={x} y={y+11} fill={on?'white':'#324854'}>{v}</text>
        {i>0&&<text x={x-42} y={y+8} fontSize="20">{minus&&i%2?'−':'+'}</text>}
      </g>;
    })}
    {line(0)}{line(1)}
    {!logs&&<text x="393" y="153" fontSize="22">＋…</text>}
    <g transform={logs?'translate(555,0)':'translate(400,0)'}>
      {progress>=1&&<text y={logs?90:228} x={logs?0:-168} fill={colors[0]}>{visible[0]}{minus?'−':'+'}{visible[indices(0)[1]]}＝{progress>=2.5?group:'？'}</text>}
      {progress>=2&&<text y={logs?164:228} x={logs?0:168} fill={colors[1]}>{visible[indices(1)[0]]}{minus?'−':'+'}{visible[indices(1)[1]]}＝{progress>=2.5?group:'？'}</text>}
      {progress>=3&&<text y="290">{tool.count} ÷ 2 ＝ {progress>=3.65?pairs:'？'} 组</text>}
    </g>
  </g>;
}
