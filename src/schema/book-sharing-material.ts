/**
 * 表内除法的图、算式和问句。按纸上从左到右、从上到下的顺序，供答卷、跟学和批改共用。
 * 图里的数表示一堆实物的个数。题面只给遮住的位置和已经印好的数。
 */

export type Pair = [number, number];

export function fruitExpressions(m: { pineapples: Pair; pomegranates: Pair }) {
  const by = ([a, b]: Pair) => a + '÷' + b;
  return [by(m.pineapples), by(m.pomegranates), ...fruitExtras(m).map(x => x.expression)];
}

// 先讲石榴的另一种问法，再讲菠萝。入口顺序和纸上备选项的位置互相独立。
export function fruitExtras(m: { pineapples: Pair; pomegranates: Pair }) {
  const inverse = (row: number, [a, b]: Pair) => ({ row, expression: a + '÷' + (a / b) });
  return [inverse(1, m.pomegranates), inverse(0, m.pineapples)];
}

export function isEqualShare(piles: number[], parts?: number) {
  return (parts === undefined || piles.length === parts) && new Set(piles).size === 1;
}

export function coveredNumber(expression: string) {
  const [a, b, c] = expression.split(/[×÷=]/);
  const division = expression.includes('÷');
  if (a === '□') return division ? +b * +c : +c / +b;
  if (b === '□') return division ? +a / +c : +c / +a;
  return division ? +a / +b : +a * +b;
}
