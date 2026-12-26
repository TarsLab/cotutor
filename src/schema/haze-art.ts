/** 《雾在哪里》的两张原页共用同一根滑杆。海、天、海岸和猫依次隐没，讲稿给出各段的分界。 */
import { z } from 'zod';

const fraction = z.number().positive().lt(1);
const second = z.number().min(0).max(600);
const edge = z.string().max(512).regex(/^M[0-9 LQCHV.,-]+Z$/);

export const HazeArtSchema = z.strictObject({
  width: z.literal(744), height: z.literal(1051),
  hide: z.tuple([fraction, fraction, fraction]).refine(([sea, sky, coast]) => sea < sky && sky < coast, '藏景顺序有误'),
  leave: z.tuple([second, second]).refine(([a, b]) => a < b, '雾消失的时间有误'),
  // 雾孩子消失后，船、太阳、城市依次露出。最后两项是小黑猫出现的起止。
  reveal: z.tuple([second, second, second, second, second]),
  drift: z.number().min(0).max(30),
  boat: z.strictObject({ edge, travel: z.number().min(0).max(55), pitch: z.number().min(0).max(5) }),
  cat: z.strictObject({ edge, tail: edge, wag: z.number().min(0).max(.4) }),
  sun: z.tuple([z.number().min(530).max(670), z.number().min(70).max(146)]),
}).refine(({ leave, reveal }) => reveal.every((t, i) => t > (i ? reveal[i - 1] : leave[1])), '散雾顺序有误');
export type HazeArt = z.infer<typeof HazeArtSchema>;
