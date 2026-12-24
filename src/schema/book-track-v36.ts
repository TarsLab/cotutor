/**
 * 旧包允许替换荷叶算式、花朵顺序和反查入口，示范须按当时的题面还原。
 * 跳格图固定，兼容文字单独保存在同名 JSON 中。
 */
import { parseArithmetic } from './book-arithmetic.ts';
import type { LegacyWords } from './book-lesson-layout.ts';
import { count, multiplicationFact, num, quotient } from './book-lesson-story.ts';
import type { TrackPicture } from './book-track-steps.ts';

export function legacyPondWords({ expressions, leaves, reverse }: Extract<TrackPicture, { kind: 'pond' }>): LegacyWords {
  const facts = leaves.map(index => parseArithmetic(expressions[index])!);
  const { a, b, result } = facts[0];
  if (!reverse) {
    const i = leaves[0], fact = multiplicationFact(b, result);
    return {
      title: (i < 6 ? '上' : '下') + '排第 ' + (i % 6 + 1) + ' 片荷叶',
      frames: [
        { caption: a + ' ÷ ' + b, speech: num(a) + '除以' + num(b) + '，想一想乘法口诀。' },
        { caption: fact, speech: fact + '，商是' + num(result) + '。连到' + num(result) + '。' },
        { caption: '用乘法验一验', speech: num(result) + '乘' + num(b) + '正好是' + num(a) + '，连对了。',
          demo: [quotient(a, b), result + ' × ' + b + ' = ' + a] },
      ],
    };
  }
  const upper = leaves.filter(k => k < 6).length, lower = leaves.length - upper;
  return {
    title: '从 ' + result + ' 这朵花找荷叶',
    frames: [
      { caption: '上、下两排都要找', speech: '从这朵花出发，找出所有商是' + num(result) + '的荷叶。' },
      ...facts.map(({ a, b }) => ({
        caption: result + ' × ' + b + ' = ' + a,
        speech: num(result) + '乘' + num(b) + '得' + num(a) + '。这片荷叶的商也是' + num(result) + '。',
      })),
      { caption: '这 ' + leaves.length + ' 片荷叶的商都是 ' + result,
        speech: '上排' + count(upper) + '片，下排' + count(lower) + '片，合起来' + count(leaves.length) + '片。',
        demo: [upper + ' + ' + lower + ' = ' + leaves.length + '（片）'] },
    ],
  };
}
