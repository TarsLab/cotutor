/**
 * 综合练习的两次分类与方位图。核对题面和跟学示范中的数量与位置。
 */
import type { z } from 'zod';
import type { words } from './book-exercise-words.ts';

type Card = { number?: number; shape: string; color: string };
type CardWords = z.infer<typeof words.classify>;
type Rule = CardWords['first'];
export const cardNumber = (card: Card, i: number) => card.number ?? i + 1;
export function cardBin(card: Card, i: number, { by, bins }: Rule) {
  const n = cardNumber(card, i);
  const key = by === 'digits' ? (n < 10 ? '1' : '2') : by === 'parity' ? String(n % 2) : card[by];
  return bins.findIndex(b => b.values.includes(key));
}
export function cardGroups({ cards, words }: { cards: Card[]; words: CardWords }) {
  const divide = (ids: number[], rule: Rule) => rule.bins.map(({ label }, k) => ({
    label, ids: ids.filter(i => cardBin(cards[i], i, rule) === k),
  }));
  const first = divide(cards.map((_, i) => i), words.first);
  const again = divide(first[words.again.column]?.ids ?? [], words.again);
  return { first, again };
}

export function homeRooms<T extends { at: [number, number] }>({ rooms, origin = [50, 50] }: {
  rooms: T[]; origin?: [number, number];
}) {
  return rooms.map(r => {
    const x = r.at[0] - origin[0], y = r.at[1] - origin[1];
    const side = Math.abs(y) > Math.abs(x) ? y < 0 ? '上' : '下' : x < 0 ? '左' : '右';
    return { ...r, side, direction: ({ 上: '北', 下: '南', 左: '西', 右: '东' } as const)[side] };
  });
}

// 小兔、兔子、兔的家等写法算同一位住户。姓名、物品等需要保留完整字样。
export function residentName(name: string, { suffix, shortNames }: { suffix: string; shortNames: boolean }) {
  const bare = suffix && name.endsWith(suffix) && name.length > suffix.length ? name.slice(0, -suffix.length).replace(/的$/, '') : name;
  return shortNames ? bare.replace(/^小(?=.)/, '').replace(/(.)子$/, '$1') : bare;
}
