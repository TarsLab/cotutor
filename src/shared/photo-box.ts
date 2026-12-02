/** 照片上的行归哪道题。认字完整性检查和给老师的题目文字层都用行框中点，框的单位须一致。 */
export function lineInQuestion(line: readonly number[], question: readonly number[]): boolean {
  const x = (line[0] + line[2]) / 2, y = (line[1] + line[3]) / 2;
  return x >= question[0] && x <= question[2] && y >= question[1] && y <= question[3];
}
