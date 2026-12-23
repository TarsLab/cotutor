/**
 * 两问应用题的跟学、量的关系和答句。主讲与反查用 fields 区分哪一问，不把重复入口算成新一问。
 * 舞台按同一套坐标排实物、放指尖。独立作答只印答句的字，交卷时由家庭服务另核算式。
 */
import type { WordPlan } from './book-activity.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import { count, drag, multiplicationFact, num, story, swipe, tap } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

type Given = Pick<WordPlan, 'model' | 'numbers'>;
export type WordPicture = Given & { kind: 'word'; second: boolean };

export const wordX = (n: number, i: number) => 400 + (i - (n - 1) / 2) * 700 / n;
export const boxPenX = (boxes: number, each: number, i: number) =>
  wordX(boxes, 0) + (i - (each - 1) / 2) * 530 / boxes / each;
export const penRow = (rounds: number, i: number) => 113 - i * 88 / rounds;
export const trayRow = (rounds: number, i: number) => 258 - i * 88 / rounds;
export const capY = (rows: number, i: number) => 174 + (i - (rows - 1) / 2) * 286 / rows;
export const capX = (each: number, i: number) => 400 + (i - (each - 1) / 2) * Math.min(68, 560 / each);
export const priceWidth = (price: number, more: number) => 538 * price / (price + more);

function calculation(label: string, unit: string, a: number, op: '×' | '÷' | '+', b: number) {
  const result = op === '×' ? a * b : op === '÷' ? a / b : a + b;
  return { label, unit, result, formula: a + ' ' + op + ' ' + b + ' = ' + result };
}

export function wordWork({ model, numbers: [a, b, c] }: Given) {
  switch (model) {
    case 'pencils': return [calculation('一共有', '支', a, '×', b), calculation('每人分到', '支', a * b, '÷', c)];
    case 'caps': return [calculation('可以做', '条', a, '÷', b), calculation('每条用', '个', a, '÷', c)];
    case 'prices': return [calculation('一支铅笔', '元', a, '÷', b), calculation('一支中性笔', '元', a / b, '+', c)];
    case 'pots': return [calculation('要摆', '个图案', a, '÷', b), calculation('最后用了', '盆', c, '×', a / b)];
  }
}

function lesson(picture: WordPicture, title: string) {
  const { frames, add, show } = story(title, picture);
  function finish(caption: string, speech: string) {
    const rows = wordWork(picture).slice(0, picture.second ? 2 : 1);
    show(caption, speech, ...rows.map(r => r.formula + '（' + r.unit[0] + '）'),
      '答：' + rows.map(r => r.label + ' ' + r.result + ' ' + r.unit).join('，') + '。');
  }
  return { frames, add, finish };
}

const spoken = (n: number) => Array.from({ length: n }, (_, i) => num(i + 1));

function pencils(p: WordPicture) {
  const [each, boxes, children] = p.numbers, total = each * boxes, rounds = total / children;
  const { frames, add, finish } = lesson(p, p.second ? '把这 ' + total + ' 支铅笔平均分给 ' + children + ' 名同学'
    : '一盒有 ' + each + ' 支铅笔，' + boxes + ' 盒有多少支？');
  if (!p.second) {
    add('count', '先数一盒里的铅笔', '沿着第一盒，数一数有几支。', swipe([boxPenX(boxes, each, 0), 143], [boxPenX(boxes, each, each - 1), 143]));
    frames[0].counts = spoken(each);
    add('group', '每盒 ' + each + ' 支，再数有几盒', '每盒都有' + count(each) + '支。把这些盒子合起来。',
      swipe([wordX(boxes, 0), 143], [wordX(boxes, boxes - 1), 143]));
    finish(boxes + ' 个 ' + each + ' 合起来就是总数',
      multiplicationFact(each, boxes) + '。' + num(each) + '乘' + num(boxes) + '等于' + num(total) + '，一共有' + num(total) + '支。');
  } else {
    for (let i = 0; i < rounds; i++) {
      const x = wordX(children, Math.floor(children / 2));
      add('move', '第 ' + (i + 1) + ' 轮，每人分 1 支',
        i ? '每人已有' + count(i) + '支，再分一轮。' : '每名同学一个笔盒。先给每人分一支。',
        drag([x, penRow(rounds, i)], [x, trayRow(rounds, i)]));
    }
    finish('每人分得一样多，正好分完',
      num(total) + '除以' + num(children) + '等于' + num(rounds) + '。每人分到' + count(rounds) + '支。');
  }
  return frames;
}

