/**
 * 平均分、用小棒代替实物和包子图。第 34 页先体会每份一样多，第 42 页才借图解释商。
 * 坐标和分物顺序给舞台共用，同一轮的物品在一次手势里各去一份。
 */
import { count, drag, multiplicationFact, num, product, quotient, story, swipe, tap, type Point } from './book-lesson-story.ts';

export type SharingPicture =
  | { kind: 'deal'; item: 'yogurt' | 'honey'; total: number; parts: number; intro: boolean }
  | { kind: 'sticks'; total: number; parts: number; intro: boolean }
  | { kind: 'baskets'; each: number; groups: number; mode: 'all' | 'groups' | 'each' };

export function dealLayout(total: number, parts: number) {
  const each = total / parts, pitch = 732 / parts, spacing = 706 / total;
  const source = (i: number): Point => [400 + (i - (total - 1) / 2) * spacing, 68];
  const tray = (i: number) => 400 + (i - (parts - 1) / 2) * pitch;
  const slot = (i: number): Point => [
    tray(i % parts) + (Math.floor(i / parts) - (each - 1) / 2) * ((pitch - 32) / each), 228,
  ];
  return { each, pitch, spacing, source, tray, slot };
}

export function distribute(item: 'yogurt' | 'honey' | 'banana', total: number, parts: number, intro: boolean) {
  if (item === 'banana') return sticks(total, parts, intro);
  const honey = item === 'honey', unit = honey ? '罐' : '盒', receiver = honey ? '每只小熊' : '每盘';
  const { frames, add, show } = story(honey ? '把蜂蜜平均分给 ' + parts + ' 只小熊' : total + ' 盒酸奶，平均分成 ' + parts + ' 份',
    { kind: 'deal', item, total, parts, intro });
  const { source, slot, each } = dealLayout(total, parts);
  if (intro) add('count', honey ? '数一数，有几罐蜂蜜？' : '先数一数这些酸奶',
    (honey ? '把蜂蜜排成一行，' : '先') + (count(parts) + unit).repeat(2) + '地数。',
    swipe(source(0), source(total - 1)));
  for (let i = 0; i < each; i++) {
    // 从本轮最靠近目标的物品起手，其他物品同步进入各自的盘子。
    const piece = i * parts + Math.floor(i * parts / each);
    const prompt = i === 0 ? '一共' + num(total) + unit + '，' + receiver + '先分一' + unit + '。'
      : i === each - 1 ? '还剩' + count(parts) + unit + '，正好再分一轮。'
      : receiver + '都有' + count(i) + unit + '了，再分一轮。';
    add('move', i ? receiver + '已有 ' + i + ' ' + unit : '每轮分 ' + parts + ' ' + unit,
      prompt, drag(source(piece), slot(piece)));
  }
  show('全分完了，每份一样多', '分了' + num(each) + '轮，' + receiver + '都分到' + count(each) + unit + '。',
    (honey ? '每只小熊能分到 ' : '每份 ') + each + (honey ? ' 罐蜂蜜。' : ' 盒。'));
  return frames;
}

export function stickPlace(i: number, row: number, columns: number): Point {
  return [400 + (i - (columns - 1) / 2) * (690 / columns), 96 + row * 142];
}

function sticks(total: number, parts: number, intro: boolean) {
  const columns = total / 2, each = total / parts;
  const { frames, add, show } = story('把香蕉平均分给 ' + parts + ' 只小猴', { kind: 'sticks', total, parts, intro });
  const across = (row: number) => swipe(stickPlace(0, row, columns), stickPlace(columns - 1, row, columns));
  if (intro) {
    add('count', '1 根小棒代表 1 根香蕉', '先摆上排，每根香蕉换成一根小棒。', across(0));
    add('count', '上排 ' + columns + ' 根', '上排有' + num(columns) + '根，下排也一样多。', across(1));
  }
  // 两只猴各拿一排，三只猴各拿上下两小段，六只猴各拿一小段。
  const two = parts === 2, paired = parts === 3;
  const segment = paired ? each / 2 : each;
  add('group', total + ' 根小棒，分给 ' + parts + ' 只小猴',
    '两排一共' + num(total) + '根。' + (two ? '第一只小猴拿走上面一排。' :
      paired ? '上排先分成三份，每只小猴各拿一份。' : '先把上排分给三只小猴。'), across(0));
  add('group', two ? '一只小猴分一排' : '上排每份 ' + segment + ' 根',
    two ? '下面这排，给第二只小猴。' : paired ? '下排也分成三份，每只小猴再拿一份。'
      : '下面一排，照样分给另外三只小猴。', across(1));
  const why = two ? '每只分到一整排' : paired ? '上下两份合起来，' + segment + ' + ' + segment + ' = ' + each : '每只分到一小段';
  show(why, (paired ? '上面' + count(segment) + '根，下面' + count(segment) + '根，合起来' + num(each) + '根。' : '') +
    count(parts) + '只小猴，每只分到' + num(each) + '根香蕉。', '每只小猴分到 ' + each + ' 根。');
  return frames;
}

// 笼屉总讲先写屉数再写每屉个数，单问只写这一道。画面与帮助记录共用揭晓时间。
export const basketReveal = (all: boolean, per: boolean) => all ? per ? 4 : 3 : 2;
export const basketX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * (756 / groups);
export const basketSlot = (per: boolean, all = true): Point => [all ? per ? 657 : 293 : 475, 252];
export function baskets(each: number, groups: number, index: number) {
  const total = groups * each, all = index === 0, byCount = index === 2;
  const x = basketX(0, groups), across = swipe([x, 106], [basketX(groups - 1, groups), 106]);
  const { frames, add, show } = story(all ? '看包子图，想一想能列哪些算式' : byCount
    ? total + ' 个包子，平均放进 ' + groups + ' 屉' : total + ' 个包子，每屉放 ' + each + ' 个',
    { kind: 'baskets', each, groups, mode: all ? 'all' : byCount ? 'each' : 'groups' });
  const per = '每屉 ' + each + ' 个', many = '一共 ' + groups + ' 屉';
  const a = quotient(total, each), b = quotient(total, groups);
  const whyA = num(total) + '除以' + num(each) + '得' + num(groups) + '，商是笼屉的个数。';
  const whyB = num(total) + '除以' + num(groups) + '得' + num(each) + '，商是每屉的包子数。';
  if (byCount) {
    add('group', '先找到这 ' + groups + ' 屉', num(total) + '个包子，平均放进' + num(groups) + '屉。', across);
    add('count', '每屉一样多，看其中一屉', '数一数第一屉里有几个包子。', tap(x, 106));
  } else {
    add('count', '先看第一屉', '先数一屉有几个包子。', tap(x, 106));
    add('group', per, '每屉' + num(each) + '个，看看一共有几屉。', across);
  }
  if (all) {
    add('result', groups + ' 个 ' + each + '，一共 ' + total + ' 个',
      num(each) + '乘' + num(groups) + '等于' + num(total) + '。知道总数和每屉的个数，就能求有几屉。', tap(...basketSlot(false)));
    add('result', many + '。换个问题，求每屉几个', whyA + '现在求每屉的个数。', tap(...basketSlot(true)));
    show(multiplicationFact(each, groups) + '，商的意思不同', whyB + '两道题都用' + multiplicationFact(each, groups) + '。',
      product(each, groups), a + '（屉）', b + '（个）');
  } else show(byCount ? per : many, byCount ? whyB : whyA, byCount ? b + '（个）' : a + '（屉）');
  return frames;
}
