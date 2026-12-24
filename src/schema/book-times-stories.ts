/** 乘法中的实际问题。价签、份数和要找的单位分别出现，自拟问题只举一种问法。 */
import { dots, groups, repeat } from './book-times-groups.ts';
import { tags } from './book-times-cards.ts';
import { forest, sticks } from './book-times-motion.ts';
import { priceTags } from './book-times-material.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

function shelf(kind: keyof typeof priceTags) {
  const tagsOnShelf = priceTags[kind];
  const food = kind === 'food';
  return tags(tagsOnShelf.map(([name, price]) => name + ' ' + price + '元'),
    food ? ['每根', '每张', '每杯'] : tagsOnShelf.map((_, i) => i === 1 ? '选这一种' : ''), 1, food ? [0, 1, 2] : [1]);
}

function price(each: number, n: number, ask = false) {
  return groups('数卡', repeat(each, n), { demo: ask ? 2 : 1, unit: '元' });
}

type Task = 'horses' | 'peaches' | 'columns' | 'trays' | 'factors' | 'life' | 'desks' | 'pouch' | 'stationery'
  | 'paint' | 'tiles' | 'forest' | 'bouquets' | 'food' | 'sticks' | 'cars' | 'batteries' | 'cats' | 'journal';

export function applyTimes(task: Task, i: number): LessonLayout {
  switch (task) {
    case 'horses': return groups('乘客', [3, 3, 3, i === 3 ? 3 : 2],
      { extra: 3, end: i ? 4 : 3, removed: i === 3 ? 1 : 0, start: i === 1 ? 3 : 0 });
    case 'peaches': return groups('桃', [3, 3, 3, 3, 1], { end: i ? 5 : 4, extra: 4 });
    case 'columns': return dots(4, 6,
      { extra: 5, end: i ? 6 : 5, start: i === 1 ? 5 : 0, ...(i === 1 && { labels: Array<string>(6).fill('四个') }) });
    case 'trays':
      if (!i) return groups('铅笔', repeat(2, 5));
      if (i === 1) return groups('书本', repeat(6, 3), { direction: 'columns' });
      return groups('杯子', repeat(6, 4), { removed: 1, start: i === 2 ? 2 : 0, ...(i === 2 && { labels: ['六个', '六个', '六个', '五个'] }) });
    case 'factors': return dots(i ? 6 : 4, [3, 2, 4][i]);
    case 'life': return dots(4, 3);
    case 'desks':
      if (i === 4) return tags(['4 排', '4 张'], ['有几个 5', '和 5 相加'], 2);
      return groups('桌子', i < 2 ? repeat(5, 4) : [4, 5], { direction: 'rows' });
    case 'pouch':
      if (!i) return shelf('stationery');
      return groups('数卡', [6, 6, 6], { demo: i === 4 ? 2 : 1, unit: '元' });
    case 'stationery': return i ? price(6, 4)
      : tags(['选笔袋', '每个 6 元', '买 4 个'], ['文具', '看价签', '自己定']);
    case 'paint': return !i ? shelf('paint') : i === 1 ? price(5, 4) : price(4, 3, true);
    case 'tiles': return groups('地砖', repeat(6, 4),
      { demo: i ? 2 : 1, direction: 'rows', turn: !!i, ...(!i && { labels: ['一行', '两行', '三行', '四行'] }) });
    case 'forest': return forest(i);
    case 'bouquets': return i ? groups('花', repeat(6, 4))
      : groups('花', [3, 4], { heading: ['玫瑰', '百合'] });
    case 'food':
      if (!i) return shelf('food');
      if (i === 1) return groups('数卡', [5, 4], { unit: '元', heading: ['玉米', '小米粥'] });
      return i === 2 ? price(4, 3) : price(6, 2, true);
    case 'sticks': return sticks(i);
    case 'cars': return i ? groups('数卡', [25, 25], { unit: '元' })
      : groups('玩具车', repeat(1, 5), { labels: ['五元', '十元', '十五元', '二十元', '二十五元'] });
    case 'batteries': return groups('电池', i === 2 ? repeat(6, 4) : [4, 6], !i ? { labels: ['四节', '六节'] } : {});
    case 'cats': return groups('小鱼', repeat(6, i ? 7 : 5), { extra: i ? 5 : undefined, direction: 'columns' });
    case 'journal': return i ? dots(3, 2)
      : tags(['5+5+5', '5+5+2'], ['相同', '末尾不同']);
  }
}
