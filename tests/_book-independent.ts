/**
 * 只给临时换题、重排格序的批改用例生成公开手写行。正式回归包的卷面与程序引用必须来自制稿仓。
 * 只读格名，不用题解或预期答案推断题面。
 */
import type { IndependentPaper } from '../src/schema/book-independent.ts';

export function handwritingPaper(groups: string[][]): IndependentPaper {
  return { v: 1, submit: { image: 'optional', widths: groups.map(() => 'wide'), roles: groups.flat().map(() => 'digits') }, rows: groups.map(cells => ({
    cells: cells.slice(), prompt: '在格里写一写。', lines: 1, blanks: cells.map(() => ({ label: '填写', kind: 'digits' })),
    sheet: { v: 1, id: 'sheet-test-handwriting', params: {} },
  })) };
}
