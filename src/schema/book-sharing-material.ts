/**
 * 表内除法的图、算式和问句。按纸上从左到右、从上到下的顺序，供答卷、跟学和批改共用。
 * 图里的数表示一堆实物的个数。题面只给遮住的位置和已经印好的数。
 */
export const candyGroups = [[3, 3, 3], [2, 2, 1], [2, 2, 4], [4, 4]];
export const cucumberGroups = [[2, 1, 3, 2], [2, 2, 2, 2], [4, 4]];
export const fruitSources = ['6 个菠萝平均放在 2 个盘子里', '8 个石榴，每 2 个一组'];
export const fruitExpressions = ['8÷4', '8÷2', '6÷2', '6÷3'];
export const translatePrompts = ['12 个三角形，每 2 个一份，可以分成几份？', '被除数是 30，除数是 5，商是几？', '25 里面有几个 5？'];
export const operatorRows: [number, number, number][] = [
  [12, 4, 3], [18, 6, 3], [16, 4, 4],
  [24, 6, 18], [25, 5, 30], [6, 4, 24],
  [20, 5, 4], [3, 3, 9], [15, 3, 5],
];
export const coveredExpressions = ['12÷□=3', '□÷3=6', '16÷4=□', '□×5=20', '6×□=36', '2×□=10'];
export const flowerPrompts = [
  '每个花瓶插 5 枝芍药花，4 个花瓶插多少枝？',
  '10 枝芍药花平均插在 2 个花瓶里，每个花瓶插几枝？',
  '10 枝芍药花插在 2 个花瓶里，一个花瓶插 6 枝，另一个花瓶插几枝？',
];
export const boneExpressions = ['6÷3=2（根）', '15−6=9（根）', '15÷3=5（根）'];
export const boneQuestions = ['平均每只小狗分几根？', '平均每只小狗吃了几根？', '还剩几根？'];

export function operatorFor([a, b, value]: [number, number, number]) {
  const results = [a + b, a - b, a * b, a / b];
  const matches = (['+', '−', '×', '÷'] as const).filter((_, i) => results[i] === value);
  if (matches.length !== 1) throw new Error('填符号的算式应当有唯一解');
  return matches[0];
}

export function coveredNumber(expression: string) {
  const [a, b, c] = expression.split(/[×÷=]/);
  const division = expression.includes('÷');
  if (a === '□') return division ? +b * +c : +c / +b;
  if (b === '□') return division ? +a / +c : +c / +a;
  return division ? +a / +b : +a * +b;
}
