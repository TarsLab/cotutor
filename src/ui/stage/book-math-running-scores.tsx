/** 横着加各队成绩，竖着比较同一列。最后切换排名依据，原来三行的次序保持不变。 */
import {scoreWork,type RunningScores} from '../../schema/book-math-running-scores.ts';
export function RunningScoresPicture({tool,step,fraction}:{tool:RunningScores;step:number;fraction:number}){
  const {first,prior,last,round,single,total,amounts}=scoreWork(tool);
  const p=step+fraction,done=p>=5,green='#056453',blue='#1b4a67';
  const headers=first?['选手','第1轮']:['选手','之前累计','第'+round+'轮','本轮后累计'];
  const x=first?[244,510]:[86,254,420,637];
  const order=done?total:single;
  return <g fontSize="30" textAnchor="middle" fill={blue}>
    {headers.map((s,j)=><text x={x[j]} y="46" key={j} fill={j===x.length-1-Number(!first&&!done)?green:blue}>{s}</text>)}
    {tool.names.map((name,i)=>{
      const y=99+62*i;
      const labels=first?[name,last[i]]:[name,prior[i],last[i],p>=2+i?amounts[i]:'？'];
      return <g key={name}>
        <rect x="16" y={y-31} width="768" height="56" rx="9" fill={!first&&p>=1+i&&p<2+i?'#ffefce':'#e6f2f9'}/>
        {labels.map((v,j)=><text key={j} x={x[j]} y={y+9} fill={j===x.length-1?green:blue}>{v}</text>)}
        {!first&&<>
          <text x="337" y={y+9}>＋</text>
          <text x="519" y={y+9}>＝</text>
        </>}
      </g>;
    })}
    {p>=1&&<text x="400" y="305" fill={green}>{done?'累计':'本轮'}从高到低　{order}</text>}
  </g>;
}
