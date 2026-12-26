/**
 * 内联进孩子页。把课本点读时标换成《望庐山瀑布》分镜的位置。
 * 这里只看播放器在录音里走到了哪里，点读、倍速、断点都不用另起计时器。
 */
const lushanCues = [0, 4, 7.04, 10.16, 12.88, 16.3];

/** 合篇的题名块不一定是 0。题名和署名在一块，正文四句可能分在不同块中。 */
export function landscapeTime(times: readonly number[][], title: number, endMs: number, positionMs: number): number {
  const verses = times.slice(title + 1).flat().slice(0, 4);
  const marks = [times[title]?.[0], ...verses, endMs];
  if (verses.length !== 4 || !marks.every(Number.isFinite) || positionMs <= marks[0]) return 0;
  for (let i = 1; i < marks.length; i++) {
    if (positionMs >= marks[i]) continue;
    const f = (positionMs - marks[i - 1]) / (marks[i] - marks[i - 1]);
    return lushanCues[i - 1] + (lushanCues[i] - lushanCues[i - 1]) * f;
  }
  return lushanCues[5];
}

function lushanEase(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 读到「遥看」时先退后，第三句沿水势走近。末句让出天空和整个山谷。 */
export function landscapeDepth(t: number): number {
  return 0.1 + 0.23 * lushanEase(0.2, 4.5, t) - 0.21 * lushanEase(5.9, 8.7, t)
    + 0.79 * lushanEase(9.94, 12.53, t) - 0.73 * lushanEase(12.67, 14.78, t) - 0.08 * lushanEase(15, 17.5, t);
}