function caps(p: WordPicture) {
  const [total, size, worms] = p.numbers, rows = p.second ? worms : total / size, each = total / rows;
  const { frames, add, finish } = lesson(p, p.second ? '还是 ' + total + ' 个瓶盖，改做 ' + rows + ' 条一样的毛毛虫'
    : total + ' 个瓶盖，每 ' + each + ' 个做一条毛毛虫');
  const across = swipe([capX(each, 0), capY(rows, 0)], [capX(each, each - 1), capY(rows, 0)]);
  const down = swipe([capX(each, 0), capY(rows, 0)], [capX(each, 0), capY(rows, rows - 1)]);
  if (!p.second) {
    add('count', '头也算一个瓶盖', '从头数到尾，做一条要用几个瓶盖。', across);
    add('group', '每 ' + each + ' 个一条，一条条数', '每一排做一条，数数能做几条。', down);
    finish('已知每条用几个，求条数', num(total) + '除以' + num(each) + '等于' + num(rows) + '。可以做' + count(rows) + '条。');
  } else {
    add('group', '先给每条分一个瓶盖做头', '这次知道条数。先给每条毛毛虫一个头。', down);
    add('count', '每条一样长，数一条用了几个', '轮流添上瓶盖，全部用完。看第一条，从头开始数。', across);
    finish('已知条数，求每条用几个', num(total) + '除以' + num(rows) + '等于' + num(each) + '。每条用' + count(each) + '个瓶盖。');
  }
  frames[0].counts = spoken(p.second ? rows : each);
  frames[1].counts = spoken(p.second ? each : rows);
  return frames;
}

function prices(p: WordPicture) {
  const [money, pens, more] = p.numbers, price = money / pens;
  const { frames, add, finish } = lesson(p, p.second ? '一支中性笔比一支铅笔贵 ' + more + ' 元'
    : money + ' 元可以买 ' + pens + ' 支同样的铅笔');
  if (!p.second) {
    add('group', '每支一样贵，平均分这笔钱', '每支铅笔一样贵。沿着铅笔，把' + num(money) + '元平均分。',
      swipe([wordX(pens, 0), 115], [wordX(pens, pens - 1), 115]));
    add('count', '一份就是一支铅笔的价钱', '只看其中的一支。', tap(wordX(pens, 0), 214));
    finish('总价除以支数，得到一支的价钱', num(money) + '除以' + num(pens) + '等于' + num(price) + '。每支铅笔' + count(price) + '元。');
  } else {
    const x = 192 + priceWidth(price, more) / 2;
    add('move', '先放和铅笔一样多的钱', '一支铅笔' + count(price) + '元。先给中性笔放上同样多的钱。', drag([x, 80], [x, 211]));
    add('count', '再添上贵的 ' + more + ' 元', '贵' + count(more) + '元，就要再多付' + count(more) + '元。', tap(x + 269, 211));
    finish('铅笔的价钱加上多付的钱', num(price) + '加' + num(more) + '等于' + num(price + more) + '。一支中性笔' + count(price + more) + '元。');
  }
  return frames;
}

function pots(p: WordPicture) {
  const [total, before, after] = p.numbers, groups = total / before, saved = before - after;
  const { frames, add, finish } = lesson(p, p.second ? '仍摆 ' + groups + ' 个图案，改成每个 ' + after + ' 盆'
    : '原来 ' + total + ' 盆花，每 ' + before + ' 盆摆一个图案');
  const first = wordX(groups, 0);
  add('count', p.second ? '一个图案少用 ' + saved + ' 盆' : '先看一个图案',
    p.second ? '先从第一个图案里拿掉' + count(saved) + '盆。' : '看这一组。' + count(before) + '盆花摆成一个图案。', tap(first, 156));
  add('group', p.second ? '每个图案都少用 ' + saved + ' 盆' : '每组一样多，数一数有几组',
    p.second ? '照这样，每个图案都只用' + count(after) + '盆。图案的个数没变。' : '把每组看成一个图案，从左往右数。',
    swipe([first, 156], [wordX(groups, groups - 1), 156]));
  if (p.second) {
    finish('图案的个数没变，每个图案用的花少了',
      num(after) + '乘' + num(groups) + '等于' + num(groups * after) + '。也可以从原计划的' + num(total) + '盆里减去少用的' + num(groups * saved) + '盆。');
  } else {
    frames[1].counts = spoken(groups);
    finish('先求要摆的图案个数', num(total) + '除以' + num(before) + '等于' + num(groups) + '。要摆' + count(groups) + '个图案。');
  }
  return frames;
}

export function wordSteps({ model, numbers, fields }: WordPlan, i: number): LessonFrame[] {
  return { pencils, caps, prices, pots }[model]({ kind: 'word', model, numbers, second: fields[i][0] === 1 });
}

// 两个瓶盖问题各自从同一批瓶盖出发，第二问不借用第一问的条数。
export function wordReveal(p: WordPlan, part: PagePart, step: number) {
  const i = p.starts.indexOf(part.start), second = p.fields[i][0] === 1;
  const ids = p.groups[0].map(id => p.page + '.' + id);
  if (step >= wordSteps(p, i).length - 1) return second ? ids : part.cells;
  return second && p.model !== 'caps' ? [ids[2]] : [];
}
