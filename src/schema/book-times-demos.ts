/**
 * 核对表内乘法跟学的板书。算式、口诀和操作卡片按材料推演，叙述句只核对数值。
 * 这里不生成讲词，也不从示范反推判题条件，纯跟学和无原书格的附卷同样要核对。
 */
import type { BookFollow } from './book-explanation.ts';
import { turnGroups } from './book-times-groups.ts';
import { timesLessonLayoutSteps } from './book-times-lesson.ts';
import type { Demonstration } from './book-exercise-material.ts';
import { multiplicationFact as fact } from './book-lesson-story.ts';
import { operatorFor } from './book-sharing-material.ts';
import { addition, bySize, familyExpressions, houseTarget, partCounts, productOf as product, riverRoutes, sequence,
  stepSum, sumOf, tableEntries, timesExpression, wordParts, type Pair } from './book-times-material.ts';
import type { TimesData } from './book-times-source.ts';

const both = ([a, b]: Pair) => [product(a, b), product(b, a)];
const explain = (p: Pair) => [addition(...p), product(...p)];
const rhyme = (p: Pair) => [fact(...p), ...both(p).slice(0, p[0] === p[1] ? 1 : 2)];
const plus = (a: number, b: number) => a + '+' + b + '=' + (a + b);
const withUnit = (s: string, u: string) => s + '（' + u + '）';

// 换数后手势长度可能不变。组数和读数仍须与分组图一致，其他教具的讲法由题稿决定。
export function timesCounts(p: TimesData, follow: BookFollow) {
  return follow.entries.every((entry, i) => {
    if (entry.kind !== 'lesson' || !entry.frames.some(f => f.counts)) return true;
    const { picture } = timesLessonLayoutSteps(p, i);
    if (picture.kind !== 'timesLesson' || picture.display !== 'groups') return true;
    return entry.frames.every(({ counts }, j) => {
      if (!counts) return true;
      const g = j ? turnGroups(picture) : picture;
      return counts.length === g.end - g.start && counts.every((s, k) => s === g.labels[g.start + k]);
    });
  });
}

