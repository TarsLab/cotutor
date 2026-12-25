/**
 * 同一种数量关系可用不同题面、不同所求量。讲稿核对、答卷和识图共用这里的格序。
 * 印在原页的格由序号选出，剩余格只在答卷出现。只跟学的栏目不生成空答卷。
 */
import { shopLayout } from './book-shop.ts';
import type { AnswerKind } from './book-activity.ts';
import type { GuideActivity } from './book-activity-source.ts';
export type { RelationModel } from './book-relation-source.ts';

type Source = Extract<GuideActivity, { layout: 'relations' }>;

/** 指定件数就比较总价，省略件数时比较单价。 */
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
export function relationLayout(model: Source['model'], raw?: Pick<Source, 'fields' | 'groups'>): { rows: AnswerKind[][]; fields: number[][]; printed: number[] } {
  switch (model.kind) {
    case 'compare': {
      const n = model.packs.length;
      const prices = model.packs.map((_, i) => [i]);
      return { rows: [digits(n), digits(1)], fields: model.buy ? [[n], ...prices] : [...prices, [n]], printed: [] };
    }
    case 'ask':
      return { rows: [['question'], ['question']], fields: [[], [], [0], [0], [1], [1]], printed: [0, 1] };
    case 'shop':
      if ('questions' in model) return shopLayout(model, raw);
      return model.equivalent
        ? { rows: [pair, pair, digits(1), question], fields: [[], [], [0, 1], [], [2, 3], [], [4], [], [5, 6]], printed: [4] }
        : { rows: [pair, pair, question], fields: [[0, 1], [2, 3], [4, 5]], printed: [] };
    case 'divide':
      // 旧包在补齐材料前，只按原有格序检查结构。正式答卷始终由完整模型排版。
      return ('mode' in model ? model.mode === 'price' : raw?.groups[0]?.length === 4)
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
      return { rows: [], fields: observe('rows' in model ? 1 + model.rows.length : raw?.fields.length ?? 0), printed: [] };
    case 'contrast': case 'draw': case 'brushes':
      return { rows: [], fields: observe(model.kind === 'contrast' ? 2 : 4), printed: [] };
  }
}
