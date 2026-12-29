/**
 * 图尺和周长图按题加载。只有移取周长时还需要图尺接收线段。旧量角器供未声明的
 * 量角和作图使用，新射线控件通过独立入口加载。
 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import type { MeasureLayout } from '../../../schema/book-math-measure.ts';
import { measureNames, paperFeatures } from '../book-paper-features.ts';

const modules = {
  ruler: () => import('../book-math-ruler.tsx'),
  perimeter: () => import('../book-math-perimeter.tsx'),
  protractor: () => import('../book-math-protractor.tsx'),
};
type Kind = MeasureLayout | 'protractor';
type Board<K extends Kind> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<Kind, Board<Kind>>(modules, measureNames);
export const { ready, preload } = boards;

function loaded<K extends Kind>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function before({ part, id, ids, write, input: { at, disabled } }: Row) {
  const { tool, answer, blanks: [blank] } = part;
  const [layout] = measureNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('测量布局与原格不符');
  switch (tool.kind) {
    case 'protractor': {
      const { ProtractorLab } = loaded(tool.kind);
      const draw = blank.kind === 'ray';
      return <ProtractorLab tool={tool} disabled={disabled} id={draw ? id : undefined}
        ink={draw ? at(id) : []} onChange={write}/>;
    }
    case 'perimeter': {
      const { PerimeterLab } = loaded(tool.kind);
      const Ruler = tool.mode === '移取' ? loaded('ruler').RulerPaper : undefined;
      return <>
        <PerimeterLab tool={tool}/>
        {Ruler && <Ruler tool={{ kind: 'empty', limit: tool.limit }} {...{ id, disabled }} ink={at(id)} onChange={write}/>}
      </>;
    }
    case 'ruler': {
      const { RulerPaper } = loaded(tool.kind);
      return <RulerPaper {...{ tool, id, disabled }} ink={at(id)} onChange={write}/>;
    }
  }
}

export function cell(_row: Row, _index: number, blank: MathBlank) {
  if (blank.kind === 'segment' || blank.kind === 'ray') return null;
}
