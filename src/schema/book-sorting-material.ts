/**
 * 分类题的计数和分类标准。画面、制稿核对和家庭服务只从本题物品分组，
 * 二次分类保留原物品下标。自选标准的示范列不限定孩子的分法。
 */
import type { SortButton } from './book-sorting-source.ts';

export const buttonBox = (b: SortButton) => b.color + b.shape;
export const buttonName = (b: SortButton) => buttonBox(b) + (b.holes === 4 ? '四' : '两') + '孔';
export const vegetableKind = (v: { name: string; group?: string }) => v.group ?? v.name;
export const winged = (kind: string) => kind === '鸟' || kind === '蝶';
export const borrow = ([a, b]: number[]) => a % 10 < b % 10;
export const counts = (names: string[], keys: string[]) => names.map(name => keys.filter(k => k === name).length);
