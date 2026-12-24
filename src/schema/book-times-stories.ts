/** 乘法中的实际问题。价签、份数和要找的单位分别出现，自拟问题只举一种问法。 */
import { addition, bothWays, dots, groups, repeat } from './book-times-groups.ts';
import { tags } from './book-times-cards.ts';
import { forest, sticks } from './book-times-motion.ts';
import { priceTags } from './book-times-material.ts';
import { count, num, product } from './book-lesson-story.ts';
import type { LessonFrame } from './book-lesson-steps.ts';

function shelf(kind: keyof typeof priceTags) {
  const tagsOnShelf = priceTags[kind];
  const food = kind === 'food';
  return tags(food ? '每种早餐多少钱？' : kind === 'paint' ? '每盒 5 元，买 4 盒，选哪张价签？' : '买 3 个笔袋，看哪张价签？',
    tagsOnShelf.map(([name, price]) => name + ' ' + price + '元'),
    food ? ['每根', '每张', '每杯'] : tagsOnShelf.map((_, i) => i === 1 ? '选这一种' : ''),
    food ? '按根、按张还是按杯？' : '只看要买的这一种。',
    food ? '玉米五元，鸡蛋饼六元，小米粥四元。' : kind === 'paint' ? '四是盒数，五才是价钱。' : '笔袋六元一个。',
    food ? '看商品名，找单价。' : kind === 'paint' ? '每盒 5 元。' : '每个 6 元。', food ? [0, 1, 2] : [1]);
}

function price(name: string, each: number, n: number, unit: string, ask = false) {
  const question = '买 ' + n + ' ' + unit + name + '要多少钱？';
  return groups('数卡', repeat(each, n), name + '每' + unit + ' ' + each + ' 元', ask ? '试着自己定买几' + unit + '，提个问题。' : question,
    count(n) + '个' + num(each) + '元，一共' + num(n * each) + '元。',
    ask ? [question, product(each, n) + '（元）'] : product(each, n) + '（元）', { unit: '元' });
}

type Task = 'horses' | 'peaches' | 'columns' | 'trays' | 'factors' | 'life' | 'desks' | 'pouch' | 'stationery'
  | 'paint' | 'tiles' | 'forest' | 'bouquets' | 'food' | 'sticks' | 'cars' | 'batteries' | 'cats' | 'journal';

