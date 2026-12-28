/**
 * 五年级小数混合运算和运算律核对共用。中间数按十进制整数计算，每步只替换一个连续片段，
 * 不把无限小数截短后继续算。循环小数与取近似数另由除法题处理。
 */
import { decimalUnitsOf, writeUnits } from './book-math-decimal-product.ts';
import { decimalCanonical } from './book-math-decimal-keys.ts';

const decimal = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;
export function exactStep(a: string, op: string, b: string) {
  if (a.length > 22 || b.length > 22 || !decimal.test(a) || !decimal.test(b)) return;
  const x=decimalUnitsOf(a), y=decimalUnitsOf(b);
  let places = Math.max(x.places, y.places), n: bigint;
  const p = x.n * 10n ** BigInt(places - x.places), q = y.n * 10n ** BigInt(places - y.places);
  if (op === '+') n = p + q;
  else if (op === '−') n = p - q;
  else if (op === '×') {
    n = x.n * y.n;
    places = x.places + y.places;
  } else if (op === '÷' && q) {
    places = 0;
    let numerator = p;
    while (numerator % q && places < 20) { numerator *= 10n; places++; }
    if (numerator % q) return;
    n = numerator / q;
  } else return;
  if (n < 0) return;
  const v = decimalCanonical(writeUnits(n, places));
  return v.length <= 22 ? v : undefined;
}

export function decimalSteps(raw: string) {
  if (raw.length > 52 || !/^[\d.()＋+−×÷]+$/.test(raw) || /[\d.)]\(|\)[\d.]/.test(raw)) return;
  let line = raw.replaceAll('＋','+');
  const rows: { line:string; formula:string; next:string; start:number; end:number; value:string }[] = [];
  while (rows.length < 7) {
    const open = line.indexOf('('), close = line.indexOf(')');
    if ((open < 0) !== (close < 0) || open >= 0 && open >= close) return;
    const group = open >= 0 ? line.slice(open+1,close) : line;
    if (!/^[\d.]+([+−×÷][\d.]+)+$/.test(group)) return;
    const high = group.search(/[×÷]/), at = high >= 0 ? high : group.search(/[+−]/);
    const a = group.slice(0,at).match(/[\d.]+$/)![0], b = group.slice(at+1).match(/^[\d.]+/)![0];
    const value = exactStep(a,group[at],b);
    if (value === undefined) return;
    const start = open+1+at-a.length, end = start+a.length+b.length+1;
    const trim = Number(open >= 0 && start===open+1 && end === close);
    const next = line.slice(0,start-trim)+value+line.slice(end+trim);
    rows.push({line,formula:line.slice(start,end),next,start,end,value});
    if (decimal.test(next)) return { result:next, rows };
    line = next;
  }
}
