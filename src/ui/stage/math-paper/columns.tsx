/** 竖式与数位布局。演算区另存笔记，印刷数字不占手写格。 */
import type { Row } from './types.ts';
import type { MathPart } from '../../../schema/book-math-part.ts';
import { divisionDraft, divisionWork } from '../../../schema/book-math-division.ts';
import { byDigit, productDraft, longProductWork } from '../../../schema/book-math-long-product.ts';
import { ProductPuzzlePaper } from '../book-math-product-puzzle.tsx';
import { LatticePaper } from '../book-math-lattice.tsx';
import { LongProductPaper } from '../book-math-long-product-paper.tsx';
import { PlaceSumPaper } from '../book-math-place-sum.tsx';
import { DivisionPaper, PuzzlePaper } from '../book-math-division-paper.tsx';
import { ProductPaper } from '../book-math-product-paper.tsx';

export function draft({ tool }: MathPart) {
  return !!(divisionDraft(tool) || productDraft(tool));
}

export function digit({ tool }: MathPart, i: number) {
  return tool.kind === 'divisionPuzzle' ||
    tool.kind === 'longDivision' && tool.paper === 'digits' && i < divisionWork(tool).fields.length ||
    tool.kind === 'longProduct' && byDigit(tool) && i < longProductWork(tool).fields.length + Number(tool.paper === 'align') ||
    tool.kind === 'product' && tool.paper === 'digits' && i < String(tool.a * tool.b).length - (tool.prefill ?? 0);
}

export function fields({ part, input, id, scratch, field }: Row) {
  const { tool, blanks } = part, count = blanks.length;
  const view = part.answer?.views[0];
  if (view && (view.kind !== 'columns' || view.layout !== tool.kind || view.bind.length !== count))
    throw Error('竖式布局与原格不符');
  const { disabled, at, change, note } = input;
  const working = { count, field, setup: id, carries: scratch, disabled, at, change, note };
  switch (tool.kind) {
    case 'placeSum': return <PlaceSumPaper {...{ tool, count, field }}/>;
    case 'productPuzzle': return <ProductPuzzlePaper {...{ tool, field }}/>;
    case 'lattice': return <LatticePaper {...{ tool, field }}/>;
    case 'divisionPuzzle': return <PuzzlePaper {...{ tool, field }}/>;
    case 'longDivision': if (tool.paper === 'digits') return <DivisionPaper {...{ tool, count, field }}/>; break;
    case 'longProduct': if (byDigit(tool)) return <LongProductPaper tool={tool} {...working}/>; break;
    case 'product': return <ProductPaper tool={tool} {...working}/>;
  }
}

export function after({ part, group, input }: Row) {
  const { tool } = part;
  if ((tool.kind === 'longDivision' || tool.kind === 'longProduct') && draft(part))
    return <div className="bk-math-draft"><small data-paper-nav>{tool.verify ? '演算、验算' : '列竖式'}</small>{input.draft(group)}</div>;
}
