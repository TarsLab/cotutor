/**
 * 图示口诀的留空方式由版式决定，乘数、图组和观察规律的例子来自讲稿。
 * 先核对每行原格，再由家庭服务把连续的四个原格合成独立作答的一道算式。
 */
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, picture, type Demonstration } from './book-exercise-material.ts';
import { multipleMaterial } from './book-figure-material.ts';
import { multiplicationFact, product, recallTerm } from './book-lesson-story.ts';

type Source = Extract<GuideActivity, { layout: 'multiples' }>;

function productRow(k: number, n: number, motif: Source['motif']) {
  const left = String(k), right = String(n), total = String(n * k);
  const fact = multiplicationFact(n, k), end = fact.slice(2);
  switch (motif) {
    case 'tangram': return [total, total, ...(n > 2 && n < k ? [right] : []), ...(n < k ? [total] : []), end];
    case 'plum': return [...(n > 2 ? [total] : []), right, total, ...(n < k ? [right, total] : []), end];
    case 'petals': return n === 2 ? [total, total, end] : [total, left, '×', right, total,
      ...(n < k ? [right, '×', left, total] : []), fact];
  }
}

export function multipleRows(a: Source) {
  const { factor: k, motif } = a;
  if (motif === 'recall') {
    const terms = a.gaps?.map(g => recallTerm(k, g));
    if (!terms || terms.some(t => !t)) return;
    return [terms.map(t => t!.answer)];
  }
  return Array.from({ length: k - 1 }, (_, i) => productRow(k, i + 2, motif)!);
}

export function publicMultiples(a: Source, script: BookExplanation) {
  const { factor: k, motif, material: m, groups, lines = [] } = a;
  const rows = multipleRows(a);
  if (!rows || rows.length !== groups.length || rows.some((row, i) => row.length !== groups[i].length)) return;
  const demos: Demonstration[] = [];
  if (motif === 'recall') {
    if (a.picture || m) return;
    for (const [i, gap] of a.gaps!.entries()) {
      const { n } = recallTerm(k, gap)!;
      demos.push([gap.replace('_', '（' + rows[0][i] + '）'), product(n, k)]);
    }
  } else {
    if (!m || !multipleMaterial.safeParse(m).success || !picture.safeParse(a.picture).success) return;
    if ((motif === 'tangram') !== !!m.table || m.puzzles && (!m.table || m.puzzles.length !== k ||
        m.puzzles.some(([, , , parts]) => parts.length !== k))) return;
    if (m.pattern && (motif !== 'plum' || k !== 9)) return;
    for (let n = 1; n <= k; n++) {
      demos.push([multiplicationFact(n, k), product(k, n), ...(n < k ? [product(n, k)] : [])]);
    }
    if (m.pattern) {
      const n = m.pattern;
      demos.push([[n, k, n, n], n * 10 + '-' + n + '=' + n * k]);
    }
    const joined = motif === 'petals' ? groups.slice(1).flatMap(row =>
      row.length === 10 ? [row.slice(1, 5), row.slice(5, 9)] : [row.slice(1, 5)]) : [];
    if (joined.length !== lines.length || joined.some((row, i) => row.some((id, j) => lines[i][j] !== id))) return;
    let index = -1;
    for (const [i, { jump, groups: set, tool, hit }] of script.methods[0].steps.entries()) {
      if (!i || hit) index++;
      if (tool?.kind === 'jump' && tool.start !== index * k) return;
      if (jump && Number(jump.label) !== k || set && (set.each !== k || Math.max(set.from, set.to) > k)) return;
      if (tool?.kind === 'petals' && (tool.flowers.length !== k || tool.flowers.some(id => script.targets?.[id]?.length !== k))) return;
    }
  }
  if (checkDemos(script, demos)) return a;
}
