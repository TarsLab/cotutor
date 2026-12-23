/**
 * 单元练习的家庭批改。先核对印刷位置，再按算式所表达的关系检查孩子的写法。
 * 开放题的示例只用来区分题目版本，不用于判定孩子自己提的问题。
 */
import type { ReviewQuestion, ReviewTask } from '../../schema/book-review.ts';
import { orderedCards } from './book-operation-grade.ts';
import { evaluate, rowChecks, type RowResult } from './book-reasoning-grade.ts';

const family = ['6×8=48', '8×6=48', '48÷6=8', '48÷8=6'];
export function reviewAnswers(plan: ReviewQuestion, writes: { at: string; text: string }[]) {
  const ids = plan.groups.flat(), op = plan.operation;
  const samples: Record<ReviewTask, string[]> = {
    facts: family, discs: ['5×9+1=46', '46'], partition: op?.kind === 'partition' ? op.parts.map(String) : [],
    order: op?.kind === 'order' ? orderedCards(op.cards) ?? [] : [],
    books: ['24÷3=8', '8', '8÷4=2', '2'], frame: ['40÷8=5', '5'], cube: ['一个魔方共有多少个小正方形', '54'],
    reverse: ['6×4=24', '42', '42÷6=7', '7'], balls: ['3×8=24', '24', '24÷4=6', '6'], reflection: [],
  };
  const answers = samples[plan.task];
  if (answers.length !== ids.length || writes.length !== (plan.task === 'order' ? ids.length : 0) ||
    writes.some((w, i) => ids[i] !== w.at || w.text.replace('-', '−') !== answers[i])) return;
  return answers;
}

// 按颜色、按排、把末组拆开或合并相邻的组都能数。先补齐再减时，补成的九组六个
// 要能还原到图上。总数及连等号由 rowChecks 逐步验算，不以字符串次序判分。
function discs(expression: string) {
  if (expression.includes('÷')) return false;
  if (expression.includes('-')) {
    const [full, extra, more] = expression.split('-');
    return more === undefined && evaluate(full) === 54 && evaluate(extra) === 8;
  }
  const numbers = expression.match(/\d+/g) ?? [];
  return numbers.length >= 2 && numbers.every(n => +n < 46);
}

export function checkReview(task: ReviewTask, index: number, cells: string[], raw: (string | undefined)[]): RowResult {
  const { values, verdicts, formula, expect, finish } = rowChecks(cells, raw);
  if (task === 'facts') {
    const seen = new Set<string>();
    for (const [i, line] of values.entries()) {
      if (verdicts[i] !== 'correct') continue;
      if (!family.includes(line) || seen.has(line)) verdicts[i] = 'equation';
      seen.add(line);
    }
    return finish();
  }
  const pair = (total: number, unit: string, expressions: string[], answer = total) => {
    formula(0, total, unit, s => expressions.includes(s));
    expect(1, answer);
  };
  switch (task) {
    case 'discs':
      formula(0, 46, '个|片|枚', discs, true);
      expect(1, 46);
      break;
    case 'books':
      if (!index) pair(8, '本', ['24÷3']);
      else pair(2, '本', ['8÷4', '24÷3÷4', '(24÷3)÷4', '24÷(3×4)', '24÷(4×3)', '24÷12', '24÷4÷3']);
      break;
    case 'frame': pair(5, '个', ['40÷8', '40÷(4+4)', '40÷(2×4)', '40÷(4×2)']); break;
    case 'reverse':
      // 乘回去得到的是看颠倒的数，第一句答的是原数。
      if (!index) pair(24, '', ['6×4', '4×6', '6+6+6+6'], 42);
      else pair(7, '', ['42÷6']);
      break;
    case 'balls':
      if (!index) pair(24, '个|只', ['8×3', '3×8', '8+8+8', '3+3+3+3+3+3+3+3']);
      else pair(6, '个|只', ['24÷4', '8×3÷4', '3×8÷4', '(3×8)÷4', '(8×3)÷4', '8÷4×3', '8÷4+8÷4+8÷4']);
      break;
    default: return { verdict: 'retry' };
  }
  return finish();
}
