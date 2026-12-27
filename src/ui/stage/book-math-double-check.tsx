/** 在三个位置保留同一颜色的得数，逐次展示验算式，指出每一次还原的是哪一个量。 */
import {checkWork,type DoubleCheck} from '../../schema/book-math-double-check.ts';
export function DoubleCheckPicture({tool,step,fraction}:{tool:DoubleCheck;step:number;fraction:number}){
  const {line,attempts,result}=checkWork(tool),p=step+fraction;
  const x=[155,390,606],hue='#006653';
  return <g fill="#154569" textAnchor="middle" fontSize="31">
    {[line,attempts[0][0],attempts[1][0]].map((s,i)=>{
      if(i&&p<i+1)return null;
      const y=64+102*i;
      const v=i?attempts[i-1][1]:result;
      return <g key={i}>
        <rect x="59" y={y-43} width="681" height="86" rx="14" fill={i?'#eef6fa':'#ddf1ee'}/>
        <text x={x[0]} y={y+10} fontSize="24">{['原式','第一次验算','第二次验算'][i]}</text>
        <text x={x[1]} y={y+10} fontSize={Math.min(31,238/s.length*1.55)}>
          {s.split('□').map((a,j)=><tspan key={j}>{j>0&&<tspan fill={hue} fontWeight="bold">{result}</tspan>}{a}</tspan>)}
        </text>
        <text x="519" y={y+10}>＝</text>
        <text x={x[2]} y={y+10} fill={v===result?hue:'#964717'}>{p>=2+i?v:'□'}</text>
      </g>;
    })}
  </g>;
}
