/**
 * 旧包的两问应用题能更换数量，回看时按题面还原分句。
 * 数词随手势长度变化，示范复用答卷上的算式与单位。
 */
import type { LegacyWords } from './book-lesson-layout.ts';
import { count, multiplicationFact, num } from './book-lesson-story.ts';
import type { WordPicture, wordLayoutSteps, wordWork } from './book-word-steps.ts';

function script(title: string) {
  const frames: LegacyWords['frames'] = [];
  const line = (caption: string, speech: string) => frames.push({ caption, speech });
  return { title, frames, line };
}

function pencils(p: WordPicture) {
  const [each, boxes, children] = p.numbers, total = each * boxes, rounds = total / children;
  const words = script(p.second ? '把这 ' + total + ' 支铅笔平均分给 ' + children + ' 名同学'
    : '一盒有 ' + each + ' 支铅笔，' + boxes + ' 盒有多少支？');
  if (!p.second) {
    words.line('先数一盒里的铅笔', '沿着第一盒，数一数有几支。');
    words.line('每盒 ' + each + ' 支，再数有几盒', '每盒都有' + count(each) + '支。把这些盒子合起来。');
    words.line(boxes + ' 个 ' + each + ' 合起来就是总数',
      multiplicationFact(each, boxes) + '。' + num(each) + '乘' + num(boxes) + '等于' + num(total) + '，一共有' + num(total) + '支。');
  } else {
    for (let i = 0; i < rounds; i++) {
      words.line('第 ' + (i + 1) + ' 轮，每人分 1 支', i ? '每人已有' + count(i) + '支，再分一轮。' : '每名同学一个笔盒。先给每人分一支。');
    }
    words.line('每人分得一样多，正好分完',
      num(total) + '除以' + num(children) + '等于' + num(rounds) + '。每人分到' + count(rounds) + '支。');
  }
  return words;
}

function caps(p: WordPicture) {
  const [total, size, worms] = p.numbers, rows = p.second ? worms : total / size, each = total / rows;
  const words = script(p.second ? '还是 ' + total + ' 个瓶盖，改做 ' + rows + ' 条一样的毛毛虫'
    : total + ' 个瓶盖，每 ' + each + ' 个做一条毛毛虫');
  if (!p.second) {
    words.line('头也算一个瓶盖', '从头数到尾，做一条要用几个瓶盖。');
    words.line('每 ' + each + ' 个一条，一条条数', '每一排做一条，数数能做几条。');
    words.line('已知每条用几个，求条数', num(total) + '除以' + num(each) + '等于' + num(rows) + '。可以做' + count(rows) + '条。');
  } else {
    words.line('先给每条分一个瓶盖做头', '这次知道条数。先给每条毛毛虫一个头。');
    words.line('每条一样长，数一条用了几个', '轮流添上瓶盖，全部用完。看第一条，从头开始数。');
    words.line('已知条数，求每条用几个', num(total) + '除以' + num(rows) + '等于' + num(each) + '。每条用' + count(each) + '个瓶盖。');
  }
  return words;
}

function prices(p: WordPicture) {
  const [money, pens, more] = p.numbers, price = money / pens;
  const words = script(p.second ? '一支中性笔比一支铅笔贵 ' + more + ' 元'
    : money + ' 元可以买 ' + pens + ' 支同样的铅笔');
  if (!p.second) {
    words.line('每支一样贵，平均分这笔钱', '每支铅笔一样贵。沿着铅笔，把' + num(money) + '元平均分。');
    words.line('一份就是一支铅笔的价钱', '只看其中的一支。');
    words.line('总价除以支数，得到一支的价钱', num(money) + '除以' + num(pens) + '等于' + num(price) + '。每支铅笔' + count(price) + '元。');
  } else {
    words.line('先放和铅笔一样多的钱', '一支铅笔' + count(price) + '元。先给中性笔放上同样多的钱。');
    words.line('再添上贵的 ' + more + ' 元', '贵' + count(more) + '元，就要再多付' + count(more) + '元。');
    words.line('铅笔的价钱加上多付的钱', num(price) + '加' + num(more) + '等于' + num(price + more) + '。一支中性笔' + count(price + more) + '元。');
  }
  return words;
}

function pots(p: WordPicture) {
  const [total, before, after] = p.numbers, groups = total / before, saved = before - after;
  const words = script(p.second ? '仍摆 ' + groups + ' 个图案，改成每个 ' + after + ' 盆'
    : '原来 ' + total + ' 盆花，每 ' + before + ' 盆摆一个图案');
  words.line(p.second ? '一个图案少用 ' + saved + ' 盆' : '先看一个图案',
    p.second ? '先从第一个图案里拿掉' + count(saved) + '盆。' : '看这一组。' + count(before) + '盆花摆成一个图案。');
  words.line(p.second ? '每个图案都少用 ' + saved + ' 盆' : '每组一样多，数一数有几组',
    p.second ? '照这样，每个图案都只用' + count(after) + '盆。图案的个数没变。' : '把每组看成一个图案，从左往右数。');
  if (p.second) {
    words.line('图案的个数没变，每个图案用的花少了',
      num(after) + '乘' + num(groups) + '等于' + num(groups * after) + '。也可以从原计划的' + num(total) + '盆里减去少用的' + num(groups * saved) + '盆。');
  } else {
    words.line('先求要摆的图案个数', num(total) + '除以' + num(before) + '等于' + num(groups) + '。要摆' + count(groups) + '个图案。');
  }
  return words;
}

export function legacyWordScript({ picture, frames }: ReturnType<typeof wordLayoutSteps>, work: ReturnType<typeof wordWork>): LegacyWords {
  const words = { pencils, caps, prices, pots }[picture.model](picture);
  for (const [i, { counts }] of frames.entries()) {
    if (counts) words.frames[i].counts = Array.from({ length: counts }, (_, j) => num(j + 1));
  }
  const rows = work.slice(0, picture.second ? 2 : 1);
  words.frames.at(-1)!.demo = [
    ...rows.map(r => r.formula + '（' + r.unit[0] + '）'),
    '答：' + rows.map(r => r.label + ' ' + r.result + ' ' + r.unit).join('，') + '。',
  ];
  return words;
}
