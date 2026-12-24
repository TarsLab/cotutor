/**
 * 从口算题面取数供跟学、讲稿核对和交卷使用。只允许表内乘除和百以内加减，
 * 不把题面当成脚本，也不从讲稿中的示范倒推运算。
 */
export function parseArithmetic(expression: string) {
  const match = /^([1-9]\d?)([+×÷-])([1-9]\d?)$/.exec(expression.replace('−', '-'));
  if (!match) return;
  const a = Number(match[1]), op = match[2], b = Number(match[3]);
  const result = op === '÷' ? a / b : op === '×' ? a * b : op === '+' ? a + b : a - b;
  if (!Number.isInteger(result) || result < 0 || result > 99 ||
    (op === '÷' && (result > 9 || b > 9)) || (op === '×' && (a > 9 || b > 9))) return;
  return { a, op, b, result };
}

// 乘法与除法单元共用填符号题。先查四种运算有没有重解，再由各单元限制能用的符号。
export function uniqueOperator([a, b, value]: [number, number, number]) {
  const results = [a + b, a - b, a * b, a / b];
  const matches = (['+', '−', '×', '÷'] as const).filter((_, i) => results[i] === value);
  if (matches.length === 1) return matches[0];
}

export function operatorFor(row: [number, number, number]) {
  const op = uniqueOperator(row);
  if (!op) throw new Error('填符号的算式应当有唯一解');
  return op;
}
