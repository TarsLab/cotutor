/**
 * 作图卷在打开时只取有答格的画板。同一控件可服务旧稿和 drawing@1，
 * 作图笔、题旁手写格、另存的自由画纸仍按原格号区分，收起后不复用手势状态。
 */
import type { ReactNode } from 'react';
import type { Row } from './types.ts';
import type { MathBlank, MathTool } from '../../../schema/book-math-part.ts';
import type { DrawingLayout } from '../../../schema/book-math-drawing.ts';
import { drawingNames, paperFeatures } from '../book-paper-features.ts';

function first({ id, input: { disabled, at }, write }: Row) {
  return { id, ink: at(id), disabled, onChange: write };
}
type Board = (row: Row) => ReactNode;
type Single<K extends DrawingLayout> = (props: ReturnType<typeof first> & { tool: Extract<MathTool, { kind: K }> }) => ReactNode;

// 大部分画板只写第一个格。带草稿、跨格联动或需要读取别处原笔的在下面分别接线。
function single<K extends DrawingLayout>(kind: K, load: () => Promise<Single<K>>): () => Promise<Board> {
  const matches = (tool: MathTool): tool is Extract<MathTool, { kind: K }> => tool.kind === kind;
  return async () => {
    const Lab = await load();
    return row => matches(row.part.tool) && <Lab tool={row.part.tool} {...first(row)}/>;
  };
}

const boards = paperFeatures<DrawingLayout, Board>({
  setSquare: single('setSquare', async () => (await import('../book-math-set-square.tsx')).SetSquareLab),
  shapeHunt: single('shapeHunt', async () => (await import('../book-math-shape-hunt.tsx')).ShapeHuntLab),
  paperSlice: single('paperSlice', async () => (await import('../book-math-paper-slice.tsx')).PaperSliceLab),
  tileAssembly: single('tileAssembly', async () => (await import('../book-math-tile-assembly.tsx')).TileAssemblyLab),
  paperAngle: single('paperAngle', async () => (await import('../book-math-paper-angle.tsx')).PaperAngleLab),
  triangleHeight: single('triangleHeight', async () => (await import('../book-math-triangle-height.tsx')).TriangleHeightLab),
  polygonFan: single('polygonFan', async () => (await import('../book-math-polygon-fan.tsx')).PolygonFanLab),
  symmetryAxes: single('symmetryAxes', async () => (await import('../book-math-symmetry-axes.tsx')).SymmetryAxesLab),
  shiftBoard: single('shiftBoard', async () => (await import('../book-math-shift-board.tsx')).ShiftBoardLab),
  latticeArea: single('latticeArea', async () => (await import('../book-math-lattice-area.tsx')).LatticeAreaLab),
  tileStudio: single('tileStudio', async () => (await import('../book-math-tile-studio.tsx')).TileStudioLab),
  linePair: async () => {
    const { LinePairLab } = await import('../book-math-line-pair.tsx');
    return ({ part: { tool }, id, scratch, write, saveNote, input: { at, disabled } }) => {
      if (tool.kind !== 'linePair') return;
      const draw = tool.mode === '自画';
      return <LinePairLab tool={tool} disabled={disabled} id={draw ? id : undefined}
        ink={at(draw ? id : scratch)} onChange={draw ? write : saveNote}/>;
    };
  },
  treasurePlan: async () => {
    const { TreasurePlanLab } = await import('../book-math-treasure-plan.tsx');
    return row => row.part.tool.kind === 'treasurePlan' &&
      <TreasurePlanLab tool={row.part.tool} {...first(row)} at={row.input.at}/>;
  },
  cubeViews: async () => {
    const { CubeQuestionLab, CubeViewsLab } = await import('../book-math-cube-views.tsx');
    return row => {
      const { part: { tool, blanks }, input: { at, change, disabled }, ids } = row;
      if (tool.kind !== 'cubeViews') return;
      return tool.mode === '出题' ? <CubeQuestionLab {...{ tool, ids, blanks, at, change, disabled }}/> :
        <CubeViewsLab tool={tool} field={blanks[0]} {...first(row)}/>;
    };
  },
  gridMotion: async () => {
    const { GridMotionLab } = await import('../book-math-grid-motion.tsx');
    return row => {
      const { part: { tool }, scratch, input: { at, disabled }, saveNote } = row;
      if (tool.kind !== 'gridMotion') return;
      return <>
        {tool.freeSheet && <details style={{ width: '100%', maxWidth: 670 }}>
          <summary data-paper-nav style={{ lineHeight: '46px', cursor: 'pointer' }}>自由画方格纸（另存，不计入练习）</summary>
          <GridMotionLab tool={tool} free disabled={disabled} id={scratch} ink={at(scratch)} onChange={saveNote}/>
        </details>}
        <GridMotionLab tool={tool} {...first(row)}/>
      </>;
    };
  },
  bladeTurn: async () => {
    const { BladeTurnLab } = await import('../book-math-blade-turn.tsx');
    return ({ part: { tool }, group, input: { groups, disabled, at, change } }) => tool.kind === 'bladeTurn' &&
      <BladeTurnLab {...{ tool, group, groups, disabled, at, change }}/>;
  },
}, drawingNames);
export const { ready, preload } = boards;

export function before(row: Row) {
  const [name] = drawingNames(row.part);
  const view = row.part.answer?.views[0];
  if (!name || name !== row.part.tool.kind || view && view.bind.length !== row.ids.length)
    throw Error('作图布局与原格不符');
  return boards.loaded.get(name)!(row);
}

// 出题时由同一画板处理模型、方向和投影，其他问保持题旁的选择、手写和小数键盘。
export function fields({ part: { tool } }: Row) {
  if (tool.kind === 'cubeViews' && tool.mode === '出题') return null;
}

// 画板已经写入的格不再显示第二个输入框。旧积木题还会在画板下另放一格连线。
export function cell(_row: Row, _index: number, blank: MathBlank) {
  if (blank.kind !== 'choice' && blank.kind !== 'digits' && blank.kind !== 'decimalKeys' && blank.kind !== 'links') return null;
}
