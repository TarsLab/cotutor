/**
 * 数学课本随动作播放的短句。舞台和服务端按小问读取同一代题稿，旧包保留原有用词。
 * 分开准备每个累计数、算式、口诀和结论，让画面跟着老师的语速推进，不用猜整句的断点。
 */
import type { BookFollow } from './book-explanation.ts';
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
const gridGestures = {
  rows: [...'一二三四五六七八', '两个八', '三个八', '四个八', ...GRID_TOTALS],
  slide: ['排齐了，还是四个八。'],
  stair: ['转了四分之一圈。', '拼成了正方形，五个五。'],
};
export const gridCues = (['rows', 'slide', 'stair'] as const).map(mode => [...new Set([
  ...gridGestures[mode], GRID_EQUATIONS[mode], GRID_FACTS[mode], GRID_ENDINGS[mode],
])]);
export const GRID_CUES = [...new Set(gridCues.flat())];

/** 方格教具按原动作定位一句。换稿后两句话可能相同，必须在配音去重前定位。 */
export function gridSpeech(index: number, cue: string, script?: BookFollow) {
  const entry = script?.entries[index];
  return entry?.kind === 'grid' ? entry.cues[gridCues[index].indexOf(cue)] : cue;
}

/** 服务端和舞台按同样的顺序去重。同一个数在小问内出现多次也只准备一份声音。 */
export function pageCues(zone: string, start?: number, follow?: BookFollow): string[] {
  if (!Object.hasOwn(PAGE_STARTS, zone)) return [];
  const starts = PAGE_STARTS[zone];
  if (start !== undefined && !starts.includes(start)) return [];
  if (follow) {
    const entries = start === undefined ? follow.entries : follow.entries.slice(starts.indexOf(start), starts.indexOf(start) + 1);
    return [...new Set(entries.flatMap(entry => entry.kind === 'grid' ? entry.cues :
      entry.frames.flatMap(frame => [frame.speech, ...frame.counts ?? []])))];
  }
  if (zone === SQUARES_ZONE) return start === undefined ? GRID_CUES : gridCues[starts.indexOf(start)];
  const cues = new Set<string>();
  for (const at of start === undefined ? starts : [start]) {
    for (const frame of lessonFrames(zone, at)) {
      if (frame.speech) cues.add(frame.speech);
      for (const n of frame.counts ?? []) cues.add(n);
    }
    for (const frame of pageGuide(zone, at)?.frames ?? []) {
      if ('speech' in frame) cues.add(frame.speech);
    }
  }
  return [...cues];
}
