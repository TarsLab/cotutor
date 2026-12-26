/**
 * 脱式板和家庭服务共用的整数四则顺序。每行只改一处，保留原式中还没算的部分。
 * 暂不接受负数、余数、小数、隐式乘法或嵌套括号，不能用脚本求值教材里的文本。
 */
export type Reduction = { line: string; left: number; right: number; op: number; value: number; why: 'brackets' | 'priority' | 'left' | 'last' };

export function mathText(raw: string) {
  return raw.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replace(/[-–]/g, '−');
}

export function reduceExpression(raw: string) {
  let line = mathText(raw).replaceAll('/', '÷');
  const rows: Reduction[] = [];
  if (!/^[0-9()+−×÷]{3,46}$/.test(line)) return;
  for (let round = 0; round < 5; round++) {
    const at = line.indexOf('('), end = line.indexOf(')');
    if ((at === -1) !== (end === -1) || at >= end && at >= 0) return;
    if (at !== -1 && (/\d/.test(line[at - 1]) || /\d/.test(line[end + 1]))) return;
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
