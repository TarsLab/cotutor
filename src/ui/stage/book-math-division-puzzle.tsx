/** 竖式谜的蓝框是书上要求补的数。教师按本题讲法指定先后，手指离开时才把解出的数落到对应行。 */
import type { MathPanel } from './book-math-pen.ts';
import { useMemo } from 'react';
import { divisionGrid } from '../../schema/book-math-division.ts';
import { puzzleSlots, solveDivision, type Puzzle } from '../../schema/book-math-division-puzzle.ts';

export function PuzzlePicture({ pen, tool, step, fraction }: MathPanel<Puzzle>) {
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
  return pen(0, {
    y: y(1)+13, b: tool.b, d: 'M'+right+' 45H123Q123 78 106 91',
    content: rows.map((line,r)=>pen(1, {
        r, content: r>=2 && r%2===0 && pen(2, { d: 'M120 '+(y(r)+20)+'H'+right }),
        content2: [...line].map((digit,c)=>{
            const k = slots.findIndex(s=>s.row===r && s.col===c);
            const active = order[step]?.includes(k);
            if (digit === '·') return null;
            return pen(3, {
              c,
              content: k>=0 && !shown.has(k) ? pen(4, { x: x(c)-19, y: y(r)-17, active }) :
                  pen(5, { x: x(c), y: y(r)+12, active: k>=0, content: k<0?digit:answer?.grid[r][c] }),
            });
          }),
      })),
    title, hint, size: shown.size, length: slots.length,
  });
}
