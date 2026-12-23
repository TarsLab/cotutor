/**
 * 从「分一分」到用乘法口诀求商的逐问跟学。圈出几份、每份几个和发了几轮
 * 用不同的手势表示。画面与讲词共用分组、起落点和读数顺序，示范不写入答卷。
 */
import { dealLayout } from './book-sharing-steps.ts';
import { groupCenter } from './book-relation-steps.ts';
import { candyGroups, cucumberGroups, flowerPrompts, translatePrompts } from './book-sharing-material.ts';
import { connection, nameParts, readAloud, fillCard, numberMap, writeSign, type SharingCard } from './book-sharing-cards.ts';
import { count, drag, num, product, quotient, story, swipe, tap, type Point } from './book-lesson-story.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import type { SharingLessonPlan } from './book-activity.ts';

export type ShareItem = '饼干' | '橘子' | '糖' | '枫叶' | '小棒' | '杯子' | '黄瓜' | '玉米' | '风车' | '方块'
  | '桃' | '灯笼' | '圆片' | '竹笋' | '小鱼' | '凳子' | '胡萝卜' | '气球' | '三角形' | '兔子' | '花';

type Sets = {
  display: 'sets'; item: ShareItem; sizes: number[]; columns: number; vertical: boolean;
  labels: string[]; first: number; end: number;
};
type Deal = { display: 'deal'; item: ShareItem; total: number; parts: number; begin: number; end: number };
type Move = { display: 'move'; sizes: number[]; targets: number[] };
export type SharingLessonPicture = { kind: 'sharingLesson' } & (Sets | Deal | Move | SharingCard);

const many = (n: number, size: number) => Array<number>(n).fill(size);
const numbers = (n: number, unit = '', step = 1) =>
  Array.from({ length: n }, (_, i) => (unit ? count : num)((i + 1) * step) + unit);
const mark = (frames: LessonFrame[], labels: string[]) => {
  if (labels.length > 1) frames.at(-1)!.counts = labels;
};

export function setCenter({ sizes, columns }: Sets, i: number): Point {
  const rows = sizes.length / columns, row = Math.floor(i / columns);
  if (rows === 1) return groupCenter(i, columns, row, rows);
  return [groupCenter(i % columns, columns, 0, 1)[0], 170 + (row - (rows - 1) / 2) * 304 / rows];
}

type Options = { columns?: number; vertical?: boolean; labels?: string[]; first?: number; end?: number };
// 按行接着圈。第二行的口头计数接着第一行，原图已圈出的一份可以保留。
function sets(item: ShareItem, sizes: number[], title: string, hint: string, lesson: string, demo: string | string[],
  { columns = sizes.length, vertical = false, labels = numbers(sizes.length), first = 0, end = sizes.length }: Options = {}) {
  const picture: Sets = { display: 'sets', item, sizes, columns, vertical, labels, first, end };
  const { frames, add, show } = story(title, { kind: 'sharingLesson', ...picture });
  for (let i = first; i < end;) {
    const next = Math.min(end, i + columns - i % columns);
    const from = setCenter(picture, i);
    const speech = i === first ? hint : '接着上一排，往下数。';
    add('group', i === first ? hint : '接着数下一排', speech,
      next === i + 1 ? tap(...from) : swipe(from, setCenter(picture, next - 1)));
    mark(frames, labels.slice(i, next));
    i = next;
  }
  show(lesson, lesson, ...(Array.isArray(demo) ? demo : [demo]));
  return frames;
}

export function giveOne({ total, parts }: Deal, round: number) {
  const { source, slot, each } = dealLayout(total, parts);
  const which = round * parts + Math.floor(round * parts / each);
  return drag(source(which), slot(which));
}

