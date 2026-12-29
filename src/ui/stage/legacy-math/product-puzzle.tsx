/** 乘法竖式谜与普通竖式共用答框。只有跟学复原数字，答卷直接按课本排空格。 */
import { type ReactNode } from 'react';
import { puzzleSlots } from '../../../schema/legacy-math/division-puzzle.ts';
import { solveProduct, puzzleX, puzzleY, type ProductPuzzle } from '../../../schema/legacy-math/product-puzzle.ts';

export const ProductPuzzlePicture = { solveProduct, puzzleSlots, puzzleX, puzzleY };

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
