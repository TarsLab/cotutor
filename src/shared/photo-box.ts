/** 照片上的行归哪道题。认字完整性检查和给老师的题目文字层都用行框中点，框的单位须一致。 */
export function lineInQuestion(line: readonly number[], question: readonly number[]): boolean {
  const x = (line[0] + line[2]) / 2, y = (line[1] + line[3]) / 2;
  return x >= question[0] && x <= question[2] && y >= question[1] && y <= question[3];
}

/** 认图和老师的「看」共用印在纸上的题号。D4、D 部分第 4 题和分开给的 section / question 是同一道题。 */
export function photoQuestionId(value: string, section?: string): { no: string; section?: string } | null {
  const printed = value.normalize('NFKC').replace(/\s/g, '');
  const m = /^(?:(.+?)(?:部分|栏|区|组)的?|([A-Za-z一二三四五六七八九十]+)[.、-]?)?第?(\d{1,3})(?:小?题|[.)、])?$/.exec(printed);
  if (!m || Number(m[3]) < 1) return null;
  const raw = (section || m[1] || m[2] || '').normalize('NFKC').trim();
  const head = raw.replace(/^(?:part|section)\s+/i, '').replace(/(?:部分|栏|区|组|[.、])$/, '').trim();
  return { no: String(Number(m[3])), ...(head ? { section: /^[a-z]$/i.test(head) ? head.toUpperCase() : head } : {}) };
}

/**
 * 照片册首页封面裁哪一片(千分比 [左, 上, 右, 下]):认出的行、题、字词框的外沿，四边各留 25。
 * 认出的框连起来不到整张的三成就不裁(null):绘本、课本插图上只有零星几行字，裁到字会丢掉画。
 */
export function coverBox(boxes: readonly (readonly number[])[]): [number, number, number, number] | null {
  if (!boxes.length) return null;
  const pad = 25, clamp = (v: number) => Math.round(Math.min(1000, Math.max(0, v)));
  const box: [number, number, number, number] = [
    clamp(Math.min(...boxes.map((b) => b[0])) - pad), clamp(Math.min(...boxes.map((b) => b[1])) - pad),
    clamp(Math.max(...boxes.map((b) => b[2])) + pad), clamp(Math.max(...boxes.map((b) => b[3])) + pad),
  ];
  return (box[2] - box[0]) * (box[3] - box[1]) >= 300_000 ? box : null;
}