// 每轮同时给所有人一件。单独点第几轮时，重建该轮开头已经分好的物品。
function deal(item: ShareItem, total: number, parts: number, unit: string, title: string, where: string,
  lesson: string, demo: string | string[], begin = 0, end = total / parts) {
  const picture: Deal = { display: 'deal', item, total, parts, begin, end };
  const { frames, add, show } = story(title, { kind: 'sharingLesson', ...picture });
  for (let i = begin; i < end; i++) {
    const left = total - i * parts;
    add('move', '第 ' + (i + 1) + ' 轮，' + where + '放 1 ' + unit,
      (i ? '还剩' + num(left) + unit + '，' : '') + where + '放一' + unit + '。', giveOne(picture, i));
  }
  show(lesson, lesson, ...(Array.isArray(demo) ? demo : [demo]));
  return frames;
}

export const sugarAt = (group: number, slot: number): Point => [180 + group * 220 + (slot % 2 - .5) * 74, slot < 2 ? 192 : 103];
function sweets(i: number) {
  if (!i) return sets('糖', [1, 1, 4], '6 块糖分成 3 份，可以怎样分？', '先各放一块，再把剩下三块都给第三份。',
    '这样也分成了三份。', '1 块、1 块、4 块。', { labels: ['一块', '一块', '四块'] });
  if (i === 1 || i === 3) {
    const same = i === 3;
    return sets('糖', same ? [2, 2, 2] : [1, 1, 4], '三份糖都分完了，分得一样多吗？', '数一数每份有几块。',
      same ? '每份都是两块。' : '最后一份有四块，更多。', same ? '每份 2 块，是平均分。' : '1 块、1 块、4 块，还不一样多。',
      { labels: same ? ['两块', '两块', '两块'] : ['一块', '一块', '四块'] });
  }
  const sizes = i === 2 ? [1, 2, 3] : [1, 1, 4];
  const targets = i === 2 ? [0] : [0, 1];
  const { frames, add, show } = story('把 6 块糖分成 3 份', { kind: 'sharingLesson', display: 'move', sizes, targets });
  targets.forEach((g, j) => add('move', '从多的那份移一块', j ? '第二份也要添一块。' : '看看两头，哪边可以送一块给另一边？',
    drag(sugarAt(2, sizes[2] - 1 - j), sugarAt(g, 1))));
  show('每份同样多，叫平均分', '现在三份都有两块，分得同样多。', '2 块、2 块、2 块。');
  return frames;
}

function comparePiles(candies: boolean, i: number) {
  const sizes = (candies ? candyGroups : cucumberGroups)[i];
  const where = (candies ? ['左上', '右上', '左下', '右下'] : ['左', '中', '右'])[i] + '图';
  const enough = candies || sizes.length === 4;
  const equal = sizes.every(v => v === sizes[0]);
  const unit = candies ? '块' : '根';
  return sets(candies ? '糖' : '黄瓜', sizes, where + (candies ? '的糖是平均分吗？' : '能平均分给 4 人吗？'),
    candies ? '挨着数完每一堆，再比一比。' : '先看有没有四份，再比每份的根数。',
    !enough ? '这两份一样多，可是只有两个人能领到。' : equal ? '每份都是' + count(sizes[0]) + unit + '。' : '有的多，有的少。',
    where + (enough && equal ? '画钩。' : '留空。'), { labels: sizes.map(n => count(n) + unit) });
}

function biscuits(i: number) {
  if (i === 4) return sets('饼干', many(4, 3), '12 袋饼干，每 3 袋一份', '上排每三袋圈一份。', '上下各两份，正好分完。',
    '分成 4 份。', { columns: 2, labels: numbers(4, '份') });
  return sets('饼干', many(4, 2), '8 袋饼干，每 2 袋一份',
    ['看看第一圈里有几袋。', '第三袋和第四袋，接着圈一份。', '第一份已经圈好了，接着圈。', '手指碰到一整圈才数一次。'][i],
    ['已知每份的袋数。', '这两袋也能圈成一份。', '加上第一份，共四份。', '每份两袋，同样多。'][i],
    ['每份 2 袋。', '已经圈好 2 份。', '1 份再加 3 份，一共 4 份。', '分了 4 份。'][i],
    { first: i === 1 || i === 2 ? 1 : 0, end: i < 2 ? i + 1 : 4, labels: numbers(4, '份') });
}

