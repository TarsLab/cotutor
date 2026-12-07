/**
 * 点读的一块每截落在印的第几页(跨页写起止,如「4–5」;没落在有页码的页上是 '')。
 * 谁用:textbook-tongbian 测试和统编课本探针,核对块摆没摆对页;孩子端不显示页码,产品代码里没有这一项。
 */
import { bookPageAt } from '../src/chalk/index.ts';
import type { BookSheet, ReadPart } from '../src/chalk/index.ts';
import type { BookPage } from '../src/schema/index.ts';

export function partPages(pages: readonly BookPage[], sheets: readonly BookSheet[], part: Pick<ReadPart, 'says'>): string[] {
  return part.says.map((boxes) => {
    const nums = boxes.map((b) => pages.find((p) => p.n === bookPageAt(sheets, (b[1] + b[3]) / 2))?.printed).filter((n): n is number => typeof n === 'number');
    return nums.length ? [...new Set([nums[0], nums[nums.length - 1]])].join('–') : '';
  });
}
