/** 乘法实际问题的分组图和价签。自拟问题按题稿指定的商品演示一种问法。 */
import { shopEntries, timesShop, shopGroups, shopDemoLines } from './book-shop.ts';
import { count, num } from './book-lesson-story.ts';
import { dots, groups, repeat } from './book-times-groups.ts';
import { tags } from './book-times-cards.ts';
import { forest, sticks } from './book-times-motion.ts';
import { sequence, sumOf, type Pair } from './book-times-material.ts';
import type { TimesData } from './book-times-source.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

type Items = [string, number, string][];
function shelf(items: Items, selected?: number, money = '元') {
  return tags(items.map(([name, price]) => name + ' ' + price + money),
    items.map(([, , u], i) => selected === undefined ? '每' + u : i === selected ? '选这一种' : ''),
    1, selected === undefined ? undefined : [selected]);
}
function price(items: Items, [index, n]: Pair, ask = false) {
  return groups('数卡', repeat(items[index][1], n), { demo: ask ? 2 : 1, unit: '元' });
}

type Task = 'horses' | 'peaches' | 'columns' | 'trays' | 'factors' | 'life' | 'desks' | 'pouch' | 'stationery'
  | 'paint' | 'tiles' | 'forest' | 'bouquets' | 'food' | 'sticks' | 'cars' | 'batteries' | 'cats' | 'journal';

export function applyTimes({ task, material: m }: Extract<TimesData, { task: Task }>, i: number): LessonLayout {
  switch (task) {
    case 'horses': case 'peaches': {
      const { each, full, extra } = m, fill = task === 'horses' && i === 3;
      return groups(task === 'horses' ? '乘客' : '桃', [...repeat(each, full), fill ? each : extra],
        { extra: full, end: i ? full + 1 : full, removed: fill ? each - extra : 0, start: task === 'horses' && i === 1 ? full : 0 });
    }
    case 'columns': {
      const [a, n] = m.pair;
      return dots(a, n + 1, { extra: n, end: i ? n + 1 : n, start: i === 1 ? n : 0,
        ...(i === 1 && { labels: Array<string>(n + 1).fill(num(a) + '个') }) });
    }
    case 'trays': {
      if (!i) return groups('铅笔', repeat(...m.rows[0]));
      if (i === 1) return groups('书本', repeat(...m.rows[1]), { direction: 'columns' });
      const [a, n] = m.rows[2];
      return groups('杯子', repeat(a, n), { removed: m.missing, start: i === 2 ? n - 2 : 0,
        ...(i === 2 && { labels: sequence(n).map(k => num(k === n ? a - m.missing : a) + '个') }) });
    }
    case 'factors': return dots(m.rows[i][1], m.rows[i][0]);
    case 'life': return dots(...m.pair);
    case 'desks': {
      const [a, b] = m.pair;
      if (i === 4) return tags([b + ' 排', b + ' 张'], ['有几个 ' + a, '和 ' + a + ' 相加'], 2);
      return groups('桌子', i < 2 ? repeat(a, b) : [b, a], { direction: 'rows' });
    }
    case 'pouch': return i ? price(m.items, m.buy, i === 4) : shelf(m.items, m.buy[0]);
    case 'stationery': case 'paint': case 'food': {
      const shop = timesShop(m), step = shopEntries(shop)[i], [money] = shop.money;
      const items: Items = shop.items.map(t => [t.name, t.price, t.units[0]]);
      if (step.phase === 'intro') return shelf(items, undefined, money);
      const q = step.question, { selected, count, work } = shopGroups(shop, q);
      const [{ name, price: each, units: [unit] }] = selected;
      if (step.phase === 'observe') {
        if (q.kind === 'equivalent') return tags([count + ' ' + unit + name, '同样多的钱'], ['看件数', '想单价']);
        return selected.length === 1 ? shelf(items, shop.items.indexOf(selected[0]), money) :
          shelf(selected.map(t => [t.name, t.price, t.units[0]]), undefined, money);
      }
      if (step.phase === 'ask') return tags(['选' + name, '每' + unit + ' ' + each + ' ' + money,
        work.kind === 'quantity' ? '有 ' + work.budget + ' ' + money : '买 ' + count + ' ' + unit], ['商品', '看价签', '自己定']);
      if (work.kind === 'mix') return groups('数卡', selected.map(t => t.price), { unit: money, heading: selected.map(t => t.name) });
      return groups('数卡', repeat(each, count), { demo: shopDemoLines(step, 'timesLesson'), unit: money });
    }
    case 'tiles': return groups('地砖', repeat(...m.pair),
      { demo: i ? 2 : 1, direction: 'rows', turn: !!i, ...(!i && { labels: sequence(m.pair[1]).map(n => count(n) + '行') }) });
    case 'forest': return forest(m, i);
    case 'bouquets': return i ? groups('花', repeat(m.each, m.flowers[1][1]))
      : groups('花', m.flowers.map(x => x[1]), { heading: m.flowers.map(x => x[0]) });
    case 'sticks': return sticks(m, i);
    case 'cars': return i ? groups('数卡', repeat(m.price * m.perSet, m.sets), { unit: '元' })
      : groups('玩具车', repeat(1, m.perSet), { labels: sequence(m.perSet).map(k => num(k * m.price) + '元') });
    case 'batteries': return groups('电池', i === 2 ? repeat(m.packs[1], m.boards) : m.packs,
      !i ? { labels: m.packs.map(n => num(n) + '节') } : {});
    case 'cats': return groups('小鱼', repeat(m.each, i ? m.more : m.count), { extra: i ? m.count : undefined, direction: 'columns' });
    case 'journal': return i ? dots(...m.example)
      : tags([sumOf(...m.pair), sumOf(m.pair[0], m.pair[1] - 1) + '+' + m.last], ['相同', '末尾不同']);
  }
}
