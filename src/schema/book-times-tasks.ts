/**
 * 从连加到乘法口诀的格序。按原题每行的填写顺序声明类型，再把看图、反查等入口映射回同一行。
 * 讲稿校验、孩子答卷和识图共用这张表。没有原书格的独立任务用页边铅笔进入。
 */
import type { ItemList } from './book-exercise-slots.ts';
import type { AnswerKind } from './book-activity.ts';

const kinds: Record<string, AnswerKind> = {
  d: 'digits', e: 'equation', f: 'fact', o: 'character', u: 'unit', q: 'question',
};
type Layout = {
  list?: ItemList; single?: AnswerKind;
  rows: AnswerKind[][]; fields: number[][]; extra: boolean;
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const repeat = (n: number, row = 'd') => Array<string>(n).fill(row).join(' ');
function paper(lines: string, order?: number[], extra = false): Layout {
  const rows = lines ? lines.split(' ').map(row => Array.from(row, c => kinds[c])) : [];
  let next = 0;
  const groups = rows.map(row => row.map(() => next++));
  // -1 是只有观察或口述的起点。其余数字是这一步对应的行，允许多次回看同一行。
  const fields = order ? order.map(i => i < 0 ? [] : groups[i]) : groups;
  return { rows, fields, extra };
}
const items = (key: ItemList['key'], single: AnswerKind = 'digits'): Layout =>
  ({ ...paper(''), list: { key }, single });
const listen = (n: number) => paper('', Array(n).fill(-1));
const attached = (lines: string, order?: number[]) => paper(lines, order, true);
const intro = (n: number) => [-1, ...range(n)];

export const timesLayouts = {
  park: listen(4), rides: paper('d dd e', [-1, 0, 1, 2, -1]), twenty: paper('e', [-1, -1, -1, 0]),
  rods: paper('dddddddd dddde ee'), cherries: paper('dd e', intro(2)), array: listen(4),
  cake: paper('ddee', intro(1)), circles: paper('ee ee'),
  houses: attached(repeat(8)), sumProduct: paper('d d'), opinions: listen(2), purple: { ...paper('dddd'), fields: [[0, 1], [2, 3]] },
  split20: paper('de de e'), triangles: attached('e', [-1, -1, 0]), repeated: items('rows'), change: paper('d d'), sign: listen(2),
  fives: paper('d d d d d d ddf ddf df', intro(9)), relay: listen(2), bananas: paper('ddd f', intro(2)),
  fours: paper('d d d d ddf ddf df'), threes: paper('dd ddf df'), twos: paper('d df'), one: paper('d f'),
  facts: paper('df df'), objects: paper('ddd ddd'), apples: paper('df doddf doddf doddf', [0, 1, 2, 3, -1]),
  jumps: listen(12), reverse: paper('ee ee ee'), pencils: paper('e e'),
  river: attached(repeat(4, 'ddd'), intro(4)), triples: attached(repeat(5)), shapes: paper('d d d'),
  horses: listen(4), peaches: paper('ddodd', intro(1)), columns: paper('ddd', [-1, -1, 0]),
  sixes: paper('d d d d ddf ddf ddf ddf ddf df', intro(10)), sixFacts: paper('fee fee fee', [0, 1, 2, -1]),
  ants: paper('d d'), mixed: items('expressions'), trays: paper('doddu doddu dododdu', [0, 1, -1, 2]),
  families: paper(repeat(9), [...range(9), -1]), compare: attached('d d'),
  table: paper(repeat(33), [-1, ...intro(4), -1, 4, 5, 6, 7, 8, ...range(4).flatMap(r => [-1, ...range(6).map(c => r * 6 + 9 + c)])]),
  signs: items('rows', 'character'), factors: listen(3), life: listen(2), frogs: paper('ddd ddd', [-1, 0, 1, -1]),
  desks: listen(5), pouch: listen(5), stationery: { ...attached('qd'), fields: [[0], [1]] },
  paint: attached('ed qd', intro(2)), tiles: attached('ed', intro(1)), forest: attached('ed ed'),
  bouquets: attached('ed ed'), food: attached('ed ed qd', intro(3)), sticks: attached('ed ed', intro(2)),
  review: listen(3), rhymes: paper('f f f f f f f f f ff f ff ff ff f ff ff ff ff f f', [...intro(21), -1, 18, -1, -1]),
  chains: items('expressions'), cars: attached('ed ed'), batteries: attached('ed ed', intro(2)),
  cats: paper('doddu', [0, -1]), journal: listen(2),
};
export type TimesTask = keyof typeof timesLayouts;
export const timesTasks = Object.keys(timesLayouts) as TimesTask[];
export const timesOperation = (task: TimesTask) => task === 'houses' || task === 'river' || task === 'triples' ? task : undefined;
