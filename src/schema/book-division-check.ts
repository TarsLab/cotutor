/**
 * 制包、开课和交题按题面独立验算口诀题。写在原格的示范只供核对，换卡游戏的
 * 两次演示和独立作答分别算，不能用演示的四道式子批改孩子抽到的另一张卡。
 */
import { exerciseRegions, type ExerciseTree } from './book-regions.ts';
import type { Zone } from './zones.ts';
import { answerRegion } from './book-reasoning.ts';
import { cardLines, machineTerms, missingTerm, type DivisionPlan } from './book-division.ts';
import { multiplicationFact, num, product, quotient } from './book-lesson-story.ts';

const compact = (s: string) => s.replace(/\s/g, '');
const pair = (a: number, b: number) => a >= 2 && b >= 2 && b <= 9 && Number.isInteger(b);
function solution(p: DivisionPlan) {
  switch (p.layout) {
    case 'array': {
      const a = Math.min(p.rows, p.cols), b = Math.max(p.rows, p.cols);
      const full = p.groups[0].length === 4;
      if (!pair(a, b) || a === b || p.long.length !== 1 || p.long[0] !== p.groups[0][full ? 0 : 1]) return;
      const fact = multiplicationFact(a, b);
      const lines = [product(a, b), quotient(a * b, b), quotient(a * b, a)];
      return { answers: full ? [fact, num(a), String(b), num(b)] : [String(b), fact],
        fields: full ? [[0], [1], [2, 3]] : [[0, 1], [1], [0, 1]], demos: [lines, lines, lines] };
    }
    case 'meaning': {
      const { rows: a, cols: b } = p;
      if (!pair(a, b) || a === b) return;
      return { answers: [a, b, b, a, a, b].map(String), fields: [[0, 1], [2, 3], [4, 5]],
        demos: [[product(a, b)], [quotient(a * b, b)], [quotient(a * b, a)]] };
    }
    case 'family': {
      if (p.facts.some(([a, b, first]) => !pair(a, b) || a === b || (first !== a && first !== b))) return;
      return { answers: p.facts.flatMap(([a, b, first]) => [a * b, a * b / first, first].map(String)),
        demos: p.facts.flatMap(([a, b, first]) => [[product(a, b)], [quotient(a * b, first)], [quotient(a * b, a * b / first)]]) };
    }
    case 'missing':
    case 'machine': {
      const terms = p.layout === 'missing' ? p.equations.map(missingTerm) : machineTerms(p);
      if (terms.some(({ total, each }) => !pair(each, total / each))) return;
      return { answers: terms.map(({ total, each }) => String(total / each)),
        demos: terms.map(t => ['gap' in t && t.gap ? product(t.each, t.total / t.each) : quotient(t.total, t.each)]) };
    }
    case 'game': {
      const cards = [p.card, ...p.examples];
      if (cards.some(([a, b]) => a === b) || new Set(cards.map(([a, b]) => multiplicationFact(a, b))).size !== cards.length) return;
      return { answers: cardLines(...p.card).map(compact), fields: [[0, 1], [2, 3]], demos: p.examples.map(([a, b]) => cardLines(a, b)) };
    }
  }
}

export function divisionAnswers(p: DivisionPlan, q: ExerciseTree & Pick<Zone, 'explanation'>) {
  const script = q.explanation, method = script?.methods[0], result = solution(p);
  if (!result || !script || !method) return;
  const { answers, fields = answers.map((_, i) => [i]), demos } = result;
  const cells = p.groups[0], extra = p.layout === 'meaning' || p.layout === 'game';
  if (p.groups.length !== 1 || answers.length !== cells.length || !!p.extra !== extra || !!p.whole !== (p.layout === 'game') ||
      p.starts.length !== fields.length || p.fields.length !== fields.length ||
      fields.some((row, i) => row.join() !== p.fields[i].join())) return;
  if (p.layout === 'array') {
    if (script.array?.rows.length !== p.rows || script.array.columns.length !== p.cols) return;
    for (const [i, start] of p.starts.entries()) {
      const each = i === 2 ? Math.min(p.rows, p.cols) : Math.max(p.rows, p.cols);
      if (method.steps.slice(start, p.starts[i + 1]).some(s =>
        s.tool?.kind === 'array' && s.tool.each !== undefined && s.tool.each !== each)) return;
    }
  }
  if (p.layout === 'meaning') {
    for (const [i, start] of p.starts.entries()) {
      const each = i === 1 ? p.cols : p.rows;
      const steps = method.steps.slice(start, p.starts[i + 1]);
      const shares = steps.flatMap(s => s.share ?? []);
      if (steps.some(s => s.tool?.kind === 'share' && (!('each' in s.tool) || s.tool.each !== each)) ||
          shares.some(s => s.item !== 'counter' || s.total !== p.rows * p.cols || s.piles.some(n => n !== each)) ||
          (shares.length && shares.at(-1)!.piles.length !== p.rows * p.cols / each)) return;
    }
  }
  const writes = method.steps.flatMap(s => s.write ?? []);
  const regions = exerciseRegions(q);
  if (extra ? regions.length || writes.length
    : regions.length !== cells.length || writes.length !== cells.length ||
      cells.some((id, i) => !regions.some(r => r.id === id && answerRegion(r)) ||
        !writes.some(w => w.at === id && w.text === answers[i]))) return;
  if (script.follow) {
    if (script.follow.entries.length !== demos.length) return;
    for (const [i, entry] of script.follow.entries.entries()) {
      if (entry.kind !== 'lesson') return;
      const lines = entry.frames.flatMap(f => f.demo ?? []);
      // 圆片先用一句话解释每组和组数，保留自由措辞，只检查两个数量及次序。
      if (p.layout === 'meaning' && lines.shift()?.match(/\d+/g)?.join() !== fields[i].map(j => answers[j]).join()) return;
      if (lines.length !== demos[i].length || lines.some((line, j) => compact(line) !== compact(demos[i][j]))) return;
    }
  }
  return answers;
}
