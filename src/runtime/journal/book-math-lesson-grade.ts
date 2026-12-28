/**
 * 核对独立小问。原题、允许的写法和笔迹分开读取，避免同一道算式得数相等就放过错写的中间行。
 * 点击和作图用原笔核对，识图只负责转写，选项和示范答案不进入提示词。
 */
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import type { PaperVerdict } from '../../schema/book-squares.ts';
import { computedRow } from '../../schema/book-math-computed-row.ts';
import { lawMismatches } from '../../schema/book-math-operation-law.ts';
import { sampleMismatch } from '../../schema/book-math-sample-log.ts';
import { chanceTableMismatch } from '../../schema/book-math-chance-table.ts';
import { rollMismatch } from '../../schema/book-math-dice-trial.ts';
import { paintMismatch } from '../../schema/book-math-area-paint.ts';
import { latticeMismatch } from '../../schema/book-math-lattice-area.ts';
import { trapMismatch } from '../../schema/book-math-measure-trap.ts';
import { exchangeMismatch } from '../../schema/book-math-exchange-sheet.ts';
import { surveyMismatch } from '../../schema/book-math-survey-product.ts';
import { priceMismatches } from '../../schema/book-math-book-price.ts';
import { splitMismatches } from '../../schema/book-math-split-product.ts';
import { isAboveHundredMillion } from '../../schema/book-math-number-workshop.ts';
import { formulaMatches } from '../../schema/book-math-make-formula.ts';
import { letterMatches } from '../../schema/book-math-letters.ts';
import { decimalKeyValue, decimalCanonical } from '../../schema/book-math-decimal-keys.ts';
import { mathText, independentSteps } from '../../schema/book-math-order.ts';

export function mathSlot(plan: MathLessonPlan, cell: string) {
  const slot = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
  const i = plan.fields.findIndex(field => field.includes(slot));
  if (i < 0) return;
  const part = plan.parts[i], column = plan.fields[i].indexOf(slot);
  return { part, column, blank: part.blanks[column] };
}

export function gradeMathBlank(plan: MathLessonPlan, cell: string, read: string, key: string): PaperVerdict {
  const field = mathSlot(plan, cell);
  if (!field || !read || read === '?') return 'unclear';
  const { part, column, blank } = field;
  if (computedRow(part)) return 'unclear';
  const answers: string[] = JSON.parse(key);
  if (part.tool.kind === 'makeFormula' && blank.kind === 'formulaKeys') {
    return formulaMatches(part.tool, read) ? 'correct' : 'retry';
  }
  if (blank.kind==='decimalKeys' && blank.mode==='等值')
    return decimalKeyValue(blank.mode,read)&&answers.some(s=>decimalCanonical(s)===decimalCanonical(read))?'correct':'retry';
  if (blank.kind==='decimalKeys'||blank.kind === 'choice') return answers.includes(read) ? 'correct' : 'retry';
  if (blank.kind==='letterKeys')return answers.some(s=>letterMatches(blank.mode,read,s))?'correct':'retry';
  let value = mathText(read);
  if (blank.kind === 'text' && value === '/') value = '÷';
  if (blank.kind === 'expression' || blank.kind === 'fraction') {
    value = value.replace(/^=/, '').replaceAll('⁄', '/');
    // 分数减法的中间式要保留分数线。纯整数算式仍兼容孩子用斜线表示除法。
    if (blank.kind === 'expression' && !answers.some(v => v.includes('/'))) value = value.replaceAll('/', '÷');
  }
  if (blank.kind === 'digits' && blank.suffix) {
    if (value.endsWith('(' + blank.suffix + ')')) value = value.slice(0, -blank.suffix.length - 2);
    else if (value.endsWith(blank.suffix)) value = value.slice(0, -blank.suffix.length);
  }
  if (part.tool.kind==='regroup' && blank.kind==='expression' && /^\d+(?:\.\d+)?$/.test(value) &&
      answers.some(v=>decimalCanonical(v)===decimalCanonical(value)))return 'correct';
  if (answers.some(v => mathText(v) === value)) return 'correct';
  // 算完小括号后，书上保留的中括号也可以改写成小括号。不能省掉这一层。
  if (part.tool.kind === 'order' && blank.kind === 'expression' &&
      answers.some(v => v.includes('[') && !v.includes('(') && v.replaceAll('[', '(').replaceAll(']', ')') === value))
    return 'correct';
  if (!part.form && part.tool.kind === 'order' && column === Number(part.blanks[0]?.kind === 'choice') && part.blanks.length - column === 3 &&
    independentSteps(part.tool.expression)?.lines.includes(value)) return 'correct';
  return 'retry';
}

