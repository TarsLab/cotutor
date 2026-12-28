/** 乘法竖式谜与普通竖式共用答框。只有跟学复原数字，答卷直接按课本排空格。 */
import type { MathPanel } from './book-math-pen.ts';
import { useMemo, type ReactNode } from 'react';
import { puzzleSlots } from '../../schema/book-math-division-puzzle.ts';
import { solveProduct, puzzleX, puzzleY, type ProductPuzzle } from '../../schema/book-math-product-puzzle.ts';

export function ProductPuzzlePicture({ pen, tool, step, fraction }: MathPanel<ProductPuzzle>) {
  const answer = useMemo(() => solveProduct(tool), [tool]);
  const slots = puzzleSlots(tool), { rows, order } = tool;
  const shown = new Set(order.slice(0,step+Number(fraction>=1)).flat());
  const group = order[step], row = slots[group?.[0]]?.row;
  const right = puzzleX(rows[0].length-1)+31;
  return pen(0, {
    d: 'M39 136H'+right+'M39 266H'+right, x: right-161, y: puzzleY(1)+12,
    content: rows.map((line,r) => [...line].map((s,c) => {
        if (s === '·') return null;
        const i = slots.findIndex(t => t.row===r && t.col===c), active = group?.includes(i);
        const x = puzzleX(c), y = puzzleY(r);
        return pen(1, {
          key: r+'-'+c, content: s==='□' && pen(2, { x, y, active }), x, y, active: s==='□',
          content2: s!=='□'?s:shown.has(i)?answer?.grid[r][c]:'',
        });
      })),
    content2: ['推第一个乘数','推第二个乘数','用个位乘','用十位乘','合起来'][row]??'把算式读一遍',
    content3: ['看第一个部分积','看第二个部分积','检查末尾的数','末位在十位','按数位相加'][row]??'把两个部分积都验一遍', size: shown.size,
    length: slots.length,
  });
}

export function ProductPuzzlePaper({tool,field}: {tool: ProductPuzzle; field(i:number): ReactNode}) {
  const slots = puzzleSlots(tool);
  return <div className="bk-product-work bk-two-rows" data-wide={tool.rows[0].length===5||undefined}>
    <div className="bk-product-array">{tool.rows.map((line,r) =>
      <div key={r} className={'bk-product-digits bk-partial-row'+(r===2||r===4?' bk-product-result':'')}>
        {[...line].map((s,c) => <span key={c}>{s==='□'?field(slots.findIndex(t=>t.row===r&&t.col===c)):
          s!=='·'?s:r===1&&c===line.length-3?'×':null}</span>)}
      </div>)}
    </div>
  </div>;
}
