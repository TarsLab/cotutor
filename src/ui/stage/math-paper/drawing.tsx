/** 直接在图上落笔或拼摆的操作。草稿与交卷图分开保存。 */
import type { Row } from './types.ts';
import { LinePairLab } from '../book-math-line-pair.tsx';
import { SetSquareLab } from '../book-math-set-square.tsx';
import { ShapeHuntLab } from '../book-math-shape-hunt.tsx';
import { PaperSliceLab } from '../book-math-paper-slice.tsx';
import { TileAssemblyLab } from '../book-math-tile-assembly.tsx';
import { TreasurePlanLab } from '../book-math-treasure-plan.tsx';
import { PaperAngleLab } from '../book-math-paper-angle.tsx';
import { CubeViewsLab, CubeQuestionLab } from '../book-math-cube-views.tsx';
import { TriangleHeightLab } from '../book-math-triangle-height.tsx';
import { PolygonFanLab } from '../book-math-polygon-fan.tsx';
import { SymmetryAxesLab } from '../book-math-symmetry-axes.tsx';
import { GridMotionLab } from '../book-math-grid-motion.tsx';
import { ShiftBoardLab } from '../book-math-shift-board.tsx';
import { LatticeAreaLab } from '../book-math-lattice-area.tsx';
import { TileStudioLab } from '../book-math-tile-studio.tsx';
import { BladeTurnLab } from '../book-math-blade-turn.tsx';

export function before({ part, group, id, ids, scratch, write, saveNote, input }: Row) {
  const { groups, at, change, note, disabled } = input;
  return <>
    {part.tool.kind === 'linePair' && <LinePairLab tool={part.tool} disabled={disabled}
      id={part.tool.mode==='自画'?id:undefined}
      ink={at(part.tool.mode==='自画'?id:scratch)}
      onChange={ink=>part.tool.kind==='linePair'&&part.tool.mode==='自画'?change(id,ink):note(scratch,ink)}/>}
    {part.tool.kind === 'setSquare' && <SetSquareLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'shapeHunt' && <ShapeHuntLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'paperSlice' && <PaperSliceLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'tileAssembly' && <TileAssemblyLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'treasurePlan' && <TreasurePlanLab tool={part.tool} disabled={disabled} at={at}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'paperAngle' && <PaperAngleLab tool={part.tool} id={id} ink={at(id)}
      disabled={disabled} onChange={write}/>}
    {part.tool.kind === 'cubeViews' && part.tool.mode==='出题' ?
      <CubeQuestionLab tool={part.tool} ids={ids} blanks={part.blanks} {...{at,change,disabled}}/> :
      part.tool.kind === 'cubeViews' && <CubeViewsLab tool={part.tool} disabled={disabled} field={part.blanks[0]}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'triangleHeight' && <TriangleHeightLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'polygonFan' && <PolygonFanLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'symmetryAxes' && <SymmetryAxesLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'gridMotion' && part.tool.freeSheet && <details style={{width:'100%',maxWidth:670}}>
      <summary data-paper-nav style={{lineHeight:'46px',cursor:'pointer'}}>自由画方格纸（另存，不计入练习）</summary>
      <GridMotionLab tool={part.tool} free disabled={disabled} id={scratch}
        ink={at(scratch)} onChange={saveNote}/>
    </details>}
    {part.tool.kind === 'gridMotion' && <GridMotionLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'shiftBoard' && <ShiftBoardLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'latticeArea' && <LatticeAreaLab tool={part.tool} {...{ disabled, id }}
      ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'tileStudio' && <TileStudioLab tool={part.tool} {...{ disabled, id }}
      ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'bladeTurn' && <BladeTurnLab tool={part.tool} {...{disabled,groups,group,at,change}}/>}
  </>;
}
