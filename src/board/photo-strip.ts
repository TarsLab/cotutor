/** 作业本展开白纸条时，超出本张照片的部分占一段临时纸面。舞台和老师共用这段位置，照片、记号与笔迹仍按原纸面存。 */
import type { Box, PhotoSpace } from '../schema/index.ts';

export function photoStripSpace(photos: readonly Box[], anchor: Box, bottom: number): PhotoSpace | null {
  const middle = (anchor[1] + anchor[3]) / 2;
  const host = photos.find(b => b[1] <= middle && middle <= b[3]);
  return host && bottom > host[3] ? { after: host[3], height: bottom - host[3] } : null;
}

/** 日期条可能紧贴照片底边。题框和笔画用自身的中点或落笔点决定整块的归属。 */
export function paperOffset(space: PhotoSpace | null, y: number): number {
  return space && y >= space.after ? space.height : 0;
}

export function paperBox(space: PhotoSpace | null, b: Box): Box {
  const dy = paperOffset(space, (b[1] + b[3]) / 2);
  return dy ? [b[0], b[1] + dy, b[2], b[3] + dy] : b;
}

/** 收放、转屏与续课时把窗中心放回同一位置；已有的视窗没有记录纸条时按原照片还原。 */
export function restorePhotoY(y: number, prev: PhotoSpace | null, next: PhotoSpace | null): number {
  if (prev?.after === next?.after && prev?.height === next?.height) return y;
  if (prev && next && prev.after === next.after && y >= prev.after && y < prev.after + prev.height)
    return next.after + Math.min(y - prev.after, next.height);
  const original = prev ? y - Math.min(prev.height, Math.max(0, y - prev.after)) : y;
  return original + paperOffset(next, original);
}

/** 窗两端还原到照片的位置。整扇窗在加出来的纸面内时高度为零，不能据此认到下一张的题。 */
export function photoWindow(space: PhotoSpace | null, b: Box): Box {
  if (!space) return b;
  const y = (v: number): number => v - Math.max(0, Math.min(space.height, v - space.after));
  return [b[0], y(b[1]), b[2], y(b[3])];
}
