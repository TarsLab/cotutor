/**
 * 同一种数量关系可用不同题面、不同所求量。讲稿核对、答卷和识图共用这里的格序。
 * 印在原页的格由序号选出，剩余格只在答卷出现。只跟学的栏目不生成空答卷。
 */
import type { AnswerKind } from './book-activity.ts';
import type { RelationModel } from './book-activity-source.ts';
export type { RelationModel };

/** 旧讲稿未列量词，按商品名补原题写法。换价签顺序不应改变量词。 */
export function shopUnits(model: Extract<RelationModel, { kind: 'shop' }>, item: string): string[] {
  if (model.units) return model.units[item];
  switch (item) {
    case '毛巾': return ['条'];
    case '茶杯': return ['个', '只'];
    case '帽子': return ['顶'];
    default: return ['个'];
  }
}

/** 指定双数就比买够这些双的总价，省略双数时比每双单价。 */
export function comparePacks(packs: [number, number][], buy = 1) {
  const totals = packs.map(([size, price]) => price * buy / size);
  const best = totals.indexOf(Math.min(...totals));
  return { totals, best };
}

const digits = (n: number): AnswerKind[] => Array(n).fill('digits');
const pair: AnswerKind[] = ['equation', 'digits'];
const question: AnswerKind[] = ['question', 'digits'];
const observe = (n: number): number[][] => Array.from({ length: n }, () => []);

/** rows 是交卷时的行，fields 是每个讲解入口涉及的格。 */
export function relationLayout(model: RelationModel): { rows: AnswerKind[][]; fields: number[][]; printed: number[] } {
  switch (model.kind) {
    case 'compare': {
      const n = model.packs.length;
      const prices = model.packs.map((_, i) => [i]);
      return { rows: [digits(n), digits(1)], fields: model.buy ? [[n], ...prices] : [...prices, [n]], printed: [] };
    }
    case 'ask':
      return { rows: [['question'], ['question']], fields: [[], [], [0], [0], [1], [1]], printed: [0, 1] };
    case 'shop':
      return model.equivalent
        ? { rows: [pair, pair, digits(1), question], fields: [[], [], [0, 1], [], [2, 3], [], [4], [], [5, 6]], printed: [4] }
        : { rows: [pair, pair, question], fields: [[0, 1], [2, 3], [4, 5]], printed: [] };
    case 'divide':
      return model.item === '水杯'
        ? { rows: [[...digits(2), ...pair], [...digits(2), ...pair]], fields: [[0, 1], [2, 3], [4, 5], [6, 7], []], printed: [0, 1, 4, 5] }
        : { rows: [pair, pair], fields: [[0, 1], [2, 3]], printed: [] };
    case 'rules':
      return { rows: [digits(2), digits(2), digits(2), Array(4).fill('equation')],
        fields: [...model.expressions.map((_, i) => [i]), [6, 7, 8, 9]], printed: [0, 1, 2, 3, 4, 5] };
    case 'family':
      return { rows: [digits(3), digits(6)], fields: [[0, 1, 2], [3, 4, 5], [6, 7, 8]], printed: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
    case 'split':
      return { rows: [['digits', 'character', 'digits', 'digits', 'unit']], fields: [[], [0, 1, 2, 3, 4]], printed: [0, 1, 2, 3, 4] };
    case 'reflection':
      return { rows: [], fields: observe(model.subject ? 7 : 12), printed: [] };
    case 'contrast': case 'draw': case 'brushes':
      return { rows: [], fields: observe(model.kind === 'contrast' ? 2 : 4), printed: [] };
  }
}
