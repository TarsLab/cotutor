/**
 * 《黄山奇石》动景稿。两页共用三张原画拼成的图集，镜头支点用各自原画内的像素。
 * 猴石和右坡在同一张照片里，推近时两者须有不同的倍率，才看得见山谷的纵深。
 */
import { z } from 'zod';

const camera = (x: number, y: number, zoom: number) => z.strictObject({
  origin: z.tuple([z.number().min(0).max(x), z.number().min(0).max(y)]),
  zoom: z.number().min(0).max(zoom),
});
const second = z.number().min(0).max(600);
const interval = z.tuple([second, second]).refine(([start, end]) => start < end, '日光时段有误');

export const PeaksArtSchema = z.strictObject({
  width: z.literal(746), height: z.literal(2514),
  monkey: camera(206, 218, 1.3),
  ridge: camera(448, 342, .4),
  island: camera(746, 1025, .6),
  wall: camera(744, 1025, .8),
  clouds: z.strictObject({ speed: z.number().min(0).max(24), swell: z.number().min(0).max(12) }),
  sun: z.strictObject({
    rise: interval, fade: interval,
    x: z.number().min(75).max(188),
    y: z.number().min(68).max(120),
    radius: z.number().min(10).max(36),
  }).refine(({ rise, fade }) => rise[1] <= fade[0], '日光时段重叠'),
});
export type PeaksArt = z.infer<typeof PeaksArtSchema>;
