/**
 * 随书批改请求的图像由家庭服务准备。用合成笔迹检查整卷复用、白纸和两格答案的拼图位置。
 */
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { workImage } from '../src/runtime/journal/book-work-image.ts';
import type { BookInk } from '../src/schema/index.ts';

type Ink = BookInk['ink'];
const pen: Ink = [[[100, 80], [220, 80], [100, 260]]];
const cells: Ink[] = [pen, [[[100, 80], [220, 260]]]];
const image = { data: Buffer.from('模拟整卷图'), mime: 'image/jpeg' as const };
assert.equal(await workImage(pen, cells, { image, fields: [] }), image);

const merged = await workImage(pen, cells);
assert.ok(merged);
assert.equal(merged.mime, 'image/png');
const { width, height, data } = PNG.sync.read(merged.data);
const dark = (x: number, y: number) => data[(y * width + x) * 4] < 40;
assert.ok(dark(width / 2, 220) && dark(width / 4, 580) && dark(width * .75, 580));
assert.ok(dark(width / 4 - 40, 640) && dark(width * .75 + 40, 640));
assert.ok(!dark(5, 5) && !dark(width - 5, height - 5));
