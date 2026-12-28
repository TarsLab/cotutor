/**
 * 循环小数简写用组合上点保存。小数点是独立字符，数字上面的点随该位移动。
 * 答卷允许留下一部分，讲稿中的标准写法只写一遍最短循环节。
 */
export const cycleDot = '\u0307';

export function cycleDigits(value: string) {
  return (value.match(/\d\u0307?|\./gu) ?? []).map(token => ({
    digit: token[0], marked: token.endsWith(cycleDot),
  }));
}

export function switchCycleDot(value: string, at: number) {
  const point = value.indexOf('.');
  if (point < 0 || at <= point || !/^\d+\.(?:\d\u0307?)*$/u.test(value)) return value;
  return cycleDigits(value).map(({digit,marked}, i) =>
    digit + (marked !== (i === at) ? cycleDot : '')).join('');
}

export function cycleText(whole: string, prefix: string, period: string) {
  return whole + '.' + prefix + [...period].map((d,i) =>
    d + (i === 0 || i === period.length - 1 ? cycleDot : '')).join('');
}

export function cycleParts(raw: string) {
  const match = raw.match(/^(0|[1-9]\d*)\.(\d*?)(\d)\u0307(?:(\d+)\u0307)?$/u);
  if (!match) return;
  const [,whole,prefix,first,last] = match, period = first + (last ?? '');
  if (period === '0' || period === '9' || prefix.endsWith(period.slice(-1))) return;
  if ((period + period).slice(1,-1).includes(period)) return;
  return { whole, prefix, period };
}

export function cycleExpansion(whole: string, prefix: string, period: string, places: number) {
  if (!Number.isSafeInteger(places) || places < 1 || places > 120 || !period) return;
  return whole + '.' + (prefix + period.repeat(Math.ceil(places / period.length))).slice(0,places);
}
