/**
 * 数学课本随动作播放的短句。服务端只合成这张表，舞台按原句取单声道 PCM16。
 * 分开准备每个累计数、算式、口诀和结论，让画面跟着老师的语速推进，不用猜整句的断点。
 */
import { lessonFrames } from './book-lesson-steps.ts';
import { pageGuide } from './book-page-steps.ts';
import { PAGE_STARTS, SQUARES_ZONE } from './book-squares.ts';

export const GRID_TOTALS = ['八', '十六', '二十四', '三十二'];
export const GRID_EQUATIONS = {
  rows: '四个八相加，可以写成八乘四。',
  slide: '只是挪了位置，一个也没多，一个也没少，还是八乘四。',
  stair: '每排五个，一共五排，写成五乘五。',
};
export const GRID_FACTS = { rows: '四八三十二。', slide: '四八三十二。', stair: '五五二十五。' };
export const GRID_ENDINGS = {
  rows: '一共有三十二个小正方形。',
  slide: '还是三十二个小正方形。',
  stair: '一共有二十五个小正方形。',
};
export const GRID_CUES = [...new Set([
  ...'一二三四五六七八', '两个八', '三个八', '四个八',
  '排齐了，还是四个八。', '转了四分之一圈。', '拼成了正方形，五个五。',
  ...GRID_TOTALS, ...Object.values(GRID_EQUATIONS), ...Object.values(GRID_FACTS), ...Object.values(GRID_ENDINGS),
])];
export const GRID_HZ = 24000;

/** 播哪一题只取那一题，原来的三图保留原缓存键。 */
export function pageCues(zone: string) {
  if (zone === SQUARES_ZONE) return GRID_CUES;
  const cues = new Set<string>();
  if (Object.hasOwn(PAGE_STARTS, zone)) for (const start of PAGE_STARTS[zone]) {
    for (const frame of lessonFrames(zone, start)) if (frame.speech) cues.add(frame.speech);
    for (const frame of pageGuide(zone, start)?.frames ?? []) {
      if ('speech' in frame) cues.add(frame.speech);
    }
  }
  return [...cues];
}
