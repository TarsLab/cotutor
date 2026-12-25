/**
 * 单元练习的家庭批改。题目条件来自本次讲稿，先验数量关系，再核计算和单位。
 * 开放题的示例只用来区分题目版本，不用于判定孩子自己提的问题。
 */
import { discCount, reversedDividend, type ReviewQuestion } from '../../schema/book-review.ts';
import type { Material } from '../../schema/book-exercise-material.ts';
import { orderedCards } from './book-operation-grade.ts';
import { evaluate, rowChecks, type RowResult } from './book-reasoning-grade.ts';

const mul = (a: number, b: number) => a + '×' + b + '=' + a * b;
const div = (a: number, b: number) => a + '÷' + b + '=' + a / b;
function family({ rows, cols }: Material['facts']) {
  const n = rows * cols;
  return [mul(cols, rows), mul(rows, cols), div(n, cols), div(n, rows)];
}
function examples(p: ReviewQuestion) {
  const { task, material: m, operation: op } = p;
  switch (task) {
    case 'facts': return family(m);
    case 'discs': {
      const { each, total } = discCount(m);
      return [each + '×' + m.sets + '+' + m.extra + '=' + total, String(total)];
    }
    case 'partition': return op?.kind === 'partition' ? op.parts.map(String) : [];
    case 'order': return op?.kind === 'order' ? orderedCards(op.cards, op.direction) ?? [] : [];
    case 'books': {
      const n = m.total / m.teams;
      return [div(m.total, m.teams), String(n), div(n, m.people), String(n / m.people)];
    }
    case 'frame': return [div(m.connectors, 8), String(m.connectors / 8)];
    case 'cube': {
      const { itemUnit, item, tileUnit, tile } = m.words;
      return ['一' + itemUnit + item + '共有多少' + tileUnit + tile, String(m.faces * m.side ** 2)];
    }
    case 'reverse': {
      const { original, quotient } = reversedDividend(m);
      return [mul(m.divisor, m.misread), String(original), div(original, m.divisor), String(quotient)];
    }
    case 'balls': {
      const n = m.football * m.footballs;
      return [mul(m.football, m.footballs), String(n), div(n, m.basket), String(n / m.basket)];
    }
    case 'reflection': return [];
  }
}

export function reviewAnswers(plan: ReviewQuestion, writes: { at: string; text: string }[]) {
  const ids = plan.groups.flat(), answers = examples(plan);
  if (answers.length !== ids.length || writes.length !== (plan.task === 'order' ? ids.length : 0) ||
    writes.some((w, i) => ids[i] !== w.at || w.text.replace('-', '−') !== answers[i])) return;
  return answers;
}

// 可按排、按颜色或合并相邻的组数。补齐时把每组补到和带有额外圆片的那组一样大。
function discs(expression: string, m: Material['discs']) {
  if (expression.includes('÷')) return false;
  const { total, each } = discCount(m);
  if (expression.includes('-')) {
    const [full, extra, more] = expression.split('-');
    return more === undefined && evaluate(full) === (each + m.extra) * m.sets && evaluate(extra) === m.extra * (m.sets - 1);
  }
  const numbers = expression.match(/\d+/g) ?? [];
  return numbers.length >= 2 && numbers.every(n => +n < total);
}

export function checkReview(p: ReviewQuestion, index: number, cells: string[], raw: (string | undefined)[]): RowResult {
  const { values, verdicts, formula, expect, finish } = rowChecks(cells, raw);
  const pair = (total: number, unit: string, expressions: string[], answer = total) => {
    formula(0, total, unit, s => expressions.includes(s));
    expect(1, answer);
  };
  const { task, material: m } = p;
  switch (task) {
    case 'facts': {
      const remaining = new Set(family(m));
      for (const [i, line] of values.entries()) {
        if (verdicts[i] === 'correct' && !remaining.delete(line)) verdicts[i] = 'equation';
      }
      break;
    }
    case 'discs': {
      const { total } = discCount(m);
      formula(0, total, m.words.units.join('|'), s => discs(s, m), true);
      expect(1, total);
      break;
    }
    case 'books': {
      const { total, teams, people } = m, n = total / teams, first = total + '÷' + teams;
      if (!index) pair(n, m.words.units.join('|'), [first]);
      else pair(n / people, m.words.units.join('|'), [n + '÷' + people, first + '÷' + people, '(' + first + ')÷' + people,
        total + '÷(' + teams + '×' + people + ')', total + '÷(' + people + '×' + teams + ')',
        total + '÷' + teams * people, total + '÷' + people + '÷' + teams]);
      break;
    }
    case 'frame':
      pair(m.connectors / 8, m.words.units.join('|'), ['8', '(4+4)', '(2×4)', '(4×2)'].map(s => m.connectors + '÷' + s));
      break;
    case 'reverse': {
      const { seen, original, quotient } = reversedDividend(m), { divisor, misread } = m;
      if (!index) pair(seen, '', [divisor + '×' + misread, misread + '×' + divisor, Array(misread).fill(divisor).join('+')], original);
      else pair(quotient, '', [original + '÷' + divisor]);
      break;
    }
    case 'balls': {
      const { football: a, footballs: b, basket: c } = m, total = a * b;
      const products = [a + '×' + b, b + '×' + a];
      if (!index) pair(total, m.words.common.units.join('|'), [...products, Array(a).fill(b).join('+'), Array(b).fill(a).join('+')]);
      else {
        const ways = [total + '÷' + c, ...products.flatMap(s => [s + '÷' + c, '(' + s + ')÷' + c])];
        for (const [n, k] of [[a, b], [b, a]]) if (n % c === 0)
          ways.push(n + '÷' + c + '×' + k, Array(k).fill(n + '÷' + c).join('+'));
        pair(total / c, m.words.target.units.join('|'), ways);
      }
      break;
    }
    default: return { verdict: 'retry' };
  }
  return finish();
}
