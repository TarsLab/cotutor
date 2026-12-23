/**
 * 同一道题里可以接排回看的讲稿。舞台和老师校验提问位置共用这份范围。
 * 一个讲解起点有时是同一问的另一种解法，不能把所有起点自动串起来。
 */
export function continuousGuide(zone: string): boolean {
  return zone === '80-1.5' || zone === '75-1' || zone === '75-2' || zone === '76-1.3';
}
