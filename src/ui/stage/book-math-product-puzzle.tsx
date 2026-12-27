/** 乘法竖式谜与普通竖式共用答框。只有跟学复原数字，答卷直接按课本排空格。 */
import { useMemo, type ReactNode } from 'react';
import { puzzleSlots } from '../../schema/book-math-division-puzzle.ts';
import { solveProduct, puzzleX, puzzleY, type ProductPuzzle } from '../../schema/book-math-product-puzzle.ts';

export function ProductPuzzlePicture({tool, step, fraction}: {tool: ProductPuzzle; step: number; fraction: number}) {
  const answer = useMemo(() => solveProduct(tool), [tool]);
  const slots = puzzleSlots(tool), { rows, order } = tool;
  const shown = new Set(order.slice(0,step+Number(fraction>=1)).flat());
  const group = order[step], row = slots[group?.[0]]?.row;
  const right = puzzleX(rows[0].length-1)+31;
  return <g fill="#1b4351" fontSize="39" textAnchor="middle">
    <path d={'M39 136H'+right+'M39 266H'+right} stroke="#214255" strokeWidth="3"/>
    <text x={right-161} y={puzzleY(1)+12}>×</text>
    {rows.map((line,r) => [...line].map((s,c) => {
      if (s === '·') return null;
      const i = slots.findIndex(t => t.row===r && t.col===c), active = group?.includes(i);
      const x = puzzleX(c), y = puzzleY(r);
      return <g key={r+'-'+c}>
        {s==='□' && <rect x={x-25} y={y-24} width="50" height="48" rx="6"
          fill={active?'#ffedd1':'#f2f7f7'} stroke={active?'#b95c15':'#97b3bf'} strokeWidth={active?3:2}/>}
        <text x={x} y={y+13} fill={s==='□'?'#046858':'#1b4351'}>{s!=='□'?s:shown.has(i)?answer?.grid[r][c]:''}</text>
      </g>;
    }))}
    <rect x="397" y="62" width="370" height="210" rx="21" fill="#eff7f5"/>
    <text x="582" y="122" fontSize="32" fill="#006954">{['推第一个乘数','推第二个乘数','用个位乘','用十位乘','合起来'][row]??'把算式读一遍'}</text>
    <text x="582" y="184" fontSize="29">{['看第一个部分积','看第二个部分积','检查末尾的数','末位在十位','按数位相加'][row]??'把两个部分积都验一遍'}</text>
    <text x="582" y="239" fontSize="24">已补 {shown.size} 格　共 {slots.length} 格</text>
  </g>;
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
