/**
 * 四上乘积规律题有十七位数，超过安全整数。孩子按下等号时才显示结果。
 * 答格只读孩子自己输入的数字，保留原顺序，避免精度丢失或从计算器自动填答。
 */
import { serialRead } from './book-math-code.ts';

export function longDigits(ink: [number, number][][]) {
  if (ink.length > 0 && ink.length <= 18) return serialRead(ink.length, ink);
}

export function calculateProduct(input: string) {
  const match = /^(\d{1,9})×(\d{1,9})$/.exec(input);
  if (match) return String(BigInt(match[1]) * BigInt(match[2]));
}

export function pressProduct(current: string, key: string) {
  if (key === '清空') return '';
  const [input, result] = current.split('＝');
  if (key === '退格') return result ? input : input.slice(0, -1);
  if (key === '＝') {
    const value = calculateProduct(input);
    return value ? input + '＝' + value : current;
  }
  if (key === '×') return /^\d{1,9}$/.test(current) ? current + key : current;
  if (!/^\d$/.test(key)) return current;
  if (result) return key;
  return /^\d{1,9}(?:×\d{1,9})?$/.test(input + key) ? input + key : current;
}
