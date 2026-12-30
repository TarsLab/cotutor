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

// 按题材核对每行的实际格数。基准答案在制稿时从题面生成。
function rowSize(k: number, n: number, motif: Source['motif']) {
  if (motif === 'tangram') return 3 + Number(n > 2 && n < k) + Number(n < k);
  if (motif === 'plum') return 3 + Number(n > 2) + (n < k ? 2 : 0);
  return n === 2 ? 3 : n < k ? 10 : 6;
}

export function publicMultiples(a: Source, script: BookExplanation) {
  const { factor: k, motif, material: m, groups, lines = [] } = a;
  const demos: Demonstration[] = [];
  if (motif === 'recall') {
    if (a.picture || m || !a.gaps || groups.length !== 1 || groups[0].length !== a.gaps.length) return;
    for (const gap of a.gaps) {
      const term = recallTerm(k, gap);
      if (!term) return;
      demos.push([gap.replace('_', '（' + term.answer + '）'), product(term.n, k)]);
    }
  } else {
    if (groups.length !== k - 1 || groups.some((row, i) => row.length !== rowSize(k, i + 2, motif))) return;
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
