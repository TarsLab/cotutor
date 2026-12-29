/**
 * 标记题沿用原笔。排卡占整个原格，两两结合与点小数点只替换选择按钮，
 * 其余格保留原有的手写或小数键盘。
 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import type { MarkLayout } from '../../../schema/book-math-marks.ts';
import { mathSelections, toggleChoice } from '../../../schema/book-math-options.ts';
import { markNames, paperFeatures } from '../book-paper-features.ts';

const modules = {
  runningScores: () => import('../book-math-rank-list.tsx'),
  regroup: () => import('../book-math-regroup.tsx'),
  decimalProduct: () => import('../book-math-decimal-dot.tsx'),
};
type Board<K extends MarkLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<MarkLayout, Board<MarkLayout>>(modules, markNames);
export const { ready, preload } = boards;

function loaded<K extends MarkLayout>({ part, ids }: Row, kind: K) {
  const [layout] = markNames(part);
  if (layout !== kind || part.answer && part.answer.views[0].bind.length !== ids.length)
    throw Error('标记布局与原格不符');
  return boards.loaded.get(kind) as Board<K>;
}

export function cell(row: Row, index: number, blank: MathBlank) {
  if (blank.kind !== 'rankCards') return;
  const { RankList } = loaded(row, 'runningScores');
  const { input: { at, change, disabled }, ids } = row;
  const id = ids[index];
  return <RankList id={id} names={blank.names} labels={blank.names} ascending={false}
    title={blank.label} ink={at(id)} disabled={disabled} onChange={ink => change(id, ink)}/>;
}

export function control(row: Row, id: string, blank: MathBlank) {
  if (blank.kind !== 'choice') return;
  const { part: { tool }, input: { at, change, disabled } } = row;
  if (tool.kind === 'regroup') {
    const { PairCards } = loaded(row, tool.kind);
    return <PairCards tool={tool} {...{ id, disabled }} field={blank}
      ink={at(id)} onChange={ink => change(id, ink)}/>;
  }
  if (tool.kind === 'decimalProduct' && tool.mode === '点位') {
    const { DotPaper } = loaded(row, tool.kind);
    return <DotPaper choices={blank.choices}
      selected={mathSelections(at(id), blank.choices, blank.many)} {...{ id, disabled }}
      choose={i => change(id, toggleChoice(blank, at(id), i))}/>;
  }
}
