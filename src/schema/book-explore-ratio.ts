/**
 * 倍数关系。题面只给两个已知量，画图和校稿时再补第三个。
 * 求相差多少只对齐一次，不要求是整数倍。照图列式可以另有一截。
 */
import type { ExplorePart, ExploreTool } from './book-explore-source.ts';

export type RatioTool = Extract<ExploreTool, { kind: 'ratio' }>;
export function ratioFacts(t: RatioTool) {
  const [a, b] = t.known;
  const make = t.ask === 'total', part = t.ask === 'one', subtract = t.ask === 'difference';
  const each = part ? a / b : make ? a : b;
  const times = make || part ? b : a / b;
  const extra = t.extra ?? 0;
  const total = make ? a * b + extra : a;
  const result = make ? total : part ? each : subtract ? total - each : times;
  const operator = make ? '×' : subtract ? '−' : '÷';
  const demo = a + operator + b + (extra ? '+' + extra : '') + '=' + result;
  const span = Math.min(540, 184 * (total / each));
  return { make, part, subtract, each, times, total, result, operator, demo, extra,
    left: 161, span, unit: span * each / total };
}

export function validRatio(t: RatioTool) {
  const { make, part, subtract, each, times, total, extra } = ratioFacts(t);
  if (extra && (!make || extra >= each)) return false;
  if (t.dots && (total > 24 || part || extra)) return false;
  if (each > total || total > 9999 || !Number.isInteger(each)) return false;
  return subtract || (Number.isInteger(times) && times <= 10 && times >= 1);
}

export function ratioValue(t: RatioTool, role: NonNullable<ExplorePart['slots'][number]['role']>) {
  const { each, times, total, demo, result, operator, subtract } = ratioFacts(t);
  switch (role) {
    case 'total': return String(total);
    case 'unitSize': return String(each);
    case 'factor': return subtract ? undefined : String(times);
    case 'result': return String(result);
    case 'equation': return demo;
    case 'operator': return operator;
  }
}
