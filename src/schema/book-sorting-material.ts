/**
 * 分类题的计数和分类标准。画面、制稿核对和家庭服务只从本题物品分组，
 * 二次分类保留原物品下标。自选标准的示范列不限定孩子的分法。
 */
import type { SortButton, SortingMaterial } from './book-sorting-source.ts';

export const buttonBox = (b: SortButton) => b.color + b.shape;
export const buttonName = (b: SortButton) => buttonBox(b) + (b.holes === 4 ? '四' : '两') + '孔';
export const vegetableKind = (v: { name: string; group?: string }) => v.group ?? v.name;
export const garment = (name: string) => name === '上衣' ? name : '裤子';
export const winged = (kind: string) => kind === '鸟' || kind === '蝶';
export const borrow = ([a, b]: number[]) => a % 10 < b % 10;
export const digits = ([, b]: number[]) => b < 10 ? '一位数' : '两位数';
export const counts = (names: string[], keys: string[]) => names.map(name => keys.filter(k => k === name).length);
export const byAge = (m: SortingMaterial['people']) => m.items.map(p => p.adult ? '大人' : '孩子');
export const byGender = (m: SortingMaterial['people']) => m.items.map(p => p.male ? '男' : '女');
export const byBall = (m: SortingMaterial['people']) => m.items.map(p => p.ball ? '抱球' : '没抱球');
export const byWings = (m: SortingMaterial['animals']) => m.items.map(a => winged(a.kind) ? '有翅膀' : '没翅膀');
export const byDimension = (m: SortingMaterial['shapes']) => m.items.map(s =>
  m.flat.some(name => name === s.name) ? '平面' : '立体');
export const byVehicle = (m: SortingMaterial['vehicles']) => m.items.map(v => v.mode === m.target);
export const enoughButtons = (m: SortingMaterial['pairs']) => m.items.map(b => b.count >= m.needed);
export const extremes = (values: number[]) => [values.indexOf(Math.min(...values)), values.indexOf(Math.max(...values))];