export function timesDemos({ task, material: m }: TimesData, answerUnits: string[]): Demonstration[] {
  switch (task) {
    case 'park': return m.rows.map(p => [withUnit(addition(...p), '人')]);
    case 'rides': return [...m.rows.map(([a, b]) => [[b, a], addition(a, b)]), [addition(...m.example)], [[...m.challenge].reverse()]];
    case 'twenty': return [[[...m.example].reverse()], explain(m.example), [product(...m.example)], [m.pair.join('×')]];
    case 'rods': case 'circles': return m.rows.map(explain);
    case 'cherries': return [[[m.pair[0]]], [[...m.pair].reverse()], [product(...m.pair)]];
    case 'array': case 'review': {
      const [a, b] = m.pair;
      return [explain(m.pair), explain([b, a]), ...task === 'array' ? [explain(m.pair), both([b, a])] : [rhyme(m.example)]];
    }
    case 'cake': return [[[m.pair[0]]], explain(m.pair)];
    case 'houses': return m.cards.map((s, i) => {
      const target = houseTarget(m, i);
      return [s + (target < m.labels.length - 1 ? '→' : '') + m.labels[target]];
    });
    case 'sumProduct': return explain(m.pair).map(s => [s]);
    case 'opinions': return [[sumOf(...m.rows[0]) + '=' + m.rows[0].join('×')], both(m.rows[1])];
    case 'purple': return [[m.pair.join('×')], [[...m.pair].reverse().join('×')]];
    case 'split20': return m.sizes.map(a => explain([a, m.total / a]).reverse());
    case 'triangles': return [[[m.cols]], [[m.cols]], [withUnit(product(m.cols, m.rows), m.units[0][0])]];
    case 'repeated': return m.rows.map(p => [addition(...bySize(p)), product(...p)]);
    case 'change': return m.rows.map(([a, b], i) => [a + '×' + b + (i ? '−' : '+') + a + '=' + a + '×' + (i ? b - 1 : b + 1)]);
    case 'sign': return [[null], [plus(...m.example), product(...m.example)]];
    case 'twos': case 'threes': case 'fours': case 'fives': case 'sixes':
      return [...m.counts.map(n => [n === 1 ? [m.factor] : stepSum(m.factor, n)]), ...m.factors.map(n => rhyme([m.factor, n]))];
    case 'one': return [[product(m.factor, m.factor)], [fact(m.factor, m.factor)]];
    case 'relay': return [[fact(...m.pair)], [fact(...m.pair)]];
    case 'bananas': return [[[m.pair[0]]], [product(...m.pair)], [fact(...m.pair)]];
    case 'facts': return m.rows.map(p => [product(...p), fact(...p)]);
    case 'objects': return m.rows.map(p => [product(...p)]);
    case 'apples': return m.sides.map(n => [product(n, n), fact(n, n)]);
    case 'jumps': return m.runners.flatMap(([, step]) => sequence(4).map(i => [stepSum(step, i + 1)]));
    case 'reverse': return m.rows.map(both);
    case 'pencils': return m.rows.map(p => [withUnit(product(...p), m.units[0][0])]);
    case 'river': return [[[m.stones.length / m.animals.length]], ...riverRoutes(m).map(row => [row.map(i => m.stones[i]).join('')])];
    case 'triples': return sequence(5).map(n => [product(m.each, n)]);
    case 'shapes': return [[[m.sum / m.addends]], [[m.product / (m.sum / m.addends)]], [[m.squares * m.triangles]]];
    case 'horses': case 'peaches': {
      const { each: a, full: b, extra: c } = m, total = a * b + c;
      const sum = a + '×' + b + '+' + c + '=' + total;
      return task === 'peaches' ? [[product(a, b)], [sum]] : [[[a * b]], [withUnit(sum, '人')], [withUnit(sum, '人')],
        [withUnit(a + '×' + (b + 1) + '−' + (a - c) + '=' + total, '人')]];
    }
    case 'columns': {
      const [a, b] = m.pair;
      return [[product(a, b)], [withUnit(plus(b, 1), '列')], [a + '×' + b + '+' + a + '=' + a * (b + 1) + '=' + a + '×' + (b + 1)]];
    }
    case 'sixFacts': return [...m.rows.map(rhyme), m.parts.map(p => p.join('+'))];
    case 'ants': return m.counts.map(n => [withUnit(product(m.legs, n), m.units[0][0])]);
    case 'chains': case 'mixed': return m.expressions.map(s => [s + '=' + timesExpression(s).result]);
    case 'trays': {
      const [a, b] = m.rows[2];
      return [...m.rows.slice(0, 2).map((p, i) => [withUnit(product(...p), answerUnits[i])]),
        [[a - m.missing]], [withUnit(a + '×' + b + '−' + m.missing + '=' + (a * b - m.missing), answerUnits[2])]];
    }
    case 'families': {
      const xs = familyExpressions(m);
      return [...xs.map((s, i) => [s + '=' + m.each * m.counts[i % m.counts.length]]), [[xs[0], xs[3], xs[6]].join('=')]];
    }
    case 'compare': return m.rows.map(([a, b, c]) => [withUnit(a + '×' + b + '−' + c + '=' + (a * b - c), m.units[0][0])]);
    case 'table': return [[product(...m.example)], ...tableEntries(m).map(([r, c]) => [c ? product(r, c) : [r]])];
    case 'signs': return m.rows.map(p => [p[0] + operatorFor(p) + p[1] + '=' + p[2]]);
    case 'factors': return [[product(...m.rows[0])], [m.rows[0].join('×') + '=' + product(...m.rows[1])], [product(...m.rows[2])]];
    case 'life': return [[null], [[...m.pair, m.pair[0] * m.pair[1]]]];
    case 'frogs': {
      const line = (n: number) => [n, ...partCounts(m, n)];
      return [[line(1)], ...m.counts.map(n => [line(n)]), sequence(m.end).slice(m.counts[1]).map(line)];
    }
    case 'desks': {
      const [a, b] = m.pair, x = withUnit(product(a, b), '张'), y = withUnit(plus(b, a), '张');
      return [[[b, a]], [x], [[b, a]], [y], [x, y]];
    }
    case 'pouch': {
      const a = m.items[m.buy[0]][1], n = m.buy[1];
      return [[[a]], [[n, a]], [withUnit(addition(a, n), '元')], [withUnit(product(a, n), '元')], explain([a, n])];
    }
    case 'stationery': case 'paint': case 'food': {
      const a = m.items[m.buy[0]][1], n = m.buy[1], [i, k] = m.example;
      const example = withUnit(product(m.items[i][1], k), '元');
      if (task === 'stationery') return [[[k]], [example]];
      const last = [withUnit(product(a, n), '元')], ask = [[k], example];
      return task === 'paint' ? [[[a]], last, ask]
        : [[null], [withUnit(plus(m.items[m.mix[0]][1], m.items[m.mix[1]][1]), '元')], last, ask];
    }
    case 'tiles': return [[m.pair], both(m.pair).map(s => withUnit(s, m.units[0][0]))];
    case 'forest': return m.words.map((_, i) => [withUnit(product(m.strokes, wordParts(m, i).length), m.units[0][0])]);
    case 'bouquets': return [[withUnit(plus(m.flowers[0][1], m.flowers[1][1]), m.units[0][0])],
      [withUnit(product(m.each, m.flowers[1][1]), m.units[1][0])]];
    case 'sticks': return [[[m.first - 3, m.first - 2, m.first - 1]], ...[m.first, m.last].map(n => [withUnit(product(n, 3), m.units[0][0])])];
    case 'rhymes': {
      const n = m.example, last = m.masks.length, total = last * (last + 1) / 2;
      const entries = m.masks.flatMap((row, i) => row.map((_, j) => [fact(i + 1, j + 1)]));
      return [[sequence(n).map(k => fact(k, n).slice(0, 2)).join('、')], ...entries, [sequence(last).join('+') + '=' + total],
        entries[18], [[n - 1, n, n, n - 1], [n, n]], [[last * last], [total]]];
    }
    case 'cars': return [[withUnit(product(m.price, m.perSet), m.units[0][0])], [withUnit(addition(m.price * m.perSet, m.sets), m.units[0][0])]];
    case 'batteries': return [[m.packs], [withUnit(plus(...m.packs), m.units[0][0])], [withUnit(product(m.packs[1], m.boards), m.units[0][0])]];
    case 'cats': return [[withUnit(product(m.each, m.count), answerUnits[0])],
      [m.each * m.count + '+' + sumOf(m.each, m.more - m.count) + '=' + m.each * m.more + '（' + answerUnits[0] + '）']];
    case 'journal': return [[sumOf(...m.pair) + '=' + m.pair.join('×')], [fact(...m.example)]];
  }
}