function packUp(i: number) {
  const stick = i < 2, unit = stick ? '份' : '盒', size = [2, 5, 2, 4, 8][i], n = (stick ? 10 : 16) / size;
  return sets(stick ? '小棒' : '杯子', many(n, size), stick ? '10 根小棒，每 ' + size + ' 根一份' : '16 个杯子，每 ' + size + ' 个装一盒',
    stick ? '左边已经圈好了一份，接着圈。' : i === 2 ? '上下对着的两个装一盒。' : '从上排开始，一盒一盒装。',
    '一共' + count(n) + unit + (i === 4 ? '。每盒装得多，用的盒子就少。' : '，正好分完。'),
    stick ? '能分成 ' + n + ' 份。' : '可以装 ' + n + ' 盒。',
    { columns: i > 2 ? n / 2 : n, vertical: i === 2, first: Number(stick), labels: numbers(n, unit) });
}

function oranges(i: number) {
  if (i === 4) return sets('橘子', many(6, 3), '六盘合起来有几个？', '每盘三个，三个三个地数。',
    '六盘各三个，合起来正好十八个。', product(3, 6) + '（个）', { labels: numbers(6, '', 3) });
  const begin = i ? i - 1 : 0, end = i || 3;
  return deal('橘子', 18, 6, '个', '18 个橘子，平均分成 6 份', '每盘',
    end === 3 ? '最后一轮正好分完。' : '每轮用六个，还剩' + num(18 - 6 * end) + '个。',
    '分了 ' + end + ' 轮，每盘 ' + end + ' 个。', begin, end);
}

function lanterns(i: number) {
  if (i === 2) return sets('灯笼', many(4, 6), '每 6 个灯笼挂一串', '四个还差两个，凑满六个算一串。',
    '每排挂两串。', '一共可以挂 4 串。', { columns: 2, labels: numbers(4, '串') });
  return sets('灯笼', many(6, 4), '每一小组有几个灯笼？', i ? '下排和上排一样多。' : '四个四个地数完上面一排。',
    i ? '每排十二个，两排合起来。' : '上排有三个四。', i ? '12 + 12 = 24（个）' : '上排有 12 个。',
    { columns: 3, labels: numbers(6, '', 4), first: i * 3, end: i ? 6 : 3 });
}

function shoots(i: number) {
  if (i === 3) return readAloud(12, 4);
  if (i === 4) return nameParts(12, 4, [0, 2, 4], ['竹笋总数', '每盘个数', '盘数']);
  const minus = i === 2;
  return sets('竹笋', [4, 4, 4], '12 个竹笋，每 4 个放一盘', ['先圈出一盘。', '每四个一盘，数盘数。', '装好一盘就拿走四个，看看还剩几个。'][i],
    ['装了一盘，还剩八个。', '每盘四个，正好三盘。', '减了三次，正好装完。'][i],
    ['12 − 4 = 8（个）', '一共装 3 盘。', '12 − 4 − 4 − 4 = 0'][i],
    { end: i ? 3 : 1, labels: minus ? ['剩八个', '剩四个', '剩零个'] : numbers(3, '盘') });
}

function plates(i: number) {
  if (i >= 3) return nameParts(15, 3, [(i - 3) * 2], undefined, ['一共十五个竹笋。', '平均分给三个盘。', '每盘五个。'][i - 3]);
  if (i === 1) return sets('竹笋', many(5, 3), '每轮分 3 个，分几轮？', '每分一轮就减三。', '一共减了五次，分了五轮。',
    '15 − 3 − 3 − 3 − 3 − 3 = 0', { labels: ['剩十二', '剩九', '剩六', '剩三', '剩零'] });
  return deal('竹笋', 15, 3, '个', '15 个竹笋平均放进 3 个盘', '每盘', i ? '每盘每轮得一个，五轮每盘五个。' : '三表示盘子数。',
    i ? quotient(15, 3) + '（个）' : '第一轮，每盘 1 个。', 0, i ? 5 : 1);
}

