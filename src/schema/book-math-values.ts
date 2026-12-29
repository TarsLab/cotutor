/** 制稿与家庭服务按题面顺序逐项核对。含分隔符的一条记录不能代替多个选项或多种解法。 */
export function sameMathValues(actual: readonly string[], expected: readonly string[]) {
  return actual.length === expected.length && actual.every((s, i) => s === expected[i]);
}
