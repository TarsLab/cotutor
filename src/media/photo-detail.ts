/**
 * 裁一张原照片的局部:核对手写答案时给老师的题框原图(原大、高质量),首页照片册封面上那张(裁到字、缩到长边 640)。
 * 解码在单独的线程，孩子正在说话时也能继续收音。
 */
import { readFile, rename, writeFile } from 'node:fs/promises';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Box } from '../schema/index.ts';
import { imageSize } from '../shared/jpeg.ts';

interface Detail {
  photo: string;
  box: Box;
  dest: string;
  /** 框四边再留多少千分点(压着边写的字) */
  margin?: number;
  /** 长边超过就缩到这么长(像素) */
  long?: number;
  quality?: number;
  /** 宽高比夹在这个范围里：太高从底下截，太宽两边截 */
  ratio?: readonly [number, number];
}

/** 按面积取平均缩小:照片上的细笔画缩完还连着 */
function shrink(src: Uint8Array, w: number, h: number, w2: number, h2: number): Buffer {
  const out = Buffer.alloc(w2 * h2 * 4);
  for (let y = 0; y < h2; y++) {
    const y0 = Math.floor(y * h / h2), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / h2));
    for (let x = 0; x < w2; x++) {
      const x0 = Math.floor(x * w / w2), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / w2));
      let r = 0, g = 0, b = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * w + xx) * 4;
          r += src[i]; g += src[i + 1]; b += src[i + 2];
        }
      }
      const n = (y1 - y0) * (x1 - x0), o = (y * w2 + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return out;
}

async function crop({ photo, box, dest, margin = 8, long, quality = 94, ratio }: Detail): Promise<boolean> {
  const bytes = await readFile(photo), size = imageSize(bytes);
  if (!size || size.w * size.h > 16_000_000) return false;
  const { default: jpeg } = await import('jpeg-js');
  const src = bytes[0] === 0xff ? jpeg.decode(bytes, { maxResolutionInMP: 16 }) : (await import('pngjs')).PNG.sync.read(bytes);
  // 框用千分比
  let left = Math.max(0, Math.floor((box[0] - margin) * src.width / 1000)), right = Math.min(src.width, Math.ceil((box[2] + margin) * src.width / 1000));
  const top = Math.max(0, Math.floor((box[1] - margin) * src.height / 1000));
  let bottom = Math.min(src.height, Math.ceil((box[3] + margin) * src.height / 1000));
  if (ratio && right > left && bottom > top) {
    const r = (right - left) / (bottom - top);
    if (r < ratio[0]) bottom = top + Math.round((right - left) / ratio[0]);
    else if (r > ratio[1]) {
      const keep = Math.round((bottom - top) * ratio[1]), cut = right - left - keep;
      left += Math.floor(cut / 2); right = left + keep;
    }
  }
  const width = right - left, height = bottom - top;
  if (width <= 0 || height <= 0) return false;
  let data: Buffer = Buffer.alloc(width * height * 4);
  for (let row = 0; row < height; row++) {
    const from = ((top + row) * src.width + left) * 4;
    src.data.copy(data, row * width * 4, from, from + width * 4);
  }
  let w = width, h = height;
  if (long && Math.max(w, h) > long) {
    const k = long / Math.max(w, h);
    const w2 = Math.max(1, Math.round(w * k)), h2 = Math.max(1, Math.round(h * k));
    data = shrink(data, w, h, w2, h2);
    w = w2; h = h2;
  }
  // 先写临时文件再换名：同时来取的不会读到半张
  const tmp = `${dest}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, jpeg.encode({ width: w, height: h, data }, quality).data);
  await rename(tmp, dest);
  return true;
}

if (!isMainThread && workerData?.task === 'photo-detail') {
  parentPort!.postMessage(await crop(workerData.detail).catch(() => false));
}

export function cropPhotoDetail(detail: Detail): Promise<boolean> {
  return new Promise(resolve => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { task: 'photo-detail', detail } });
    worker.once('message', ok => resolve(ok === true));
    worker.once('error', () => resolve(false));
    worker.once('exit', () => resolve(false));
  });
}
