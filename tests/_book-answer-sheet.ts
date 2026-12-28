/**
 * 手写批改单测的模拟交卷图。按当前题面列全作答位置，标出本次交的格。
 * 转写由各用例的看图替身提供，不需要家庭原件、笔迹或模型。
 */
import { createCanvas } from '@napi-rs/canvas';
import type { AnswerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { gradingRows, linkPaper, type SquareRule } from '../src/runtime/journal/book-grade-rules.ts';
import type { SquareSubmission } from '../src/schema/index.ts';

export function testSheet(rule: SquareRule, items: SquareSubmission[] = []): AnswerSheet {
  const canvas = createCanvas(800, 600), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 800, 600);
  ctx.fillStyle = '#111';
  const ids = linkPaper(rule.zone) ? [] : gradingRows(rule.zone).flat();
  const fields: AnswerSheet['fields'] = ids.map((cell, i) => {
    const x = 10 + (i % 8) * 125, y = 10 + Math.floor(i / 8) * 125;
    if (items.some(item => item.cell === cell)) ctx.fillRect(x * .8, y * .6, 24, 32);
    return { cell, box: [x, y, x + 100, y + 100] };
  });
  return { image: { mime: 'image/jpeg', data: canvas.toBuffer('image/jpeg') }, fields };
}
