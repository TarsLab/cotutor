/**
 * 跨单元的逐项练习。题稿按讲解顺序列材料，groups 按答卷顺序放原笔，fields 把入口连到格子。
 * 观察和回看可以没有新格。给画面和家庭端共用同一份映射，不能假定材料第几项就写在第几格。
 */
export const exerciseLimit = 48;
export const rowLimit = 9;

export type ItemList = {
  key: 'rows' | 'expressions' | 'examples' | 'pairs';
  intro?: boolean;
  revisit?: boolean;
  extra?: boolean;
};
type Entries = { fields: number[][] };
type Sheet = Entries & { groups: string[][] };

export function itemCount(list: ItemList, material: unknown) {
  const values = material && typeof material === 'object' && Object.hasOwn(material, list.key)
    ? (material as Record<string, unknown>)[list.key] : undefined;
  return Array.isArray(values) ? values.length : 0;
}

export function itemStarts(list: ItemList, n: number) {
  return n + Number(!!list.intro) + Number(!!list.revisit);
}

export function itemLayout(list: ItemList, material: unknown, groups: string[][]) {
  const n = material === undefined ? groups.flat().length : itemCount(list, material);
  const fields = Array.from({ length: n }, (_, i) => [i]);
  if (list.intro) fields.unshift([]);
  if (list.revisit) fields.push([]);
  return { groups: groups.map(row => row.length), fields, printed: list.extra ? 0 : n, list };
}

function permutation(slots: number[], n: number) {
  return slots.length === n && new Set(slots).size === n &&
    slots.every(i => Number.isInteger(i) && i >= 0 && i < n);
}

export function validItemFields(p: Sheet, expected: number[][], withinRow = false) {
  const n = p.groups.flat().length;
  const slots = p.fields.flat();
  if (!n || n > exerciseLimit || !permutation(slots, n) || p.fields.length !== expected.length ||
      expected.some((row, i) => p.fields[i].length !== row.length)) return false;
  if (!withinRow) return true;
  // 分段练习不能把一道式子排到另一段说明下。成对的提问与答数还须按原顺序保留。
  const rows = p.groups.flatMap((row, group) => row.map(() => group));
  return expected.every((row, i) => row.every((slot, j) =>
    row.length > 1 ? slot === p.fields[i][j] : rows[slot] === rows[p.fields[i][j]]));
}

// 连在一起的空同读一个量，如 1 米 30 厘米。行内每一段对应一个图例和一组原笔。
export const inlineGroups = (lines: string[]) => lines.flatMap(line => (line.match(/_+/g) ?? []).map(s => s.length));

export const entryForSlot = (p: Entries, slot: number) => p.fields.findIndex(row => row.includes(slot));

// 只对每个原笔恰好出现一次的题型调用。主讲的示范、判题条件各自按材料顺序生成。
export function valuesBySlot<T>(p: Entries, values: T[]) {
  return orderValues(p.fields.flat(), values);
}

export function orderValues<T>(slots: number[], values: T[]) {
  if (!permutation(slots, values.length)) return [];
  const ordered = Array<T>(slots.length);
  slots.forEach((slot, i) => { ordered[slot] = values[i]; });
  return ordered;
}

export function itemIndexes(p: Entries) {
  const items: number[] = [];
  p.fields.flat().forEach((slot, item) => { items[slot] = item; });
  return items;
}

export function itemRows(p: Sheet) {
  const items = itemIndexes(p);
  let index = 0;
  return p.groups.map((row, group) => row.map((cell, column) => ({
    group, column, cell, item: items[index++],
  })));
}
