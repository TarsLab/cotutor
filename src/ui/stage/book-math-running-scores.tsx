/** 横着加各队成绩，竖着比较同一列。最后切换排名依据，原来三行的次序保持不变。 */
import type { MathPanel } from './book-math-pen.ts';
import {scoreWork,type RunningScores} from '../../schema/book-math-running-scores.ts';
export function RunningScoresPicture({ pen, tool, step, fraction }: MathPanel<RunningScores>) {
  const {first,prior,last,round,single,total,amounts}=scoreWork(tool);
  const p=step+fraction,done=p>=5,green='#056453',blue='#1b4a67';
  const headers=first?['选手','第1轮']:['选手','之前累计','第'+round+'轮','本轮后累计'];
  const x=first?[244,510]:[86,254,420,637];
  const order=done?total:single;
  return pen(0, {
    blue,
    content: headers.map((s,j)=>pen(1, { x: x[j], j, fill: j===x.length-1-Number(!first&&!done)?green:blue, s })),
    content2: tool.names.map((name,i)=>{
        const y=99+62*i;
        const labels=first?[name,last[i]]:[name,prior[i],last[i],p>=2+i?amounts[i]:'？'];
        return pen(2, {
          name, y, active: !first&&p>=1+i&&p<2+i,
          content: labels.map((v,j)=>pen(3, { j, x: x[j], y, fill: j===x.length-1?green:blue, v })),
          content2: !first&&<>
              {pen(4, { y })}
              {pen(5, { y })}
            </>,
        });
      }),
    content3: p>=1&&pen(6, { green, content: done?'累计':'本轮', order }),
  });
}
