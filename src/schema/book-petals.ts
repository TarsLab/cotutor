/**
 * 染色题按图上的花瓣数确定可写位。原页、动手、撤销和老师看到的进度共用同一边界。
 * 课状态内联到孩子页，这里只依赖教具实际给出的框。
 */
type Garden = { flowers: unknown[][]; printed: number };
export const petalMask = (count: number) => (1 << count) - 1;
export function validPaint(tool: Garden, paint: number[]) {
  return paint.length === tool.flowers.length && paint.every((n, i) => {
    const full = petalMask(tool.flowers[i].length);
    return i < tool.printed ? n === full : Number.isInteger(n) && n >= 0 && n <= full;
  });
}
