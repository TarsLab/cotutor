/**
 * 探究教具按原题条件计算。画面用来分组，制稿时另核对讲词里的板书和每个数的含义。
 * 试填严格小于号时先退一再除，整除时不能把刚好相等的一组也算进去。
 */
import type { ExplorePart, ExploreTool } from './book-explore-source.ts';

/** 已知商和余数，反写被除数、除数。只交一格时要能补成整式，补写或擦改后整行重认。
 * 识图最多返回 40 个字符，直接用整数核对，避免大数被舍入成另一组。 */
export function matchesDivisionPair({ quotient, remainder }: { quotient: number; remainder: number },
  [total, divisor]: (string | undefined)[]) {
  if (total === undefined && divisor === undefined ||
      [total, divisor].some(v => v !== undefined && !/^[1-9]\d{0,39}$/.test(v))) return false;
  const q = BigInt(quotient), r = BigInt(remainder);
  const d = divisor === undefined ? (BigInt(total!) - r) / q : BigInt(divisor);
  const n = d * q + r;
  return d > r && n.toString().length <= 40 && (total === undefined || n === BigInt(total));
}

export type DivisionTool = Extract<ExploreTool, { kind: 'divide' }>;
export function distribution({ total, by, mode }: DivisionTool) {
  const q = Math.floor((total - Number(mode === 'limit')) / by), used = q * by;
  return { q, used, left: total - used, groups: mode === 'deal' ? by : q, size: mode === 'deal' ? q : by };
}
export function divisionResult(t: DivisionTool) {
  const { q, left } = distribution(t);
  return t.mode === 'limit' ? q + '×' + t.by + '<' + t.total
    : t.total + '÷' + t.by + '=' + q + (left ? '……' + left : '');
}
export function divisionValue(t: DivisionTool, role: NonNullable<ExplorePart['slots'][number]['role']>) {
  const { q, left, used } = distribution(t);
  const answers = {
    total: t.total, divisor: t.by, quotient: q, remainder: left, product: used, tens: Math.floor(used / 10), ones: used % 10,
    more: (t.by - left) % t.by, capacity: q + Number(left > 0), maximum: t.by - 1, limit: q,
    cycle: left || t.by, division: '÷', times: '×', plus: '+', result: q, equation: divisionResult(t), compare: '<',
  };
  if (Object.hasOwn(answers, role)) return String(answers[role as keyof typeof answers]);
}

// 余零时数到的是最后一个完整组的末项，不能在下一组取第一项。
export type CycleTool = Extract<ExploreTool, { kind: 'cycle' }>;
export function cycleFacts({ pattern, ordinal, unit = '个' }: CycleTool) {
  const length = pattern.length, groups = Math.floor(ordinal / length), remainder = ordinal % length;
  const place = remainder || length, result = pattern[place - 1];
  const shapes: Record<string, string> = { 星: '五角星', 圆: '圆形', 方: '正方形', 三角: '三角形' };
  const name = shapes[result] ?? result;
  return { length, groups, remainder, place, result, name, demo: '第' + ordinal + unit + '→组内第' + place + unit + '→' + name };
}
export function cycleValue(tool: CycleTool, role: NonNullable<ExplorePart['slots'][number]['role']>) {
  const { length, groups, remainder, place, name } = cycleFacts(tool);
  switch (role) {
    case 'cycle': return String(place);
    case 'result': return name;
    case 'quotient': return String(groups);
    case 'divisor': return String(length);
    case 'remainder': return String(remainder);
    case 'total': return String(tool.ordinal);
  }
}

// 单个商、除数和余数均占一格。原题可能省略除数，必须枚举全部允许的写法。
// 逐行读出商、除数、被除数、积、余数。空位和原来印出的数字均保留自己的位置。
export type DivisionBlanks = [string, string, string, string, string];
export function divisionFillings(mask: DivisionBlanks) {
  const answers: string[][] = [];
  for (let by = 1; by <= 9; by++) for (let q = 1; q <= 9; q++) for (let left = 0; left < by; left++) {
    const values = [q, by, by * q + left, by * q, left].map(String);
    if (values.some((v, row) => v.length !== mask[row].length || [...v].some((c, i) =>
      mask[row][i] !== '_' && mask[row][i] !== c))) continue;
    answers.push([...values.join('')].filter((_, i) => mask.join('')[i] === '_'));
  }
  return answers;
}

// 方框占一个数位。写在最高位时要保留题目指定的位数，中间和末尾允许填零。
export function inequalityDigits(mask: string) {
  const match = /^([0-9_]{1,5})([<>])([0-9_]{1,5})$/u.exec(mask);
  if (!match || mask.split('_').length !== 2) return [];
  const [, left, sign, right] = match;
  return [...'0123456789'].filter(d => {
    const a = left.replace('_', d), b = right.replace('_', d);
    if (/^0./u.test(a) || /^0./u.test(b)) return false;
    return sign === '>' ? +a > +b : +a < +b;
  });
}

// 只给「写出所有可能的数字」这一格用。重复写一个数字不能抵掉漏写的另一个。
export function orderedDigits(text: string) {
  const s = text.normalize('NFKC').replace(/\s/gu, '');
  if (!/^\d(?:[、,和或]?\d){0,9}$/u.test(s)) return;
  return [...s.replace(/\D/g, '')].sort().join('、');
}