export function applyTimes(task: Task, i: number): LessonFrame[] {
  switch (task) {
    case 'horses': return groups('乘客', [3, 3, 3, i === 3 ? 3 : 2], '旋转木马上坐了多少人？',
      ['先找坐满的几组。', '再数没坐满的。', '先算乘法，再加上谁？', '先当作坐满，再去掉空位。'][i],
      ['三组满座，三三得九。', '九人再加两人。', '先乘再加，一共十一人。', '最后一组少一人，十二减一。'][i],
      !i ? '坐满的有 9 人。' : i === 3 ? '3 × 4 − 1 = 11（人）' : '3 × 3 + 2 = 11（人）',
      { extra: 3, end: i ? 4 : 3, removed: i === 3 ? 1 : 0, start: i === 1 ? 3 : 0 });
    case 'peaches': return groups('桃', [3, 3, 3, 3, 1], '几个盘里一样多？', i ? '先算乘法，再看最后一盘。' : '数数每盘三个的有几盘。',
      i ? '十二再添一个，十三个桃。' : '四盘各三个，三四十二。', i ? '3 × 4 + 1 = 13' : product(3, 4), { end: i ? 5 : 4, extra: 4 });
    case 'columns': return dots(4, 6, '4 × 5 + 4', ['先看大圈，一列几个？', '最后四个够一整列吗？', '五列再添一列。'][i],
      ['五列是二十个点。', '每列还是四个。', '六个四，共二十四个。'][i], [product(4, 5), '5 + 1 = 6（列）', '4 × 5 + 4 = 24 = 4 × 6'][i],
      { extra: 5, end: i ? 6 : 5, start: i === 1 ? 5 : 0, ...(i === 1 && { labels: Array<string>(6).fill('四个') }) });
    case 'trays':
      if (!i) return groups('铅笔', repeat(2, 5), '一共多少支笔？', '数一盒，再数盒数。', '二五一十，单位用支。', product(2, 5) + '（支）');
      if (i === 1) return groups('书本', repeat(6, 3), '一共多少本书？', '从侧面数一摞。', '一摞六本，共三摞。', product(6, 3) + '（本）', { direction: 'columns' });
      return groups('杯子', repeat(6, 4), '比较茶盘里杯子的个数', i === 2 ? '对比最后两盘的前排。' : '当作每盘六个，多算了多少？',
        '最后一盘少一个。', i === 2 ? '最后一盘 5 个。' : '6 × 4 − 1 = 23（个）',
        { removed: 1, start: i === 2 ? 2 : 0, ...(i === 2 && { labels: ['六个', '六个', '六个', '五个'] }) });
    case 'factors': return dots(i ? 6 : 4, [3, 2, 4][i], i === 2 ? '积是 24，乘数可以是几？' : '几和几相乘得 12？',
      '试着分成几组同样多的点。', ['三四十二。', '二六十二，三四也得十二。', '四六二十四。'][i],
      [product(3, 4), '3 × 4 = 2 × 6 = 12', product(4, 6)][i]);
    case 'life': return dots(4, 3, '生活里哪里有同样多的几组？', i ? '一个点代表一把椅子。' : '想一个能用乘法解决的问题。',
      '比如三张桌子，每张配四把椅子。', i ? '4 × 3 = 12（把）' : '一共有几把椅子？');
    case 'desks':
      if (i === 4) return tags('两题里都有 4 和 5', ['4 排', '4 张'], ['有几个 5', '和 5 相加'], '读读四后面的单位。', '第一题是排数，第二题是张数。', ['5 × 4 = 20（张）', '4 + 5 = 9（张）']);
      return groups('桌子', i < 2 ? repeat(5, 4) : [4, 5], i < 2 ? '4 排桌子，每排 5 张' : '两排桌子，一排 4 张，另一排 5 张',
        '一行代表一排。', i < 2 ? '四排都一样多。' : '两排的张数不同。', ['4 排，每排 5 张。', '5 × 4 = 20（张）', '分别是 4 张、5 张。', '4 + 5 = 9（张）'][i],
        { direction: 'rows' });
    case 'pouch':
      if (!i) return shelf('stationery');
      return groups('数卡', [6, 6, 6], '买 3 个笔袋要多少钱？', '一段代表一个笔袋的钱。',
        '每个六元，三个六元合起来。', ['3 个 6 元', '3 个 6 元', addition(6, 3) + '（元）', product(6, 3) + '（元）', [addition(6, 3), product(6, 3)]][i], { unit: '元' });
    case 'stationery': return i ? price('笔袋', 6, 4, '个')
      : tags('换个条件，自己提问', ['选笔袋', '每个 6 元', '买 4 个'], ['文具', '看价签', '自己定'],
        '挑一种文具，自己定数量。', '比如把三个改成四个。', '买 4 个笔袋要多少钱？');
    case 'paint': return !i ? shelf('paint') : i === 1 ? price('水彩笔', 5, 4, '盒') : price('水彩笔', 4, 3, '盒', true);
    case 'tiles': return groups('地砖', repeat(6, 4), '阳台铺了多少块地砖？', '横着数行，竖着数列。', '一列四块，说明有四行。',
      i ? bothWays(6, 4).map(s => s + '（块）') : '每行 6 块，共 4 行。',
      { direction: 'rows', turn: !!i, ...(!i && { labels: ['一行', '两行', '三行', '四行'] }) });
    case 'forest': return forest(i);
    case 'bouquets': return i ? groups('花', repeat(6, 4), '百合花有多少朵？', '只看百合，每束六朵。', '四束，每束六朵。', '6 × 4 = 24（朵）')
      : groups('花', [3, 4], '玫瑰和百合一共几束？', '一朵代表一束。', '要数束数，三束加四束。', '3 + 4 = 7（束）', { heading: ['玫瑰', '百合'] });
    case 'food':
      if (!i) return shelf('food');
      if (i === 1) return groups('数卡', [5, 4], '一根玉米和一杯粥', '两笔钱怎样合起来？', '五元加四元是九元。', '5 + 4 = 9（元）', { unit: '元', heading: ['玉米', '小米粥'] });
      return i === 2 ? price('小米粥', 4, 3, '杯') : price('鸡蛋饼', 6, 2, '张', true);
    case 'sticks': return sticks(i);
    case 'cars': return i ? groups('数卡', [25, 25], '两套玩具车多少钱？', '一套二十五元。', '两套的价钱合起来。', '25 + 25 = 50（元）', { unit: '元' })
      : groups('玩具车', repeat(1, 5), '一套 5 辆，每辆 5 元', '一个五数辆数，一个五数钱。', '五五二十五。', '5 × 5 = 25（元）',
        { labels: ['五元', '十元', '十五元', '二十元', '二十五元'] });
    case 'batteries': return groups('电池', i === 2 ? repeat(6, 4) : [4, 6], '七号电池，数清每板几节',
      ['七号是型号。', '两种各买一板。', '买四板，每板六节。'][i], i === 2 ? '四是板数。' : '四和六都是节数。',
      ['每板 4 节或 6 节。', '4 + 6 = 10（节）', '6 × 4 = 24（节）'][i], !i ? { labels: ['四节', '六节'] } : {});
    case 'cats': return groups('小鱼', repeat(6, i ? 7 : 5), i ? '7 只猫钓的鱼比 40 条多还是少？' : '5 只猫，每只钓 6 条',
      i ? '先数五只，再看另外两只。' : '一只猫算一组。', i ? '四十二比四十多两条。' : '五六三十。', i ? '30 + 6 + 6 = 42（条）' : '6 × 5 = 30（条）',
      { extra: i ? 5 : undefined, direction: 'columns' });
    case 'journal': return i ? dots(3, 2, '选一句你会的口诀，画一画', '比如二三得六。', '两组点，每组三个。换你来讲。', '二三得六')
      : tags('什么样的连加能直接写成乘法？', ['5+5+5', '5+5+2'], ['相同', '末尾不同'], '比较两道题的加数。', '三个五能直接写成乘法。', '5 + 5 + 5 = 5 × 3');
  }
}
