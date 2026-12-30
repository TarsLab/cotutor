/** 合成答卷和课本回归在临时家庭绑定同一份编包判据。此处不切换当前课本。 */
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { withSheetPreview } from '../src/runtime/journal/book-sheet-grade.ts';
import { gradeSquares as grade } from '../src/runtime/journal/book-grid-grade.ts';
import type { IndependentGrading } from '../src/schema/book-independent.ts';

const { gradings, scripts } = JSON.parse(gunzipSync(readFileSync(new URL('fixtures/math-2a.json.gz', import.meta.url))).toString()) as {
  gradings: Record<string, IndependentGrading>; scripts: Record<string, string>;
};
export const sampleGrading = (keys: string[], cells: string[]) => ({
  ...gradings['76-1.3'], keys, hints: { cells: cells.map(cell => ({ cell, read: '照抄手写原文' })) },
});
export function gradeSquares(...args: Parameters<typeof grade>) {
  return withSheetPreview(args[0], (_source, _id, hash) => scripts[hash], () => grade(...args));
}
