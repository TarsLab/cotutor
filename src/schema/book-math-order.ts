/**
 * 脱式板和家庭服务共用的整数四则顺序。每行只改一处，保留原式中还没算的部分。
 * 按书写次序保留两层括号。先验全式的配对，再逐个计算，避免把相邻两组误拼成一个数。
 */
export type Reduction = { line: string; left: number; right: number; op: number; value: number; why: 'brackets' | 'priority' | 'left' | 'last' };

export function mathText(raw: string) {
  return raw.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replace(/[-–]/g, '−');
}

function grouped(line: string) {
  if (/\d[(\[]|[)\]][\d(\[]/.test(line)) return false;
  const stack: string[] = [];
  for (const s of line) {
    if (s === '[' || s === '(') {
      if (stack.length && (s !== '(' || stack.at(-1) !== '[')) return false;
      stack.push(s);
    } else if (s === ')' || s === ']') {
      if (stack.pop() !== (s === ')' ? '(' : '[')) return false;
    }
  }
  return !stack.length;
}

export function reduceExpression(raw: string) {
  let line = mathText(raw).replaceAll('/', '÷');
  const rows: Reduction[] = [];
  if (!/^[0-9()\[\]+−×÷]{3,46}$/.test(line) || !grouped(line)) return;
  for (let round = 0; round < 5; round++) {
    const inner = line.includes('(');
    const at = line.indexOf(inner ? '(' : '['), end = line.indexOf(inner ? ')' : ']');
    const sub = at < 0 ? line : line.slice(at + 1, end);
    if (!/^(?:0|[1-9]\d{0,5})(?:[+−×÷](?:0|[1-9]\d{0,5}))+$/.test(sub)) return;
    const high = sub.search(/[×÷]/), low = sub.search(/[+−]/);
    const pos = high >= 0 ? high : low;
    const before = sub.slice(0, pos).match(/\d+$/)![0], after = sub.slice(pos + 1).match(/^\d+/)![0];
    const a = Number(before), b = Number(after), sign = sub[pos];
    const value = sign === '+' ? a + b : sign === '−' ? a - b : sign === '×' ? a * b : a / b;
    if (!Number.isSafeInteger(value) || value < 0 || value > 999999) return;
    const op = pos + at + 1;
    const left = op - before.length, right = op + after.length + 1;
    const unwrap = at >= 0 && left === at + 1 && right === end;
    const why = at >= 0 ? 'brackets' : right === line.length && left === 0 ? 'last'
      : low >= 0 && high >= 0 ? 'priority' : 'left';
    rows.push({ line, left, right, op, value, why });
    line = line.slice(0, left - Number(unwrap)) + value + line.slice(right + Number(unwrap));
    if (/^\d+$/.test(line)) return { rows, result: value, lines: [...rows.slice(1).map(row => row.line), line] };
  }
}

/** 两个独立的乘除可以先做左边、先做右边，也可以在同一行同时算出。 */
export function firstProducts(raw: string) {
  const m = /^(\d+[×÷]\d+)([+−])(\d+[×÷]\d+)$/.exec(raw);
  if (!m) return;
  const l = reduceExpression(m[1]), r = reduceExpression(m[3]);
  if (!l || !r) return;
  return { left: m[1], right: m[3], sign: m[2], lines: [
    l.result + m[2] + m[3], m[1] + m[2] + r.result, l.result + m[2] + r.result,
  ] };
}

/** 左右两个小括号各只有一步时，可先算右边。保留未动一边的括号，不能把外面的运算提前。 */
export function independentSteps(raw: string) {
  const m = /^\((\d+[+−×÷]\d+)\)([+−×÷])\((\d+[+−×÷]\d+)\)$/.exec(raw);
  if (!m) return firstProducts(raw);
  const left = reduceExpression(m[1]), right = reduceExpression(m[3]);
  if (!left || !right) return;
  return { left: m[1], right: m[3], sign: m[2], lines: [
    left.result + m[2] + '(' + m[3] + ')', '(' + m[1] + ')' + m[2] + right.result,
    left.result + m[2] + right.result,
  ] };
}