function dots(i: number) {
  if (!i) return sets('圆片', many(12, 1), '三个问题都用到哪个数？', '把这排点从头数到尾。', '每次都重新分这十二个点。', '总数 12 写在除号前。');
  const size = [0, 2, 3, 6][i], n = 12 / size;
  return sets('圆片', many(n, size), '每份 ' + size + ' 个，可以分成几份？', '每' + count(size) + '个圈一份。',
    '十二除以' + num(size) + '等于' + num(n) + '。', ['分成 ' + n + ' 份。', quotient(12, size)], { labels: numbers(n, '份') });
}

function recall(i: number) {
  if (!i) return sets('圆片', [2, 2, 2], '6 ÷ 2 的商数什么？', '每两个点圈一组。', '这个三指组数。', '6 ÷ 2 = 3（组）');
  if (i === 1) return deal('圆片', 6, 2, '个', '6 个点平均放进两盘', '每盘', '这个三指每盘的个数。', '6 ÷ 2 = 3（个）');
  return sets('圆片', many(4, 3), '同一幅图，换一个问题', ['每列三个点，有几个三？', '每三个点圈一列。', '平均分成四列，只看一列。'][i - 2],
    ['四个三合起来，三四十二。', '商四指列数。', '商三指每列有几个。'][i - 2],
    i === 2 ? [product(3, 4), product(4, 3)] : quotient(12, i) + (i === 3 ? '（列）' : '（个）'),
    { vertical: true, end: i === 4 ? 1 : 4, labels: i === 4 ? ['三个'] : numbers(4, '列') });
}

function flowers(i: number) {
  if (i === 1) return deal('花', 10, 2, '枝', flowerPrompts[i], '每瓶', '两瓶同样多，每瓶五枝。', quotient(10, 2) + '（枝）');
  return i ? sets('花', [6, 4], flowerPrompts[i], '先拿走六枝，看看还剩多少。',
    '剩下的插在另一个花瓶里。', '10 − 6 = 4（枝）', { labels: ['六枝', '四枝'] })
    : sets('花', many(4, 5), flowerPrompts[i], '每瓶五枝，四个五合起来。', '四五二十。', product(5, 4) + '（枝）', { labels: numbers(4, '', 5) });
}

