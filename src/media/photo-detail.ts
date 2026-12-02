/** 给核对手写答案的老师裁一张原照片的局部。解码在单独的线程，孩子正在说话时也能继续收音。 */
import { readFile, writeFile } from 'node:fs/promises';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Box } from '../schema/index.ts';
import { imageSize } from '../shared/jpeg.ts';

interface Detail { photo: string; box: Box; dest: string }

async function crop({ photo, box, dest }: Detail): Promise<boolean> {
  const bytes = await readFile(photo), size = imageSize(bytes);
  if (!size || size.w * size.h > 16_000_000) return false;
  const { default: jpeg } = await import('jpeg-js');
  const src = bytes[0] === 0xff ? jpeg.decode(bytes, { maxResolutionInMP: 16 }) : (await import('pngjs')).PNG.sync.read(bytes);
  // 框用千分比，四边留少量余量给压着边写的字。
  const left = Math.max(0, Math.floor((box[0] - 8) * src.width / 1000)), right = Math.min(src.width, Math.ceil((box[2] + 8) * src.width / 1000));
  const top = Math.max(0, Math.floor((box[1] - 8) * src.height / 1000)), bottom = Math.min(src.height, Math.ceil((box[3] + 8) * src.height / 1000));
  const width = right - left, height = bottom - top;
  if (width <= 0 || height <= 0) return false;
  const data = Buffer.alloc(width * height * 4);
  for (let row = 0; row < height; row++) {
    const from = ((top + row) * src.width + left) * 4;
    src.data.copy(data, row * width * 4, from, from + width * 4);
  }
  await writeFile(dest, jpeg.encode({ width, height, data }, 94).data);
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
