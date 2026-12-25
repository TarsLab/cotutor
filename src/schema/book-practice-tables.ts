/**
 * 综合练习的两次分类与方位图。图示、手势、答卷和家庭服务按同一批物品推导数量与位置。
 * fields 记录图上顺序到存档格的映射。分组内换格不改原笔的键，示范的分法和住法不约束独立作答。
 */
import type { z } from 'zod';
import type { words } from './book-exercise-words.ts';
import type { PracticeData, PracticeMaterial } from './book-practice-source.ts';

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

type Kinds = Pick<PracticeMaterial['cars'], 'kinds' | 'headings' | 'rows' | 'words'>;
// 有图标的物品可以按标志分，文字图例用物品自身的属性名。
export function carColumnOf({ kinds, headings, words }: Kinds, i: number) {
  const { sign, tag } = kinds[i];
  if (tag !== undefined) return headings.slice(1).indexOf(tag);
  return sign ? words.marked! : 1 - words.marked!;
}
export function carTotals(m: Kinds) {
  const all = m.rows.flat(), counts = m.kinds.map((_, i) => all.filter(k => k === i).length);
  const split = m.headings.slice(1).map((_, i) => all.filter(k => carColumnOf(m, k) === i).length);
  return { counts, total: all.length, split };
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

type Table = Extract<PracticeData, { task: 'classify' | 'homes' | 'cars' }> & { fields: number[][] };

// 每个位置是 groups.flat() 中的下标。房间按姓名、方向分组，每次讲一对。
export function practiceOrder(p: Table) {
  if (p.task !== 'homes') return p.fields.flat();
  const pairs = p.fields.slice(2);
  return [...pairs.map(row => row[0]), ...pairs.map(row => row[1])];
}
export function roomField(p: Extract<Table, { task: 'homes' }>, index: number) {
  const n = p.material.rooms.length;
  return homeRooms(p.material)[practiceOrder(p).indexOf(index) % n];
}
export function tableHeaders(p: Exclude<Table, { task: 'homes' }>) {
  if (p.task === 'classify') return [...p.fields[1], p.fields[2][0]];
  const { labels, amounts } = carSteps(p.material);
  return p.fields.slice(labels, amounts).flat();
}

export function carSteps({ kinds, headings }: Pick<PracticeMaterial['cars'], 'kinds' | 'headings'>) {
  const total = kinds.length + 1, compare = total + 1, labels = compare + 1, amounts = labels + headings.length;
  return { total, compare, labels, amounts };
}