export function sharingLessonSteps({ task }: SharingLessonPlan, i: number): LessonFrame[] {
  switch (task) {
    case 'outing':
      if (i === 0) return sets('饼干', many(3, 4), '秋游的饼干可以怎么分？', '每排四袋，一组拿一排。',
        '三排正好分给三个组。', '每组 4 袋。', { columns: 1 });
      if (i === 1) return deal('橘子', 18, 3, '个', '橘子分给三个组，先试一轮', '每组', '三个组都有了，再从第一组接着发。', '一轮发 3 个。', 0, 1);
      return sets('糖', [4, 5], '试一试，怎样看出哪一组多？', '两行的开头对齐，一块对一块。',
        '下排末尾多出一块。', '下排多 1 块。', { columns: 1, labels: ['四块', '五块'] });
    case 'candy': return sweets(i);
    case 'biscuits': return biscuits(i);
    case 'fairCandy': return comparePiles(true, i);
    case 'leaves':
      if (!i) return sets('枫叶', [2, 2], '只看左边第一堆', '上面两片，下面还有几片？', '两排合起来是一份。', '每份 4 片。', { columns: 1, labels: ['两片', '四片'] });
      return sets('枫叶', many(4, 4), i === 1 ? '一共有几份？' : '一共有几片？', i === 1 ? '碰到一整堆才数一次。' : '一堆一堆接着数。',
        i === 1 ? '这里的四数的是堆。' : '四份，每份四片。', i === 1 ? '平均分了 4 份。' : '一共有 16 片。', { labels: i === 1 ? numbers(4, '份') : numbers(4, '', 4) });
    case 'packs': return packUp(i);
    case 'oranges': return oranges(i);
    case 'cucumbers': return comparePiles(false, i);
    case 'corn': return sets('玉米', many(i ? 9 : 7, 2), (i ? 18 : 14) + ' 根玉米，每 2 根一袋',
      i ? '多出四根，可以多装几袋？' : '从第一袋接着往右圈。', i ? '多装两袋，七加二得九。' : '两根一圈，正好装完。',
      i ? '7 + 2 = 9（袋）' : '可以装 7 袋。', { first: i ? 7 : 1, vertical: true, labels: numbers(i ? 9 : 7, '袋') });
    case 'wheels': return !i ? sets('风车', many(4, 3), '一轮用几个风车？', '三份各拿一个，每轮用三个。', '四轮刚好发完。',
      '一轮用 3 个，发了 4 轮。', { labels: numbers(4, '', 3) })
      : deal('风车', 12, 3, '个', '12 个风车，平均分成 3 份', '每份', '每份每轮拿一个。', '每份 4 个。');
    case 'cubes':
      if (i === 2) return deal('方块', 15, 5, '块', '拼成 5 个相同的长方体', '每处', '分完数一处。', '每个长方体用了 3 块。');
      return sets('方块', many(5, 3), '15 个正方体，每 3 个拼一组', i ? '接着拼，看有几组。' : '从左边数三块。', i ? '拼完正好五组。' : '这三块拼成第一个长方体。',
        i ? '可以拼 5 个长方体。' : '每组 3 个正方体。', { end: i ? 5 : 1, labels: numbers(5, '', 3) });
    case 'peaches': return i === 0 ? sets('桃', [3, 3], '6 个桃，每 3 个一盘', '照第一盘接着装。', '最后数盘子。', '可以装 2 盘。', { first: 1, labels: numbers(2, '盘') })
      : deal('桃', i === 1 ? 6 : 12, i === 1 ? 2 : 4, '个', i === 1 ? '把 6 个桃平均装进 2 个盘' : '小明可以怎样分这 12 个桃？', '每盘',
        i === 1 ? '三轮分完，数其中一盘。' : '也可以每三个装一盘。', i === 1 ? '每盘 3 个。' : '4 盘，每盘 3 个。');
    case 'lanterns': return lanterns(i);
    case 'counters': {
      const each = [2, 6, 3][i], groups = 18 / each;
      return sets('圆片', many(groups, each), '试着把 18 个圆片平均分', ['每两个圈一份。', '横着一排算一份。', '竖着一列算一份。'][i],
        '每份都是' + count(each) + '个，正好分完。', '每份 ' + each + ' 个，一共 ' + groups + ' 份。',
        { columns: [3, 1, 6][i], vertical: i === 2, labels: numbers(groups, '份') });
    }
    case 'shoots': return shoots(i);
    case 'dots': return dots(i);
    case 'read': return readAloud([8, 15, 18, 36][i], [4, 5, 3, 6][i]);
    case 'plates': return plates(i);
    case 'fish': return i === 0 ? deal('小鱼', 15, 5, '条', '15 条鱼平均分进 5 个缸', '每缸', '三轮分完。', '每缸 3 条。')
      : sets('小鱼', many(5, 3), '15 ÷ 5 的商表示什么？', '数一数一个缸里的鱼。', '十五除以五等于三。', quotient(15, 5), { end: 1, labels: ['三条'] });
    case 'terms': return nameParts([12, 10, 15, 24][i], [4, 5, 3, 6][i], [[0, 2, 4], [4, 2, 0], [2, 0, 4], [4, 2, 0]][i]);
    case 'stools': return sets('凳子', many(3, 5), i ? '3 人平均搬这些凳子' : '先数一排，再数几排', i ? '一人搬一排。' : '每排五个，接着数。',
      i ? '十五除以三，每人五个。' : '三排一共有十五个。', i ? quotient(15, 3) : '共有 15 个凳子。', { columns: 1, labels: i ? numbers(3, '人') : numbers(3, '', 5) });
    case 'carrots': return sets('胡萝卜', many(6, 5), ['一共有多少根？', '每 5 根一捆，有几捆？', '平均分成 6 捆，每捆几根？'][i],
      ['一捆五根，按捆数。', '三十根，每五根圈一捆。', '已知六捆，看其中一捆。'][i],
      ['五乘六，合起来三十根。', '三十除以五，这个六表示捆数。', '三十除以六，商是每捆的根数。'][i],
      [product(5, 6) + '（根）', quotient(30, 5) + '（捆）', quotient(30, 6) + '（根）'][i],
      { end: i === 2 ? 1 : 6, labels: i === 1 ? numbers(6, '捆') : numbers(6, '', 5) });
    case 'divideDots': return sets('圆片', i ? many(3, 6) : [5, 5], '自己选一种分法', i ? '右图，试着分成三份。' : '左图，试着每五个一份。',
      i ? '三份，每份六个。' : '每份五个，可以分两份。', i ? quotient(18, 3) : quotient(10, 5), { columns: 1, labels: numbers(i ? 3 : 2, '份') });
    case 'draw': return i ? deal('圆片', 18, 6, '个', '18 ÷ 6 = 3，先画 6 个框', '每框', '六表示份数。', '每框有 3 个点。')
      : sets('圆片', many(3, 6), '18 ÷ 6 = 3，先画 18 个点', '每六个圈一份。', '六表示每份的个数。', '一共 3 份。', { columns: 1 });
    case 'sign': return i ? sets('糖', [2, 2, 2], '6 块糖平均分成 3 份', '三个圈里都有几块糖？', '除号上的点数不会随份数变。', quotient(6, 3) + '（块）', { labels: ['两块', '两块', '两块'] })
      : writeSign();
    case 'monkeys':
      if (i === 1) return sets('桃', many(4, 3), '12 个桃，每只小猴 3 个', '三个圈一份，数一数够几只小猴。', '三四十二，可以分给四只。', quotient(12, 3) + '（只）', { labels: numbers(4, '只') });
      return fillCard('monkeys', i);
    case 'balloons': return i ? fillCard('balloons', i) : deal('气球', 6, 3, '个', '6 个气球平均分给 3 人', '每人', '两轮刚好分完。', '每人 2 个。');
    case 'recall': return recall(i);
    case 'map': return numberMap(i);
    case 'fruit': case 'bones': return connection(task, i);
    case 'translate':
      if (i === 1) return fillCard(task, i);
      return sets(i ? '圆片' : '三角形', i ? many(5, 5) : many(6, 2), translatePrompts[i], i ? '每五个圈一组。' : '每两个圈一份。',
        i ? '二十五里有五个五。' : '圈了六次，能分六份。', i ? quotient(25, 5) + '（个）' : quotient(12, 2) + '（份）');
    case 'operators': case 'covered': return fillCard(task, i);
    case 'rabbits': return i ? fillCard('rabbits', i)
      : sets('兔子', many(6, 5), '30 只兔子，每笼 5 只', '一笼一笼接着数。', '数了六次，需要六个笼子。', '需要 6 个笼子。', { labels: numbers(6, '', 5) });
    case 'flowers': return flowers(i);
    case 'stories': return sets('桃', many(4, 3), '选一句口诀编故事，例如三四十二', i ? '十二个桃，每盘放三个，要几盘？' : '四盘桃，每盘三个，一共几个？',
      i ? '也能问平均放进四盘，每盘几个。' : '四个三合起来是十二。', i ? [quotient(12, 3), quotient(12, 4)] : product(3, 4),
      { labels: i ? numbers(4, '盘') : numbers(4, '', 3) });
    case 'journal': return sets('饼干', [4, 4, 4], i ? '你在哪儿用过乘法口诀？' : '说一件你记住的小事',
      i ? '比如十二袋饼干平均分给三个人。' : '我学会了检查大家分得是否一样多。', i ? '想到三四十二，每人四袋。' : '同样多，才是平均分。',
      i ? '我的例子 ' + quotient(12, 3) + '（袋）' : '我记得有一次……', { labels: ['四袋', '四袋', '四袋'] });
  }
}
