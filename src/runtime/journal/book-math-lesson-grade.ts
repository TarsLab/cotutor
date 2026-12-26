/**
 * 核对独立小问。原题、允许的写法和笔迹分开读取，避免同一道算式得数相等就放过错写的中间行。
 * 点击和作图用原笔核对，识图只负责转写，选项和示范答案不进入提示词。
 */
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import type { PaperVerdict } from '../../schema/book-squares.ts';
import { mathText, firstProducts } from '../../schema/book-math-order.ts';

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
  const answers: string[] = JSON.parse(key);
  if (blank.kind === 'choice') return answers.includes(read) ? 'correct' : 'retry';
  let value = mathText(read);
  if (blank.kind === 'text' && value === '/') value = '÷';
  if (blank.kind === 'expression') value = value.replace(/^=/, '').replaceAll('/', '÷');
  if (blank.kind === 'digits' && blank.suffix) {
    if (value.endsWith('(' + blank.suffix + ')')) value = value.slice(0, -blank.suffix.length - 2);
    else if (value.endsWith(blank.suffix)) value = value.slice(0, -blank.suffix.length);
  }
  if (answers.some(v => mathText(v) === value)) return 'correct';
  if (!part.form && part.tool.kind === 'order' && column === Number(part.blanks[0]?.kind === 'choice') && part.blanks.length - column === 3 &&
    firstProducts(part.tool.expression)?.lines.includes(value)) return 'correct';
  return 'retry';
}
