/**
 * 通用与旧版答卷按本卷涉及的布局加载联动预览。只读本问原笔，合圈时另读前两问。
 * 移竖式、标面和补数直接写原格，验算依赖格后选择，仍显示在作答区下面。
 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import type { PreviewLayout } from '../../../schema/book-math-preview.ts';
import { paperFeatures, previewNames } from '../book-paper-features.ts';

const modules = {
  exchangeSheet: () => import('../book-math-exchange-sheet.tsx'),
  tryValues: () => import('../book-math-try-values.tsx'),
  measureTrap: () => import('../book-math-measure-trap.tsx'),
  surveyProduct: () => import('../book-math-survey-product.tsx'),
  decimalProduct: () => import('../book-math-decimal-product.tsx'),
  boundProduct: () => import('../book-math-bound-product.tsx'),
  crease: () => import('../book-math-crease.tsx'),
  decimalColumn: () => import('../book-math-decimal-column.tsx'),
  decimalPuzzle: () => import('../book-math-decimal-puzzle.tsx'),
  integerRings: () => import('../book-math-integer-rings.tsx'),
  fold: () => import('../book-math-fold.tsx'),
  operationLaw: () => import('../book-math-operation-law.tsx'),
};
type Board<K extends PreviewLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<PreviewLayout, Board<PreviewLayout>>(modules, previewNames);
export const { ready, preload } = boards;

function loaded<K extends PreviewLayout>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function before({ part, group, id, ids, write, input }: Row) {
  const { tool, blanks, answer } = part;
  const [layout] = previewNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('联动预览与原格不符');
  const { groups, at, change, disabled } = input;
  switch (tool.kind) {
    case 'exchangeSheet': {
      const { ExchangeSheetLab } = loaded(tool.kind);
      return <ExchangeSheetLab tool={tool} input={ids.map(at)}/>;
    }
    case 'tryValues': {
      const { TryValuesLab } = loaded(tool.kind);
      return <TryValuesLab tool={tool} field={blanks[0]} input={at(id)}/>;
    }
    case 'measureTrap': {
      const { MeasureTrapLab } = loaded(tool.kind);
      return <MeasureTrapLab input={ids.map(at)}/>;
    }
    case 'surveyProduct': {
      const { SurveyProductLab } = loaded(tool.kind);
      return <SurveyProductLab tool={tool} input={ids.map(at)}/>;
    }
    case 'decimalProduct': {
      const { DecimalProductLab } = loaded(tool.kind);
      return <DecimalProductLab tool={tool} input={ids.map(at)}/>;
    }
    case 'boundProduct': {
      const { BoundPreview } = loaded(tool.kind);
      return <BoundPreview tool={tool} first={at(id)} second={at(ids[1])}/>;
    }
    case 'crease': {
      const { CreasePreview } = loaded(tool.kind);
      return <CreasePreview tool={tool} ink={ids.map(at)}/>;
    }
    case 'decimalColumn': {
      const { DecimalColumnLab } = loaded(tool.kind);
      return tool.arrange && <DecimalColumnLab {...{ tool, disabled, id }} ink={at(id)} onChange={write}/>;
    }
    case 'decimalPuzzle': {
      const { DecimalPuzzleLab } = loaded(tool.kind);
      return <DecimalPuzzleLab {...{ tool, disabled, ids, at, change }}/>;
    }
    case 'integerRings': {
      const { JoinedRings } = loaded(tool.kind);
      return tool.other && group >= 2 && <JoinedRings left={tool} right={tool.other}
        a={at(groups[group - 2][0])} b={at(groups[group - 1][0])}/>;
    }
    case 'fold': {
      const { FoldPaper } = loaded(tool.kind);
      return <FoldPaper tool={tool} disabled={disabled} ink={at(id)}
        id={blanks[0].kind === 'faces' ? id : undefined} onChange={write}/>;
    }
    case 'operationLaw': {
      const { DecimalExamplePreview } = loaded(tool.kind);
      return <DecimalExamplePreview tool={tool} inks={ids.map(at)}/>;
    }
  }
}

export function after({ part: { tool }, ids, input: { at } }: Row) {
  if (tool.kind !== 'decimalColumn' || !tool.verify) return;
  const { DecimalVerify } = loaded(tool.kind);
  return <DecimalVerify tool={tool} value={at(ids[ids.length - 2])} choice={at(ids[ids.length - 1])}/>;
}

export function fields({ part: { tool } }: Row) {
  if (tool.kind === 'decimalPuzzle') return null;
}

export function cell(_row: Row, _index: number, blank: MathBlank) {
  if (blank.kind === 'columnSeat' || blank.kind === 'faces') return null;
}
