/**
 * 从同数连加到六的乘法口诀。各问从原题条件构造组数、加数和乘数，
 * 配音和手势共用这一份图。刚认识乘法时先说每组和几组，学过口诀后再引入口诀。
 */
import type { TimesLessonPlan } from './book-activity.ts';
import { num } from './book-lesson-story.ts';
import { legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-times-v36.json' with { type: 'json' };
import { dots, fact, groups, multiples, range, repeat, type TimesGroups } from './book-times-groups.ts';
import { chain, chooseSign, reverseFact, rhymeSteps, tableSteps, tags, type TimesCard } from './book-times-cards.ts';
import { frogs, houses, jumps, river, shift, timesSign, triples, type TimesMotion } from './book-times-motion.ts';
import { applyTimes } from './book-times-stories.ts';
import { mixedExpressions } from './book-times-material.ts';

export type TimesLessonPicture = { kind: 'timesLesson' } & (TimesGroups | TimesCard | TimesMotion);

function park(i: number, review: boolean) {
  if (review && i === 3) return tags(['3 + 3 + …', '6 + 6 + …', '2 + 2 + …'], ['每次加 3', '每次加 6', '每次加 2']);
  if (review && i === 4) return tags(['2 + 2', '…', '+ 2 + 2'], ['加数是 2', '接着写', '共 20 个']);
  const k = review ? [1, 0, 2][i] : i;
  const size = [6, 3, 2, 1][k], n = [4, 5, 7, 2][k];
  return groups('乘客', repeat(size, n), { demo: review ? 2 : 1 });
}

function twenty(i: number) {
  if (!i) return tags(repeat(3, 5).map(String), ['第 1 个', '第 2 个', '第 3 个', '第 4 个', '第 5 个']);
  if (i === 1) return tags(['3', '×', '5', '=', '15'], ['加数', '乘', '次数', '等于', '和'], 2);
  if (i === 2) return tags(['3', '×', '5', '=', '15'], ['乘数', '乘号', '乘数', '等号', '积']);
  return tags(['2', '×', '20'], ['每次写 2', '乘号', '写 20 次']);
}

function change(i: number) {
  const n = i ? 4 : 7, size = i ? 2 : 5;
  return groups(i ? '西瓜' : '圆片', repeat(size, n), { start: n - 2, direction: i ? 'rows' : 'columns', removed: i ? 2 : 0, extra: n - 1 });
}

function repeated(i: number) {
  const [size, n] = [[8, 5], [9, 4], [15, 3], [18, 2]][i];
  return groups('数卡', repeat(size, n), { demo: 2 });
}

function families(i: number) {
  if (i === 9) return tags(['6×3+6', '6×5−6', '6×4'], ['添一组', '去一组', '四组']);
  const n = [4, 5, 3][i % 3], minus = i >= 3 && i < 6, direct = i >= 6;
  return groups('圆片', repeat(6, n + Number(minus)),
    { direction: 'columns', removed: minus ? 6 : 0, extra: direct ? undefined : minus ? n : n - 1 });
}

export function timesLessonSteps(plan: TimesLessonPlan, i: number) {
  return legacyFrames(timesLessonLayoutSteps(plan, i), legacy[plan.task][i]);
}

export function timesLessonLayoutSteps({ task }: TimesLessonPlan, i: number): LessonLayout {
  switch (task) {
    case 'park': case 'rides': return park(i, task === 'rides');
    case 'twenty': return twenty(i);
    case 'rods': case 'circles': {
      const circle = task === 'circles';
      const [size, n] = (circle ? [[2, 3], [4, 5]] : [[2, 4], [4, 3], [3, 5]])[i];
      return groups(circle ? '空心圆' : '小棒', repeat(size, n), { demo: 2 });
    }
    case 'cherries':
      if (!i) return groups('樱桃', [1, 1, 1]);
      return groups('樱桃', repeat(3, 8), i === 1 ? { labels: range(8).map(j => num(j + 1)) } : {});
    case 'array': case 'purple': case 'review': {
      const purple = task === 'purple', review = task === 'review';
      if (review && i === 2) return fact(6, 3);
      const across = purple || review ? !i : i === 0 || i === 2;
      const n = purple ? 3 : 4;
      const [size, groupsCount] = across ? [6, n] : [n, 6];
      const turn = task === 'array' && i === 3;
      return groups(purple ? '紫点' : '红点', repeat(size, groupsCount), { demo: purple ? 1 : 2, direction: across ? 'rows' : 'columns', turn });
    }
    case 'cake': return groups('蛋糕', repeat(4, 3), { demo: i ? 2 : 1, direction: 'rows', end: i ? 3 : 1 });
    case 'houses': return houses(i);
    case 'sumProduct': return dots(8, 3, { direction: 'rows' });
    case 'opinions': return i ? dots(4, 3, { demo: 2, direction: 'rows', turn: true }) : dots(6, 2);
    case 'split20': {
      const size = [5, 4, 10][i], n = 20 / size;
      return groups('数卡', repeat(size, n), { demo: 2 });
    }
    case 'triangles': return shift(i);
    case 'repeated': return repeated(i);
    case 'change': return change(i);
    case 'sign': return timesSign(!!i);
    case 'fives': return multiples(5, i);
    case 'fours': return multiples(4, i);
    case 'threes': return multiples(3, i);
    case 'twos': return multiples(2, i);
    case 'relay': return tags(i ? ['？', '十五'] : ['三五', '？'], ['三五', '十五'], 1, [i ? 0 : 1]);
    case 'bananas': return !i ? groups('香蕉', repeat(1, 5))
      : groups('香蕉', repeat(5, 4));
    case 'one': return groups('小棒', [1]);
    case 'facts': return dots(4, i ? 2 : 3, { demo: 2 });
    case 'objects': return groups(i ? '灯' : '盒子', repeat(i ? 3 : 2, 3));
    case 'apples': return groups('苹果', repeat(i + 1, i + 1), { demo: 2, direction: 'rows' });
    case 'jumps': return jumps(i);
    case 'reverse': return reverseFact(i);
    case 'pencils': return groups('铅笔', repeat(5, 2 + i), { direction: 'rows' });
    case 'river': return river(i);
    case 'triples': return triples(i);
    case 'shapes': return i === 2 ? groups('三角形', repeat(2, 4)) : dots(2, 3);
    case 'sixes': return multiples(6, i);
    case 'sixFacts':
      if (i === 3) return dots(6, 3, { demo: 2, labels: ['一组', '两组', '三组'] });
      return fact(i === 1 ? 5 : 6, [3, 6, 4][i]);
    case 'ants': return groups('蚂蚁', repeat(6, i ? 6 : 3));
    case 'mixed': {
      if (i >= 9) return chain(task, i);
      const [a, b] = mixedExpressions[i].split('×').map(Number);
      return dots(b, a);
    }
    case 'families': return families(i);
    case 'compare': return groups('地砖', repeat(i ? 6 : 5, i ? 4 : 5), { direction: 'rows', removed: 2 });
    case 'table': return tableSteps(i);
    case 'signs': return chooseSign(i);
    case 'frogs': return frogs(i);
    case 'rhymes': return rhymeSteps(i);
    case 'chains': return chain(task, i);
    default: return applyTimes(task, i);
  }
}
