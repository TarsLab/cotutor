/**
 * 课本朗读和原页动景共用播放位置。讲稿给出分镜时间，合篇、单篇和不同音色取各自的逐句时标。
 * 只装过本机 .canvas.json 的家庭没有随书动景。保留首版素材固有的分镜作为旧包回退，不与新稿合并。
 */
import type { LandscapeDesign } from '../../schema/book-scene.ts';

export const legacyLandscape: LandscapeDesign = {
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

/** 课文的题名和署名在一块，正文另起。园地的一题独立录音，只有第一截是题名。 */
export function landscapeTime(times: readonly number[][], title: number, endMs: number, positionMs: number, clock = legacyLandscape.clock, story = false): number {
  const cues = clock.marks, count = cues.length - 2;
  // 合篇共用整条录音。四句之后的下一处时标就是下一首的题名，不能让登楼镜头一直延伸到篇末。
  const following = story ? times[title]?.slice(1) ?? [] : times.slice(title + 1).flat();
  if (story && following.length !== count) return 0;
  const verses = following.slice(0, count);
  const marks = [times[title]?.[0], ...verses, following[count] ?? endMs];
  if (verses.length !== count || !marks.every(Number.isFinite) || positionMs <= marks[0]) return 0;
  for (let i = 1; i < marks.length; i++) {
    if (positionMs >= marks[i]) continue;
    const f = (positionMs - marks[i - 1]) / (marks[i] - marks[i - 1]);
    return cues[i - 1] + (cues[i] - cues[i - 1]) * f;
  }
  return cues[cues.length - 1];
}

function landscapeEase(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 每段给出起止时间与远近变化量。两段可重叠，手动调节后再跟读仍能跳回任意位置。 */
export function landscapeDepth(t: number, clock = legacyLandscape.clock): number {
  let d = clock.initial;
  for (const [a, b, delta] of clock.moves) d += delta * landscapeEase(a, b, t);
  return Math.min(1, Math.max(0, d));
}

/** 镜头远近决定声源强弱，朗读位置决定此时能否听见。暂停只冻结分镜，循环仍向前播放。 */
export function landscapeGain(distance: number, track: LandscapeDesign['sound']['far'], time = 0): number {
  let gain = track.gain;
  for (const [a, b, delta] of track.ramps) gain += delta * landscapeEase(a, b, distance);
  // 讲稿校验给十进制音量累加留下浮点余量，送到 Web Audio 前收回到合法区间。
  gain = Math.min(1, Math.max(0, gain));
  if (!track.cues) return gain;
  let [from, level] = track.cues[0];
  for (let i = 1; i < track.cues.length; i++) {
    const [to, next] = track.cues[i];
    if (time < to) return gain * (level + (next - level) * landscapeEase(from, to, time));
    from = to;
    level = next;
  }
  return gain * level;
}
