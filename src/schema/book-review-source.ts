/**
 * 制包时按单元练习的材料验算跟学示范。独立答卷和提问只取得原题，
 * 提问示例中的购买数量不当作孩子自拟问题的条件。
 */
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, withMaterial, type Demonstration } from './book-exercise-material.ts';
import { product, quotient } from './book-lesson-story.ts';
import { discCount, reversedDividend } from './book-review.ts';

type Source = Extract<GuideActivity, { layout: 'review' }>;
export function publicReview(a: Source, script: Pick<BookExplanation, 'follow'>) {
  if (a.task === 'partition' || a.task === 'order') return a.material ? undefined : { ...a, task: a.task };
  const plan = withMaterial(a, a.task);
  if (!plan) return;
  const { task, material: m } = plan;
  let rows: (Demonstration | null)[];
  switch (task) {
    case 'facts': {
      const { cols, rows: n } = m;
      rows = [[product(cols, n)], [product(n, cols)], [quotient(n * cols, cols)], [quotient(n * cols, n)]];
      break;
    }
    case 'discs': {
      const { each, total } = discCount(m);
      const layer = m.layers.join('+') + '=' + each;
      rows = [[layer], [layer], [product(each, m.sets)], [each + '×' + m.sets + '+' + m.extra + '=' + total + '（个）', [total]]];
      break;
    }
    case 'books': {
      const n = m.total / m.teams;
      rows = [[quotient(m.total, m.teams) + '（本）', [n]], [quotient(n, m.people) + '（本）', [n / m.people]]];
      break;
    }
    case 'frame':
      // 正方体每层四个顶点，两层共八个。
      rows = [['2+2=4（个）'], ['4+4=8（个）'], [quotient(m.connectors, 8) + '（个）', [m.connectors / 8]]];
      break;
    case 'cube': {
      const per = m.side ** 2;
      rows = [[[m.faces, per]], [product(per, m.faces) + '（个）', [per * m.faces]],
        [product(m.price, m.buy) + '（元）', [m.price * m.buy]]];
      break;
    }
    case 'reverse': {
      const { original, quotient: answer } = reversedDividend(m), line = product(m.divisor, m.misread);
      rows = [[line], [line, [original]], [quotient(original, m.divisor), [answer]]];
      break;
    }
    case 'balls': {
      const total = m.football * m.footballs;
      rows = [[[1, m.football]], [product(m.football, m.footballs) + '（个）', [total]],
        [[1, m.basket]], [quotient(total, m.basket) + '（个）', [total / m.basket]]];
      break;
    }
    case 'reflection':
      rows = [null, [product(m.football, m.footballs), quotient(m.football * m.footballs, m.football)], null];
      break;
  }
  return checkDemos(script, rows) ? plan : undefined;
}
