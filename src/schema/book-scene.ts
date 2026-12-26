/**
 * 随书动景的制作与安装契约。课文、原页和题区三处对齐，单篇与合篇共用一份稿。
 * 只接受已实现的绘制参数和本机素材摘要。时间单位为秒，距离为 0～1，图层用无字底图像素。
 */
import { z } from 'zod';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const label = z.string().trim().min(1).max(32);
const unit = z.number().min(0).max(1);
const time = z.number().min(0).max(600);
const size = z.int().min(1).max(4096);
const pixel = z.number().min(0).max(4096);
const span = z.tuple([time, time]).refine(([a, b]) => b > a, '结束须晚于开始');
const point = z.tuple([pixel, pixel]);
const plane = z.strictObject({ origin: point, zoom: z.number().min(0).max(5), power: z.number().positive().max(5) });
const envelope = z.tuple([time, time, time, time]).refine(([a, b, c, d]) => a < b && b <= c && c < d, '渐入渐出时间有误');
const track = z.strictObject({
  loop: span, gain: unit, smooth: z.number().positive().max(1),
  // 每一项在指定的远近区间平滑增加一段音量。
  ramps: z.array(z.tuple([unit, unit, unit]).refine(([a, b]) => a < b)).max(8),
}).refine(t => t.ramps.reduce((n, r) => n + r[2], t.gain) <= 1, '水声音量过大');

export const LandscapeDesignSchema = z.strictObject({
  renderer: z.literal('waterfall'),
  // 按题名、逐句和结尾换算成分镜时间，保留读完后的收镜。
  clock: z.strictObject({
    marks: z.array(time).min(3).max(128), end: time, initial: unit,
    moves: z.array(z.tuple([time, time, z.number().min(-1).max(1)])).max(64),
  }).refine(({ marks, end, moves }) => marks[0] === 0 && marks.at(-1)! <= end &&
    marks.every((v, i) => !i || v > marks[i - 1]) && moves.every(([a, b]) => a < b && b <= end), '分镜时间有误'),
  slider: z.strictObject({
    label, left: label, right: label, dragWidth: z.number().min(.05).max(1),
    // 原书等宽 1000 的页坐标。避开题名、诗句、页边和额外点读框。
    area: z.tuple([pixel, pixel, pixel, pixel]), exclude: z.tuple([pixel, pixel, pixel, pixel]),
  }).refine(s => [s.area, s.exclude].every(([l, t, r, b]) => l < r && t < b && r <= 1000), '滑动区域有误'),
  art: z.strictObject({
    width: size, height: size, crop: z.strictObject({ x: pixel, y: pixel, w: pixel.positive(), h: pixel.positive() }),
    mountain: plane, village: plane.extend({ top: size, feather: size }),
    water: z.string().max(1024).regex(/^M[0-9 QCL.,-]+Z$/),
    drops: z.int().positive().max(600), sun: envelope, mistRise: span, stars: envelope,
  // PDF 出血裁框按百分之一像素记，边界按整像素核对。
  }).refine(({ crop, width, height, village }) => Math.round(crop.x + crop.w) <= width && Math.round(crop.y + crop.h) <= height &&
    village.top + village.feather <= height, '裁框或村落超出底图'),
  sound: z.strictObject({ gain: unit, far: track, near: track }),
});
export type LandscapeDesign = z.infer<typeof LandscapeDesignSchema>;

export const BookSceneSchema = z.strictObject({
  v: z.literal(1), page: z.int().positive(), entry: z.string().min(1).max(200),
  zone: z.string().min(1).max(160), anchor: hash,
  assets: z.strictObject({ ink: hash, far: hash, near: hash }),
  design: LandscapeDesignSchema,
});
export type BookScene = z.infer<typeof BookSceneSchema>;
