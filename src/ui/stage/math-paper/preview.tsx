/** 依赖孩子已写内容的预览、竖式校验和原笔联动。 */
import type { Row } from './types.ts';
import { BoundPreview } from '../book-math-bound-product.tsx';
import { CreasePreview } from '../book-math-crease.tsx';
import { DecimalExamplePreview } from '../book-math-operation-law.tsx';
import { ExchangeSheetLab } from '../book-math-exchange-sheet.tsx';
import { TryValuesLab } from '../book-math-try-values.tsx';
import { MeasureTrapLab } from '../book-math-measure-trap.tsx';
import { SurveyProductLab } from '../book-math-survey-product.tsx';
import { DecimalProductLab } from '../book-math-decimal-product.tsx';
import { DecimalColumnLab, DecimalVerify } from '../book-math-decimal-column.tsx';
import { DecimalPuzzleLab } from '../book-math-decimal-puzzle.tsx';
import { JoinedRings } from '../book-math-integer-rings.tsx';
import { FoldPaper } from '../book-math-fold.tsx';

export function before({ part, group, id, ids, write, input }: Row) {
  const { groups, at, change, disabled } = input;
  return <>
    {part.tool.kind === 'exchangeSheet' && <ExchangeSheetLab tool={part.tool} input={ids.map(id=>at(id))}/>}
    {part.tool.kind === 'tryValues' && <TryValuesLab tool={part.tool} field={part.blanks[0]} input={at(id)}/>}
    {part.tool.kind === 'measureTrap' && <MeasureTrapLab input={ids.map(id=>at(id))}/>}
    {part.tool.kind === 'surveyProduct' && <SurveyProductLab tool={part.tool} input={ids.map(id=>at(id))}/>}
    {part.tool.kind === 'decimalProduct' && (part.tool.work || part.tool.mode === '变倍' || part.tool.mode === '验算') &&
      <DecimalProductLab tool={part.tool} input={ids.map(id=>at(id))}/>}
    {part.tool.kind === 'boundProduct' && <BoundPreview tool={part.tool}
      first={at(id)} second={at(ids[1])}/>}
    {part.tool.kind === 'crease' && <CreasePreview tool={part.tool} ink={ids.map(at)}/>}
    {part.tool.kind === 'decimalColumn' && part.tool.arrange && <DecimalColumnLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'decimalPuzzle' && <DecimalPuzzleLab tool={part.tool} disabled={disabled}
      ids={ids} at={at} change={change}/>}
    {part.tool.kind === 'integerRings' && part.tool.other && group>=2 &&
      <JoinedRings left={part.tool} right={part.tool.other} a={at(groups[group-2][0])} b={at(groups[group-1][0])}/>}
    {part.tool.kind === 'fold' && <FoldPaper tool={part.tool} disabled={disabled} ink={at(id)}
      id={part.blanks[0].kind === 'faces' ? id : undefined} onChange={write}/>}
    {part.tool.kind==='operationLaw'&&part.tool.decimal&&!part.tool.numbers&&
      <DecimalExamplePreview tool={part.tool} inks={ids.map(at)}/>}
  </>;
}

export function after({ part, ids, input: { at } }: Row) {
  return part.tool.kind === 'decimalColumn' && part.tool.verify &&
    <DecimalVerify tool={part.tool} value={at(ids[part.blanks.length-2])} choice={at(ids[part.blanks.length-1])}/>;
}
