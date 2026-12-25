/**
 * 制作、装包和打开答卷时核对主讲教具与本题条件。教具可省，已有的分组、分物、
 * 换乘等动作须能画出题稿写的数量。分物可以借用备选讲法，由 practiceTool 解析。
 */
import type { BookExplanation } from './book-explanation.ts';
import { practiceTool } from './book-math.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { discCount } from './book-review.ts';
import type { publicReview } from './book-review-source.ts';
import type { publicPractice } from './book-practice-source.ts';
import type { publicReasoning } from './book-reasoning.ts';

type Plan = NonNullable<ReturnType<typeof publicPractice> | ReturnType<typeof publicReview> | ReturnType<typeof publicReasoning>>;

export function exerciseToolsMatch(plan: Plan, script: BookExplanation) {
  const steps = script.methods[0].steps;
  const starts = steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  return starts.every((start, i) => {
    if (!steps[start].tool) return true;
    const tool = practiceTool(script, start);
    if (!tool) return false;
    const groups = (each: number, count: number) => {
      if (tool.mode !== 'groups' || tool.each !== each) return false;
      const end = starts[i + 1] ?? steps.length;
      for (let j = end - 1; j >= start; j--) {
        const group = steps[j].groups;
        if (group) return group.to === count;
      }
      return false;
    };
    const { task, material: m } = plan;
    switch (task) {
      case 'facts': return tool.mode !== 'array' || tool.height === m.rows && tool.width === m.cols;
      case 'discs': return tool.mode !== 'groups' || groups(discCount(m).each, m.sets);
      case 'books': return tool.mode !== 'share' || 'parts' in tool &&
        (i ? tool.total === m.total / m.teams && tool.parts === m.people : tool.total === m.total && tool.parts === m.teams);
      case 'cube': return tool.mode !== 'groups' || (i === 2 ? groups(m.price, m.buy) : groups(m.side ** 2, m.faces));
      case 'balls': return tool.mode !== 'groups' || (i < 2 ? groups(m.football, i ? m.footballs : 1) :
        groups(m.basket, i === 2 ? 1 : m.football * m.footballs / m.basket));
      case 'intervals': return tool.mode !== 'mark' || tool.subject !== 'road' || tool.items.length === m.trees - 1;
      case 'compare': return tool.mode !== 'groups' || groups(m.each, m.students);
      case 'price': return tool.mode !== 'share' || tool.total === m.cups &&
        (tool.item === 'cup') === (m.words.icon === 'cups');
      case 'patterns': return tool.mode !== 'cards' || tool.layout.kind !== 'layer' || tool.layout.side + 1 === m.sides[i];
      case 'transfer': return tool.mode !== 'ride' ||
        tool.cabins === m.cabins && tool.each === m.seats && tool.seats === m.perCar;
      case 'factsLife': {
        if (i >= m.expressions.length) return true;
        const expr = parseArithmetic(m.expressions[i]);
        if (tool.mode === 'groups') return expr?.op === '×' && groups(expr.a, expr.b);
        if (tool.mode === 'share') return expr?.op === '÷' && tool.total === expr.a &&
          ('parts' in tool ? tool.parts : tool.each) === expr.b;
        return true;
      }
      case 'sachets':
        if (tool.mode === 'groups') return groups(m.cols, m.rows);
        if (tool.mode === 'share') return tool.total === m.rows * m.cols &&
          (i === 1 ? 'parts' in tool && tool.parts === m.strings : 'each' in tool && tool.each === m.perString);
        return true;
      case 'poultry': return tool.mode !== 'groups' || groups(m.each, m.duckKinds);
      default: return true;
    }
  });
}
