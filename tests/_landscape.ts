/** 给动景的时标、朗读和逐笔图层测试提供同一份分镜，运行中的课本只读本册讲稿。 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { BookScene, LandscapeDesign } from '../src/schema/book-scene.ts';
import { GuideResourceSchema } from '../src/schema/textbook-guides.ts';
import { animationRenderers } from '../src/schema/scene-renderers.ts';

export function sceneResource(scene: BookScene) {
  const { anchor, zone, page, entry, design: { renderer: kind } } = scene;
  const ref = { sha256: anchor, bytes: 100 };
  return GuideResourceSchema.parse({ ...ref, kind, ...(Object.hasOwn(animationRenderers, kind) && { animation: 3 }),
    assets: { ink: ref, near: ref, far: ref }, targets: [{ unit: 'sample', page, zone, entry, anchor }] });
}

const png = z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/);
const mp3 = z.string().regex(/^data:audio\/mpeg;base64,[A-Za-z0-9+/]+={0,2}$/);
const art = z.strictObject({ version: z.literal(1), ink: png, far: mp3, near: mp3 });
const media = z.union([art, art.extend({ sheet: png, voice: mp3 })]);

/** 探针从本地作者素材中只取原页所需的图声，逐项核对本篇分镜登记的摘要。 */
export async function readLandscape(file: string, scene: BookScene) {
  const input = await readFile(file, 'utf8');
  const result = media.safeParse(JSON.parse(input));
  if (!result.success) return null;
  const { version, ink, far, near } = result.data;
  for (const key of ['ink', 'far', 'near'] as const) {
    const digest = createHash('sha256').update(result.data[key].split(',')[1], 'base64').digest('hex');
    if (digest !== scene.assets[key]) return null;
  }
  return { version, ink, far, near, design: scene.design, page: scene.page };
}

export const waterfallDesign: LandscapeDesign = {
  renderer: 'waterfall',
  clock: {
    marks: [0, 4, 7.04, 10.16, 12.88, 16.3], end: 18, initial: 0.1,
    moves: [[0.2,4.5,0.23],[5.9,8.7,-0.21],[9.94,12.53,0.79],[12.67,14.78,-0.73],[15,17.5,-0.08]],
  },
  slider: { label: '离瀑布的远近', left: '远看', right: '走近', dragWidth: 0.42, area: [48,65,952,1300], exclude: [295,240,695,825] },
  art: {
    width: 743, height: 1060, crop: { x: 11.92, y: 13.35, w: 731.09, h: 1033.18 },
    mountain: { origin: [625,709], zoom: 1.34, power: 1.25 },
    village: { origin: [605,763], zoom: 1.58, power: 1, top: 732, feather: 40 },
    water: 'M601 325 Q622 305 637 327 L619 344 Q649 347 652 389 Q664 468 655 550 Q662 683 653 782 L590 791 Q603 595 595 530 Q613 418 599 359 L610 351Z',
    drops: 265, sun: [3.55,4.8,7.22,9.1], mistRise: [4.7,7.8], stars: [12.88,13.55,15.85,17.28],
  },
  sound: {
    gain: 0.71,
    far: { loop: [0.24,16.44], gain: 0.09, smooth: 0.12, ramps: [[0.06,0.26,0.2]] },
    near: { loop: [0.24,6.24], gain: 0, smooth: 0.1, ramps: [[0.08,0.26,0.075],[0.29,0.93,0.51]] },
  },
};
