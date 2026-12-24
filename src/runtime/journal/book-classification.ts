/**
 * 家庭服务按孩子填写的列名核对分类。识图只能提出各列应有哪些成员。
 * 编号从 1 开始，每件物品只能出现一次。熟悉的分类还要与原题逐件对照。
 */
export function completePartition(total: number, columns: number[][], known: (i: number) => number[] | undefined) {
  const all = columns.flat();
  return all.length === total && new Set(all).size === total &&
    all.every(n => Number.isInteger(n) && n >= 1 && n <= total) &&
    columns.every((column, i) => {
      const expected = known(i);
      return column.length > 0 && (!expected || expected.length === column.length && expected.every(n => column.includes(n)));
    });
}