/** 配套多解按列对齐。换一格后重验本行的原笔，不能把两组正确解的局部拼成新的凭据。 */
export function gradeMathRow(plan: MathLessonPlan, group: string[], values: (string | undefined)[], keys: ReadonlyMap<string,string>):
  { verdict: PaperVerdict; corrections?: string[] } {
  const field = mathSlot(plan, group[0]);
  if (!field || group.length !== values.length) return { verdict: 'unclear' };
  const incomplete = group.filter((_, i) => !values[i] || values[i] === '?');
  if (incomplete.length) return { verdict: 'unclear', corrections: incomplete };
  const row = computedRow(field.part);
  if (!row && !field.part.coupled) {
    if (group.length !== 1) return { verdict: 'unclear' };
    const verdict = gradeMathBlank(plan, group[0], values[0]!, keys.get(group[0])!);
    return verdict === 'correct' ? { verdict } : { verdict, corrections: group };
  }
  if (group.length !== field.part.blanks.length || group.some((cell, i) => {
    const slot = mathSlot(plan, cell);
    return slot?.part !== field.part || slot.column !== i;
  })) return { verdict: 'unclear' };
  if (row && row.kind !== 'numberWorkshop') {
    const clean=values.map(v=>mathText(v!));
    const mismatch=row.kind==='operationLaw'?lawMismatches(row,clean):
      row.kind==='sampleLog'?sampleMismatch(row,clean):
      row.kind==='chanceTable'?chanceTableMismatch(row,clean):
      row.kind==='diceTrial'?rollMismatch(row,clean):
      row.kind==='areaPaint'?paintMismatch(row,clean):
      row.kind==='latticeArea'?latticeMismatch(clean):
      row.kind==='measureTrap'?trapMismatch(clean):
      row.kind==='exchangeSheet'?exchangeMismatch(row,clean):
      row.kind==='surveyProduct'?surveyMismatch(row,clean):
      row.kind==='bookPrice'?priceMismatches(clean):splitMismatches(row,clean);
    if (!mismatch)return {verdict:'unclear'};
    return mismatch.length?{verdict:'retry',corrections:mismatch.map(i=>group[i])}:{verdict:'correct'};
  }
  if (row) {
    if (values.length !== 12 || values.some(v => v !== '空' && !/^[0-9]$/.test(v!))) return { verdict:'unclear' };
    const value = values.map(v => v === '空' ? ' ' : v).join('').trimStart();
    return isAboveHundredMillion(value) ? { verdict:'correct' } : { verdict:'retry', corrections:group };
  }
  const lists: string[][] = group.map(cell => JSON.parse(keys.get(cell)!));
  const options = lists[0].map((_, k) => group.filter((cell, i) =>
    gradeMathBlank(plan, cell, values[i]!, JSON.stringify([lists[i][k]])) !== 'correct'));
  if (options.some(option => !option.length)) return { verdict: 'correct' };
  const misses = group.filter((cell, i) => gradeMathBlank(plan, cell, values[i]!, keys.get(cell)!) !== 'correct');
  return { verdict: 'retry', corrections: misses.length ? misses : group };
}
