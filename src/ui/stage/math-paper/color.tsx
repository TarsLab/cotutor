/**
 * 涂色、定位和面积操作在图上写首格。辨认梯形与首组选项共用原笔，读转盘、
 * 比大小和画完后的计算仍由卷面提供选项与键盘。
 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import type { ColorLayout } from '../../../schema/book-math-color.ts';
import { mathSelections, toggleChoice } from '../../../schema/book-math-options.ts';
import { colorNames, paperFeatures } from '../book-paper-features.ts';

const modules = {
  decimalTrack: () => import('../book-math-decimal-track.tsx'),
  decimalPaint: () => import('../book-math-decimal-paint.tsx'),
  areaRuler: () => import('../book-math-area-ruler.tsx'),
  areaPaint: () => import('../book-math-area-paint.tsx'),
  chancePaint: () => import('../book-math-chance-paint.tsx'),
};
type Board<K extends ColorLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<ColorLayout, Board<ColorLayout>>(modules, colorNames);
export const { ready, preload } = boards;

function loaded<K extends ColorLayout>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function before({ part, id, ids, write, input: { at, disabled } }: Row) {
  const { tool, answer, blanks: [blank] } = part;
  const [layout] = colorNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('涂色布局与原格不符');
  const props = { id, ink: at(id), disabled, onChange: write };
  switch (tool.kind) {
    case 'decimalTrack': {
      const { DecimalTrackLab } = loaded(tool.kind);
      return <DecimalTrackLab tool={tool} {...props}/>;
    }
    case 'decimalPaint': {
      const { DecimalPaintLab } = loaded(tool.kind);
      return <DecimalPaintLab tool={tool} {...props}/>;
    }
    case 'areaRuler': {
      const { AreaRulerLab, TrapPicker } = loaded(tool.kind);
      if (!tool.identify) return <AreaRulerLab tool={tool} {...props}/>;
      if (blank.kind === 'choice') return <TrapPicker tool={tool}
        selected={mathSelections(props.ink, blank.choices, true)}
        pick={disabled ? undefined : i => write(toggleChoice(blank, at(id), i))}/>;
      return;
    }
    case 'areaPaint': {
      const { AreaPaintLab } = loaded(tool.kind);
      return <AreaPaintLab tool={tool} {...props}/>;
    }
    case 'chancePaint': {
      const { ChancePaintLab } = loaded(tool.kind);
      return <ChancePaintLab tool={tool} {...props}/>;
    }
  }
}

export function cell(_row: Row, _index: number, blank: MathBlank) {
  switch (blank.kind) {
    case 'scalePoints': case 'decimalFill': case 'rulerFoot': case 'paintedArea': case 'chanceFill': return null;
  }
}
