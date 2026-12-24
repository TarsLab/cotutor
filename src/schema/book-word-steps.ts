/**
 * 两问应用题的跟学、量的关系和答句。主讲与反查用 fields 区分哪一问，不把重复入口算成新一问。
 * 舞台按同一套坐标排实物、放指尖。独立作答只印答句的字，交卷时由家庭服务另核算式。
 */
import type { GuideActivity } from './book-activity-source.ts';
import type { WordPlan } from './book-activity.ts';
import { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

type Source = Extract<GuideActivity, { layout: 'word' }>;
type Given = Pick<Source, 'model' | 'numbers'> & { material: NonNullable<Source['material']> };
export type WordPicture = Given & { kind: 'word'; second: boolean };

export const wordX = (n: number, i: number) => 400 + (i - (n - 1) / 2) * 700 / n;
export const boxPenX = (boxes: number, each: number, i: number) =>
  wordX(boxes, 0) + (i - (each - 1) / 2) * 530 / boxes / each;
export const penRow = (rounds: number, i: number) => 113 - i * 88 / rounds;
export const trayRow = (rounds: number, i: number) => 258 - i * 88 / rounds;
export const capY = (rows: number, i: number) => 174 + (i - (rows - 1) / 2) * 286 / rows;
export const capX = (each: number, i: number) => 400 + (i - (each - 1) / 2) * Math.min(68, 560 / each);
export const priceWidth = (price: number, more: number) => 538 * price / (price + more);

export function wordWork({ model, numbers: [a, b, c], material: m }: Given) {
  function calculation(i: number, units: string[], x: number, op: '×' | '÷' | '+', y: number, unit = units[0]) {
    const result = op === '×' ? x * y : op === '÷' ? x / y : x + y;
    return { label: m.labels[i], unit, units, result, formula: x + ' ' + op + ' ' + y + ' = ' + result };
  }
  switch (model) {
    case 'pencils': return [calculation(0, m.units, a, '×', b), calculation(1, m.units, a * b, '÷', c)];
    case 'caps': return [calculation(0, [m.targetUnit], a, '÷', b), calculation(1, m.units, a, '÷', c)];
    case 'prices': return [calculation(0, ['元'], a, '÷', b), calculation(1, ['元'], a / b, '+', c)];
    case 'pots': {
      const full = m.targetUnit + m.target;
      return [calculation(0, [m.targetUnit, full], a, '÷', b, full), calculation(1, m.units, c, '×', a / b)];
    }
  }
}

type Add = ReturnType<typeof layout>['add'];

function pencils({ numbers: [each, boxes, children], second }: WordPicture, add: Add) {
  if (!second) {
    add('count', swipe([boxPenX(boxes, each, 0), 143], [boxPenX(boxes, each, each - 1), 143]), each);
    add('group', swipe([wordX(boxes, 0), 143], [wordX(boxes, boxes - 1), 143]));
  } else {
    const rounds = each * boxes / children;
    const x = wordX(children, Math.floor(children / 2));
    for (let i = 0; i < rounds; i++) add('move', drag([x, penRow(rounds, i)], [x, trayRow(rounds, i)]));
  }
}

function caps({ numbers: [total, size, worms], second }: WordPicture, add: Add) {
  const rows = second ? worms : total / size, each = total / rows;
  const across = swipe([capX(each, 0), capY(rows, 0)], [capX(each, each - 1), capY(rows, 0)]);
  const down = swipe([capX(each, 0), capY(rows, 0)], [capX(each, 0), capY(rows, rows - 1)]);
  if (!second) {
    add('count', across, each);
    add('group', down, rows);
  } else {
    add('group', down, rows);
    add('count', across, each);
  }
}

function prices({ numbers: [money, pens, more], second }: WordPicture, add: Add) {
  if (!second) {
    add('group', swipe([wordX(pens, 0), 115], [wordX(pens, pens - 1), 115]));
    add('count', tap(wordX(pens, 0), 214));
  } else {
    const x = 192 + priceWidth(money / pens, more) / 2;
    add('move', drag([x, 80], [x, 211]));
    add('count', tap(x + 269, 211));
  }
}

function pots({ numbers: [total, before], second }: WordPicture, add: Add) {
  const groups = total / before, first = wordX(groups, 0);
  add('count', tap(first, 156));
  add('group', swipe([first, 156], [wordX(groups, groups - 1), 156]), second ? undefined : groups);
}

const actions = { pencils, caps, prices, pots };
export function wordLayoutSteps({ model, numbers, fields, material }: WordPlan, i: number) {
  const picture: WordPicture = { kind: 'word', model, numbers, material, second: fields[i][0] === 1 };
  const { frames, add, show } = layout(picture);
  actions[model](picture, add);
  show(picture.second ? 3 : 2);
  return { picture, frames };
}

// 两个瓶盖问题各自从同一批瓶盖出发，第二问不借用第一问的条数。
export function wordReveal(p: WordPlan, part: PagePart, step: number) {
  const { picture: { second }, frames } = wordLayoutSteps(p, p.starts.indexOf(part.start));
  const ids = p.groups[0].map(id => p.page + '.' + id);
  if (step >= frames.length - 1) return second ? ids : part.cells;
  return second && p.model !== 'caps' ? [ids[2]] : [];
}
