/**
 * 从同数连加到乘法口诀。题稿给出每组数量和组数，这里只决定观察方向、
 * 示范行数和每一步的手势。答案和讲词不参与构图。
 */
import { count, multiplicationFact, num } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { dots, fact, groups, multiples, repeat, type TimesGroups } from './book-times-groups.ts';
import { chain, chooseSign, reverseFact, rhymeSteps, tableSteps, tags, type TimesCard } from './book-times-cards.ts';
import { frogs, houses, jumps, river, shift, timesSign, triples, type TimesMotion } from './book-times-motion.ts';
import { applyTimes } from './book-times-stories.ts';
import { bySize, familyExpressions, sequence } from './book-times-material.ts';
import type { TimesData, TimesMaterial } from './book-times-source.ts';

export type TimesLessonPicture = { kind: 'timesLesson' } & (TimesGroups | TimesCard | TimesMotion);

function twenty({ example: [a, b], pair: [x, y] }: TimesMaterial['twenty'], i: number) {
  if (!i) return tags(repeat(a, b).map(String), sequence(b).map(k => '第 ' + k + ' 个'));
  const labels = [String(a), '×', String(b), '=', String(a * b)];
  if (i === 1) return tags(labels, ['加数', '乘', '次数', '等于', '和'], 2);
  if (i === 2) return tags(labels, ['乘数', '乘号', '乘数', '等号', '积']);
  return tags([String(x), '×', String(y)], ['每次写 ' + x, '乘号', '写 ' + y + ' 次']);
}

function families(m: TimesMaterial['families'], i: number) {
  const { each, counts } = m;
  if (i === 9) {
    const xs = familyExpressions(m);
    return tags([xs[0], xs[3], xs[6]], ['添一组', '去一组', count(counts[0]) + '组']);
  }
  const n = counts[i % counts.length], minus = i >= 3 && i < 6, direct = i >= 6;
  return groups('圆片', repeat(each, n + Number(minus)),
    { direction: 'columns', removed: minus ? each : 0, extra: direct ? undefined : minus ? n : n - 1 });
}

export function timesLessonLayoutSteps(p: TimesData, i: number): LessonLayout {
  const { task, material: m } = p;
  switch (task) {
    case 'park': return groups('乘客', repeat(...m.rows[i]));
    case 'rides': {
      if (i === 3) return tags(m.rows.map(([a]) => a + ' + ' + a + ' + …'), m.rows.map(([a]) => '每次加 ' + a));
      const [a, n] = m.challenge;
      if (i === 4) return tags([a + ' + ' + a, '…', '+ ' + a + ' + ' + a], ['加数是 ' + a, '接着写', '共 ' + n + ' 个']);
      return groups('乘客', repeat(...m.rows[i]), { demo: 2 });
    }
    case 'twenty': return twenty(m, i);
    case 'rods': case 'circles': return groups(task === 'circles' ? '空心圆' : '小棒', repeat(m.rows[i][0], m.rows[i][1]), { demo: 2 });
    case 'cherries': {
      const [a, n] = m.pair;
      if (!i) return groups('樱桃', repeat(1, a));
      return groups('樱桃', repeat(a, n), i === 1 ? { labels: sequence(n).map(num) } : {});
    }
    case 'array': case 'purple': case 'review': {
      if (task === 'review' && i === 2) return fact(...m.example);
      const across = !i || task === 'array' && i === 2;
      const [cols, rows] = m.pair;
      return groups(task === 'purple' ? '紫点' : '红点', across ? repeat(cols, rows) : repeat(rows, cols),
        { demo: task === 'purple' ? 1 : 2, direction: across ? 'rows' : 'columns', turn: task === 'array' && i === 3 });
    }
    case 'cake': return groups('蛋糕', repeat(...m.pair), { demo: i ? 2 : 1, direction: 'rows', end: i ? m.pair[1] : 1 });
    case 'houses': return houses(m, i);
    case 'sumProduct': return dots(...m.pair, { direction: 'rows' });
    case 'opinions': return dots(...m.rows[i], i ? { demo: 2, direction: 'rows', turn: true } : {});
    case 'split20': return groups('数卡', repeat(m.sizes[i], m.total / m.sizes[i]), { demo: 2 });
    case 'triangles': return shift(m, i);
    case 'repeated': return groups('数卡', repeat(...bySize(m.rows[i])), { demo: 2 });
    case 'change': {
      const [size, b] = m.rows[i], n = i ? b : b + 1;
      return groups(i ? '西瓜' : '圆片', repeat(size, n), { start: n - 2, direction: i ? 'rows' : 'columns', removed: i ? size : 0, extra: n - 1 });
    }
    case 'sign': return timesSign(!!i);
    case 'twos': case 'threes': case 'fours': case 'fives': case 'sixes': return multiples(task, m, i);
    case 'relay': {
      const s = multiplicationFact(...m.pair), head = s.slice(0, 2), tail = s.slice(2);
      return tags(i ? ['？', tail] : [head, '？'], [head, tail], 1, [i ? 0 : 1]);
    }
    case 'bananas': return groups('香蕉', i ? repeat(...m.pair) : repeat(1, m.pair[0]));
    case 'one': return groups('小棒', repeat(m.factor, m.factor));
    case 'facts': return dots(...bySize(m.rows[i]), { demo: 2 });
    case 'objects': return groups(i ? '灯' : '盒子', repeat(...m.rows[i]));
    case 'apples': return groups('苹果', repeat(m.sides[i], m.sides[i]), { demo: 2, direction: 'rows' });
    case 'jumps': return jumps(m, i);
    case 'reverse': return reverseFact(m.rows[i]);
    case 'pencils': return groups('铅笔', repeat(...m.rows[i]), { direction: 'rows' });
    case 'river': return river(m, i);
    case 'triples': return triples(m, i);
    case 'shapes': {
      if (i === 2) return groups('三角形', repeat(m.triangles, m.squares));
      const triangle = m.sum / m.addends;
      return dots(triangle, i ? m.product / triangle : m.addends);
    }
    case 'sixFacts': {
      if (i < m.rows.length) return fact(...m.rows[i]);
      const [a, b] = m.rows[0];
      return dots(a, b, { demo: 2, labels: sequence(b).map(n => count(n) + '组') });
    }
    case 'ants': return groups('蚂蚁', repeat(m.legs, m.counts[i]));
    case 'mixed': {
      const s = m.expressions[i];
      return s.length > 3 ? chain(s) : dots(+s[2], +s[0]);
    }
    case 'families': return families(m, i);
    case 'compare': {
      const [a, b, removed] = m.rows[i];
      return groups('地砖', repeat(a, b), { direction: 'rows', removed });
    }
    case 'table': return tableSteps(m, i);
    case 'signs': return chooseSign(m.rows[i]);
    case 'frogs': return frogs(m, i);
    case 'rhymes': return rhymeSteps(m, i);
    case 'chains': return chain(m.expressions[i]);
    default: return applyTimes(p, i);
  }
}
