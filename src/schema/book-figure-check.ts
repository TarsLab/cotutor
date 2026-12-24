/**
 * 原图题的公开条件与示范校对。按字段顺序还原每一问的数学关系，再核对主讲教具和跟学板书。
 * 原页换序口算和分物题有共用答格，不能把跟学顺序直接当成孩子的书写顺序。
 */
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, type Demonstration } from './book-exercise-material.ts';
import { figureMaterial } from './book-figure-material.ts';
import { missingFactor } from './book-illustration.ts';
import { product, quotient } from './book-lesson-story.ts';

type Figure = Extract<GuideActivity, { layout: 'illustration' }>;
type Prepared<T extends Figure> = T extends { material?: infer M } ? T & { material: NonNullable<M> } : T;
type Ready = Prepared<Figure>;

function complete(a: Figure): a is Ready {
  if (!Object.hasOwn(figureMaterial, a.task)) return true;
  return 'material' in a && figureMaterial[a.task].safeParse(a.material).success;
}

// 每个入口只有一组相关的分物条件。先读题不操作的入口不用挂教具。
function checkSharing(a: Extract<Ready, { task: 'apples' | 'circles' | 'brushes' }>, script: BookExplanation) {
  const { each, parts } = a.material;
  const first = a.task === 'apples';
  const total = a.task === 'circles' ? a.berryGroups * each : a.total;
  const second = a.task === 'circles' ? a.dotTotal : total;
  const amounts = [total, second], divisors = first ? [parts, each] : [each, parts];
  if (amounts.some((n, i) => n % divisors[i] || n / divisors[i] < 2 || n / divisors[i] > 9)) return false;
  const rows: Demonstration[] = [];
  for (const [field] of a.fields) {
    const j = field ? 1 : 0, n = amounts[j], d = divisors[j], result = n / d;
    const nums = a.task === 'brushes' ? [d, result] : a.task === 'circles' ? [n, ...(j ? [d, result] : [result, d])] : [result];
    rows.push([nums, quotient(n, d)]);
    if (a.task === 'circles') {
      const given = a.statements[j].join(' ').match(/\d+/g);
      if (given?.join() !== [n, d].join()) return false;
    }
  }
  let index = -1;
  for (const [i, step] of script.methods[0].steps.entries()) {
    if (!i || step.hit) index++;
    const j = a.fields[index]?.[0] ? 1 : 0;
    const { tool, share } = step;
    if (tool?.kind === 'share') {
      const bySize = first === !!j;
      if (bySize ? !('each' in tool && tool.each === each) : !('parts' in tool && tool.parts === parts)) return false;
    }
    if (share && share.total !== amounts[j]) return false;
    if (tool?.kind === 'work' && tool.board.mode === 'sort' && tool.board.tokens.length !== amounts[j]) return false;
  }
  return checkDemos(script, rows);
}

function demos(a: Ready, script: BookExplanation) {
  const steps = script.methods[0].steps;
  const check = (rows: Demonstration[]) => checkDemos(script, rows);
  switch (a.task) {
    case 'apples': case 'circles': case 'brushes': return checkSharing(a, script);
    case 'products': return check(a.fields.map(([i]) => [product(...a.facts[i])]));
    case 'calendar': {
      const { columns, days, unit } = a.material, k = columns.length;
      if (days > 5 * k || Math.max(...a.weeks) * k > days) return false;
      if (steps.some(s => s.tool?.kind === 'mark' && s.tool.subject === 'week' &&
          s.tool.items.length !== Math.ceil(days / k))) return false;
      return check(a.fields.map(([i]) => {
        const weeks = a.weeks[i ? 1 : 0];
        return [product(k, weeks) + '（' + unit + '）', { numbers: [weeks, k * weeks], terms: [unit] }];
      }));
    }
    case 'links': return check(a.leaves.map(n => [product(a.factor, n)]));
    case 'cards': {
      const [x, y] = a.example;
      return check([[product(x, y), product(y, x)]]);
    }
    case 'group': {
      let index = -1, turn = 0;
      for (const [i, s] of steps.entries()) {
        if (!i || s.hit) { index++; turn = 0; }
        if (!s.groups) continue;
        const [each, n] = a.pairs[index], first = a.material.first[index] || 1;
        if (s.groups.each !== each || s.groups.to !== n || n - s.groups.from !== (turn++ ? -first : first)) return false;
      }
      return true;
    }
    case 'jump': {
      let index = -1;
      return steps.every((s, i) => {
        if (!i || s.hit) index++;
        if (!s.jump) return true;
        const [anchor, d] = a.jumps[index < a.groups[0].length ? 0 : 1];
        if (s.tool?.kind === 'jump' && s.tool.start !== anchor - 2 * d) return false;
        return Number(s.jump.label.replace('−', '-')) === d;
      });
    }
    case 'petals': return check(a.fields.map(([i]) => [product(a.factor, a.material.factors[i])]));
    case 'objects': {
      const marks = steps.flatMap(s => s.tool?.kind === 'mark' ? [s.tool.items.length] : []);
      return (!marks.length || marks.join() === a.counts.join()) &&
        check(a.counts.map((n, i) => [product(a.material.sets[i].each, n)]));
    }
    case 'missing': return check(a.equations.map(s => {
      const term = missingFactor(s);
      return term ? [s.replace('_', String(term.groups))] : [];
    }));
    default: return true;
  }
}

export function checkedFigure(a: Figure, script: BookExplanation) {
  return complete(a) && demos(a, script) ? a : undefined;
}
