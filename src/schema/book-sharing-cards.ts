/**
 * 读除法、找被除数和配对共用的算式卡。每个数的位置来自算式本身。
 * 连线从正在问的一端出发，未选中的两道水果算式只解释含义，不画配对线。
 */
import { operatorFor } from './book-arithmetic.ts';
import { coveredNumber, fruitExtras, sharingBoard, type MatchMaterial } from './book-sharing-material.ts';
import type { SharingMaterial } from './book-sharing-source.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import { sharingLayouts } from './book-sharing-tasks.ts';
import { drag, num, product, quotient, swipe, tap, type Point } from './book-lesson-story.ts';

export type SharingCard =
  | { display: 'formula'; line: string[]; labels: string[]; order: number[]; read: boolean }
  | { display: 'blank'; line: string[]; at: number; answer: string; clue: string; operator: boolean; flower: boolean }
  | { display: 'join'; left: string; right: string }
  | { display: 'match'; fruit: boolean; material: MatchMaterial; skip: boolean; row: number; column: number; reverse: boolean }
  | { display: 'sign' };

export const termAt = (i: number): Point => [160 + i * 120, 115];
export const marks = ['+', '−', '×', '÷'];
export const markAt = (i: number): Point => [175 + i * 150, 266];
const parts = (s: string) => s.split(/([=+−×÷□])/).filter(Boolean);
const terms = ['被除数', '除数', '商'];

export function readAloud(a: number, b: number) {
  const line = quotient(a, b).split(' '), labels = [num(a), '除以', num(b), '等于', num(a / b)];
  const plan = layout({ kind: 'sharingLesson', display: 'formula', line, labels, order: [0, 1, 2, 3, 4], read: true });
  plan.add('swipe', swipe(termAt(0), termAt(4)), labels.length);
  plan.show();
  return plan;
}

export function nameParts(a: number, b: number, order: number[], names = terms) {
  const line = quotient(a, b).split(' ');
  const labels = [names[0], '', names[1], '', names[2]];
  const plan = layout({ kind: 'sharingLesson', display: 'formula', line, labels, order, read: false });
  for (const i of order) plan.add('ready', tap(...termAt(i)));
  plan.show();
  return plan;
}

export function writeSign() {
  const plan = layout({ kind: 'sharingLesson', display: 'sign' });
  plan.add('swipe', swipe([275, 170], [525, 170]));
  plan.add('ready', tap(400, 69));
  plan.add('ready', tap(400, 271));
  plan.show();
  return plan;
}

export function operatorCard(row: [number, number, number]): LessonLayout {
  const [a, b, result] = row, op = operatorFor(row);
  const line = [String(a), op, String(b), '=', String(result)];
  const picture = { kind: 'sharingLesson', display: 'blank', line, at: 1, answer: op,
    clue: '', operator: true, flower: false } as const;
  const plan = layout(picture);
  plan.add('ready', tap(...termAt(4)));
  plan.add('move', drag(markAt(marks.indexOf(op)), termAt(1)));
  plan.show();
  return { ...plan, pictureFor: lines => ({ ...picture, clue: lines[0].speech }) };
}

export function fillCard(masked: string, flower = false) {
  const answer = String(coveredNumber(masked));
  const line = parts(masked), at = line.indexOf('□');
  line[at] = answer;
  const [a, , b, , c] = line;
  const division = line[1] === '÷';
  const clue = division ? [b, '×', c, '=', a] : [a, '×', b, '=', c];
  const slot = division ? [4, -1, 0, -1, 2][at] : at;
  clue[slot] = '□';
  const plan = layout({ kind: 'sharingLesson', display: 'blank', line, at, answer,
    clue: clue.join(' '), operator: false, flower });
  plan.add('ready', tap(...termAt(at)));
  plan.add('fact', swipe([230, 266], [570, 266]));
  plan.show();
  return plan;
}

export function numberMap(m: SharingMaterial['map'], i: number) {
  const [x, y] = m.sum, [a, n] = m.product, [t, d] = m.division, [u, v] = m.inverse, [r, s] = m.example;
  const add = (a: number, b: number) => [a + ' + ' + b + ' = ' + (a + b), a + b + ' − ' + b + ' = ' + a];
  const [left, right] = [
    add(x, y),
    [Array(n).fill(a).join(' + '), a + ' × ' + n],
    [t + (' − ' + d).repeat(t / d), t + ' ÷ ' + d],
    [product(u, v), quotient(u * v, v)],
    add(r, s),
  ][i];
  const plan = layout({ kind: 'sharingLesson', display: 'join', left, right });
  plan.add('move', drag([236, 125], [564, 223]));
  plan.show();
  return plan;
}

export function endpoints({ fruit, row, column, reverse }: Extract<SharingCard, { display: 'match' }>) {
  const a: Point = fruit ? [200 + row * 400, 145] : [305, 62 + row * 107];
  const b: Point = fruit ? [118 + column * 188, 249] : [446, 62 + column * 107];
  return reverse ? { from: b, to: a } : { from: a, to: b };
}

export function connection(material: MatchMaterial, i: number) {
  const fruit = 'pineapples' in material, board = sharingBoard(material);
  const reverse = i >= board.sources.length;
  const extra = fruit ? fruitExtras(material)[i - board.sources.length * 2] : undefined;
  const row = extra?.row ?? sharingLayouts[fruit ? 'fruit' : 'bones'].fields[i][0];
  const column = extra ? board.targets.indexOf(extra.expression) : board.column(row);
  const picture = { kind: 'sharingLesson', display: 'match', fruit, material, skip: !!extra, row, column, reverse } as const;
  const plan = layout(picture);
  const route = endpoints(picture);
  if (extra) {
    plan.add('ready', tap(...route.from));
    plan.show();
  } else {
    plan.add('move', drag(route.from, route.to));
    plan.show(2);
  }
  return plan;
}
