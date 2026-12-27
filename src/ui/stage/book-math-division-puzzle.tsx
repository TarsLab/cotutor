/** 竖式谜的蓝框是书上要求补的数。教师按本题讲法指定先后，手指离开时才把解出的数落到对应行。 */
import { useMemo } from 'react';
import { divisionGrid } from '../../schema/book-math-division.ts';
import { puzzleSlots, solveDivision, type Puzzle } from '../../schema/book-math-division-puzzle.ts';

export function PuzzlePicture({ tool, step, fraction }: {tool:Puzzle;step:number;fraction:number}) {
  const answer = useMemo(()=>solveDivision(tool),[tool]);
  const slots = puzzleSlots(tool), { rows, order } = tool;
  const shown = new Set(order.slice(0,step+Number(fraction>=1)).flat());
  const { x,y } = divisionGrid(rows[1].length);
  const target = slots[order[step]?.[0]], right = x(rows[1].length-1)+37;
  const current = target?.row ?? -1;
  const title = current === 0 ? '看商的数位' : current === 1 ? '还原被除数' :
    current === rows.length-1 ? '看余数' : current < 0 ? '读回完整竖式' : current%2 ? '合上落下的数' : '看乘回去的积';
  const hint = current === 0 ? '哪一位和积对应' : current === 1 ? '分掉的加上剩下的' :
    current === rows.length-1 ? '要比除数小' : current < 0 ? '用乘法验算' : current%2 ? '上一行还剩多少' : '找除数的倍数';
  return <g fontSize="37" textAnchor="middle" fill="#193f50">
    <text x="78" y={y(1)+13}>{tool.b}</text>
    <path d={'M'+right+' 45H123Q123 78 106 91'} stroke="#193f50" fill="none" strokeWidth="3"/>
    {rows.map((line,r)=><g key={r}>
      {r>=2 && r%2===0 && <path d={'M120 '+(y(r)+20)+'H'+right} stroke="#193f50" strokeWidth="2.5"/>}
      {[...line].map((digit,c)=>{
        const k = slots.findIndex(s=>s.row===r && s.col===c);
        const active = order[step]?.includes(k);
        if (digit === '·') return null;
        return <g key={c}>
          {k>=0 && !shown.has(k) ? <rect x={x(c)-19} y={y(r)-17} width="38" height="34" rx="6"
            fill={active?'#ffedd1':'#f4f9fa'} stroke={active?'#b55a18':'#6799ae'} strokeWidth={active?3:2}/> :
            <text x={x(c)} y={y(r)+12} fill={k>=0?'#067767':'#193f50'}>{k<0?digit:answer?.grid[r][c]}</text>}
        </g>;
      })}
    </g>)}
    <rect x="391" y="57" width="380" height="223" rx="25" fill="#edf6f4"/>
    <text x="581" y="119" fill="#146f64" fontSize="35">{title}</text>
    <text x="581" y="187" fontSize="32">{hint}</text>
    <text x="581" y="249" fill="#1b637c" fontSize="27">已补 {shown.size} 格　共 {slots.length} 格</text>
  </g>;
}
