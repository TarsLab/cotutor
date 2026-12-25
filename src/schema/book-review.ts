/**
 * 单元练习的公开题面。题号只作定位，示范、作答和交卷按任务及原书格名对应。
 * 操作题存放孩子选的线或卡，排序卡保留原题顺序，不在题面索引里公布正确排法。
 */
import type { Material } from './book-exercise-material.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { bookPlan, type CompiledActivity } from './book-activity.ts';

export const reviewTasks = ['facts', 'discs', 'partition', 'order', 'books', 'frame', 'cube', 'reverse', 'balls', 'reflection'] as const;
export type ReviewTask = typeof reviewTasks[number];
export type ReviewQuestion = Extract<CompiledActivity, { layout: 'review' }>;
export const reviewGroups: Record<Exclude<ReviewTask, 'partition' | 'order'>, number[]> = {
  facts: [4], discs: [2],
  books: [2, 2], frame: [2], cube: [2], reverse: [2, 2], balls: [2, 2], reflection: [],
};

export function isReview(q?: CompiledActivity): q is ReviewQuestion { return q?.layout === 'review'; }
export function reviewPlan(zone: string) {
  const p = bookPlan(zone);
  if (isReview(p)) return p;
}

// 两步题的中间量也用于对应图示。倒看数字时，乘回的是看错的数，答句要写原数。
export function reversedDividend({ divisor, misread }: { divisor: number; misread: number }) {
  const seen = divisor * misread, original = seen % 10 * 10 + Math.floor(seen / 10);
  return { seen, original, quotient: original / divisor };
}
export function discCount({ layers, sets, extra }: { layers: number[]; sets: number; extra: number }) {
  const each = layers.reduce((a, b) => a + b, 0);
  return { each, total: each * sets + extra };
}
export function cubeStem({ faces, side, price, words: w }: Material['cube']) {
  const item = w.itemUnit + w.item;
  return '一' + item + '有 ' + faces + ' 个面，每个面上有 ' + side ** 2 + ' ' + w.tileUnit + w.tile +
    '，每' + item + '售价为 ' + price + ' ' + w.money[0] + '。';
}

export function cubeUnits({ words: w }: Material['cube']) {
  return [...new Set([w.itemUnit, w.tileUnit, '面'])].map(u => [u]).concat([w.money]);
}

// 一问的算式和答数相邻。孩子端只拿到印在答卷上的字，不附示范数值。
export function reviewPaper({ task, material: m }: ReviewQuestion) {
  switch (task) {
    case 'discs': return { stem: '', answers: [{ label: '一共有', unit: m.words.units[0] + m.words.item }] };
    case 'books': {
      const { item, units: [unit], teamUnit, team, group, member } = m.words;
      const whole = teamUnit + team;
      return {
        stem: '把 ' + m.total + ' ' + unit + item + '平均分给 ' + m.teams + ' ' + whole + '，每' + whole + '有 ' +
          m.people + ' ' + member + '。每' + whole + '分得多少' + unit + '？平均每' + member + '分得多少' + unit + '？',
        answers: [group, member].map(w => ({ label: '每' + w + '分得', unit })),
      };
    }
    case 'frame': {
      const { joint, jointUnit, rod, rodUnit, item, units: [unit] } = m.words;
      return {
        stem: '有 ' + m.connectors + ' ' + jointUnit + joint + '、很多' + rodUnit + rod + '，可以搭多少' + unit + '右图这样的正方体' + item + '？',
        answers: [{ label: '可以搭', unit: unit + item }],
      };
    }
    case 'reverse': return {
      stem: '一道除法题，除数是 ' + m.divisor + '。' + m.student + '把被除数的十位数字和个位数字看颠倒了，结果除得的商是 ' +
        m.misread + '。被除数是多少？这道题正确的商是多少？',
      answers: [{ label: '原来的被除数是', unit: '' }, { label: '正确的商是', unit: '' }],
    };
    case 'balls': {
      const { source, common, target } = m.words;
      return {
        stem: common.item + '、' + source.item + '、' + target.item + '的价格关系如右图所示。有一笔钱正好能买 ' +
          m.footballs + ' ' + source.units[0] + source.item + '。如果用这笔钱买' + common.item + '，可以买几' +
          common.units[0] + '？买' + target.item + '呢？',
        answers: [common, target].map(w => ({ label: '可以买', unit: w.units[0] + w.item })),
      };
    }
  }
}

// 先尝试竖分，再用横线补足份数。另一种规则分法只供对照，交卷仍按实际连通块判定。
export function rectangles({ rows, cols }: { rows: number; cols: number }, parts: number) {
  const shapes: { across: number; down: number }[] = [];
  for (let across = cols; across >= 1; across--) {
    const down = parts / across;
    if (!(cols % across) && Number.isInteger(down) && !(rows % down)) shapes.push({ across, down });
  }
  return shapes;
}

export function cardRanking(cards: readonly string[], direction: 'ascending' | 'descending') {
  const values: number[] = [];
  for (const card of cards) {
    const expression = parseArithmetic(card);
    if (!expression || values.includes(expression.result)) return;
    values.push(expression.result);
  }
  const order = cards.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  if (direction === 'descending') order.reverse();
  return { order, values };
}
