/** 课本的页宽和页底裁剪。课堂用场景坐标铺页，首页用 PDF 尺寸画内页，两处共用同一条下边缘。 */
export const BOOK_W = 1000;

/** cut 按场景页宽 1000 计。返回与传入宽高同单位的可见高度，每页至少保留一半。 */
export function bookPageHeight(width: number, height: number, cut: number): number {
  return cut > 0 ? Math.max(height / 2, height - cut * (width / BOOK_W)) : height;
}
