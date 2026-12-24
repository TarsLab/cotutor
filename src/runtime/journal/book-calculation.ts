/**
 * 家庭服务核对低年级算式。计算结果和核对用数依据时都按同一套规则解析，
 * 保留括号作用域，让找零能区分“减去两项的和”和“减一项再加一项”。
 */
export type Calculation = { value: number; op?: never } | {
  value: number; op: '+' | '-' | '×' | '÷'; left: Calculation; right: Calculation;
};

// 只接受非负整数和整除。负的中间结果、空括号、残缺算式不能作为核对依据。
export function parseCalculation(expr: string, subtraction = false): Calculation | undefined {
  if (!expr || expr.length > 80 || !/^[\d+×÷()-]+$/.test(expr) || (!subtraction && expr.includes('-'))) return;
  let pos = 0;
  function factor(): Calculation | undefined {
    if (expr[pos] === '(') {
      pos++;
      const n = sum();
      if (expr[pos++] === ')') return n;
      return;
    }
    const token = /^[1-9]\d?/.exec(expr.slice(pos))?.[0];
    if (!token) return;
    pos += token.length;
    return { value: Number(token) };
  }
  function term(): Calculation | undefined {
    let left = factor();
    while (left) {
      const op = expr[pos];
      if (op !== '×' && op !== '÷') break;
      pos++;
      const right = factor();
      if (!right || op === '÷' && left.value % right.value !== 0) return;
      const value: number = op === '×' ? left.value * right.value : left.value / right.value;
      if (!Number.isSafeInteger(value)) return;
      left = { op, left, right, value };
    }
    return left;
  }
  function sum(): Calculation | undefined {
    let left = term();
    while (left) {
      const op = expr[pos];
      if (op !== '+' && op !== '-') break;
      pos++;
      const right = term();
      if (!right) return;
      const value: number = op === '+' ? left.value + right.value : left.value - right.value;
      if (value < 0 || !Number.isSafeInteger(value)) return;
      left = { op, left, right, value };
    }
    return left;
  }
  const root = sum();
  if (pos === expr.length) return root;
}

export function evaluate(expr: string, subtraction = false) {
  return parseCalculation(expr, subtraction)?.value;
}
