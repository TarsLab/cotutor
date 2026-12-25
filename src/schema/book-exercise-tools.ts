/**
 * 制作、装包和打开答卷时核对主讲教具与本题条件。教具可省，已有的分组、分物、
 * 换乘等动作须能画出题稿写的数量。分物可以借用备选讲法，由 practiceTool 解析。
 */
import { animalEntries, sachetQuestions } from './book-practice-combinations.ts';
import type { BookExplanation } from './book-explanation.ts';
import { practiceTool } from './book-math.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { cardBin, cardNumber, carColumnOf, homeRooms } from './book-practice-tables.ts';
import { parsePracticeFact } from './book-practice-lines.ts';
import { roomSides } from './book-route-moves.ts';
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
    const moves = () => steps.slice(start, starts[i + 1]).flatMap(s => s.workMoves ?? []);
    // 只比对主讲法中选定的两种标准。分类盘还允许孩子另选分法。
    const sorted = (first: number, again: number, bin: (j: number, second: boolean) => number, filter?: number) => {
      if (first < 0 || again < 0 || first === again) return false;
      let rule = 0;
      for (const [op, id, column] of moves()) {
        if (op === 1) rule = id;
        if (op === 4 && rule === again && filter !== undefined && (id !== first || column !== filter)) return false;
        if (op === 0 && (rule === first || rule === again) && bin(id, rule === again) !== column) return false;
      }
      return true;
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
      case 'homes': {
        if (tool.mode !== 'route' || tool.map.kind !== 'homes') return false;
        const map = tool.map, sides = roomSides(map), rooms = homeRooms(m);
        if (map.center !== m.center + m.words.suffix || map.places.length !== rooms.length ||
            rooms.some(r => !map.places.includes(r.name) || !sides.includes(r.direction))) return false;
        if (i < 2) return true;
        const placements = moves();
        return !placements.length || placements.some(([who, where]) =>
          map.places[who] === rooms[i - 2]?.name && sides[where] === rooms[i - 2]?.direction);
      }
      case 'classify': {
        if (tool.mode !== 'sort' || tool.tokens.length !== m.cards.length ||
            tool.tokens.some((t, j) => t.name !== String(cardNumber(m.cards[j], j)))) return false;
        const { first, again } = m.words;
        const [primary, secondary] = [first, again].map(rule =>
          tool.rules.findIndex(r => r.bins.join() === rule.bins.map(b => b.label).join()));
        return sorted(primary, secondary, (j, second) => {
          const card = m.cards[j];
          if (!card || second && cardBin(card, j, first) !== again.column) return -1;
          return cardBin(card, j, second ? again : first);
        }, again.column);
      }
      case 'cars': {
        const items = m.rows.flat();
        if (tool.mode !== 'sort' || tool.tokens.length !== items.length ||
            tool.lineSizes && tool.lineSizes.join() !== m.rows.map(row => row.length).join()) return false;
        const primary = tool.rules.findIndex(r => r.name === m.words.kind);
        const secondary = tool.rules.findIndex(r => r.name === m.headings[0]);
        if (tool.rules[primary]?.bins.length !== m.kinds.length || tool.rules[secondary]?.bins.length !== m.headings.length - 1 ||
            items.some((k, j) => tool.tokens[j].name !== tool.rules[primary].bins[k])) return false;
        return sorted(primary, secondary, (j, second) =>
          second && items[j] !== undefined ? carColumnOf(m, items[j]) : items[j]);
      }
      case 'matchFacts': {
        if (tool.mode !== 'cards' || tool.layout.kind !== 'connect' || !tool.layout.fill ||
            tool.layout.left.join() !== m.expressions.join() || tool.layout.right.join() !== m.rhymes.join()) return false;
        return moves().every(([op, index, value]) => {
          const pair = m.expressions[index] && parsePracticeFact(m.expressions[index]);
          return !!pair && (op === 1 ? value === pair.value : op === 0 && m.rhymes[value] === pair.fact);
        });
      }
      case 'factsLife': {
        if (i >= m.expressions.length) return true;
        const expr = parseArithmetic(m.expressions[i]);
        if (tool.mode === 'groups') return expr?.op === '×' && groups(expr.a, expr.b);
        if (tool.mode === 'share') return expr?.op === '÷' && tool.total === expr.a &&
          ('parts' in tool ? tool.parts : tool.each) === expr.b &&
          (!m.models || m.models[i] === ('parts' in tool ? 'parts' : 'each'));
        return true;
      }
      case 'sachets': {
        const q = sachetQuestions(m)[i];
        if (tool.mode === 'groups') return q?.kind === 'total' && groups(m.cols, m.rows);
        if (tool.mode === 'share') return tool.total === m.rows * m.cols && ('parts' in tool
          ? q?.kind === 'each' && q.parts === tool.parts : q?.kind === 'parts' && q.each === tool.each);
        return true;
      }
      case 'poultry': return tool.mode !== 'groups' ||
        animalEntries(m)[i]?.question.kind === 'product' && groups(m.each, m.duckKinds);
      default: return true;
    }
  });
}
