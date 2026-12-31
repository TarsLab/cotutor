/**
 * 课本朗读和原页动景共用播放位置。讲稿给出分镜时间，合篇、单篇和不同音色取各自的逐句时标。
 */
import type { LandscapeDesign } from '../../schema/book-scene.ts';

/** 课文的题名和署名在一块，正文另起。园地的一题独立录音，只有第一截是题名。 */
export function landscapeTime(times: readonly number[][], title: number, endMs: number, positionMs: number, clock: LandscapeDesign['clock'], story = false): number {
  const cues = clock.marks, count = cues.length - 2;
  // 合篇共用整条录音。四句之后的下一处时标就是下一首的题名，不能让登楼镜头一直延伸到篇末。
  const following = story ? times[title]?.slice(1) ?? [] : times.slice(title + 1).flat();
  if (story && following.length !== count) return 0;
  const verses = following.slice(0, count);
  const marks = [times[title]?.[0], ...verses, following[count] ?? endMs];
  return landscapeInterpolate(marks, cues, positionMs);
}

/** 看图识字省略题名音轨。《日月山川》八字连续读，《春夏秋冬》的四组录音各从零计时。 */
export function pictureLandscapeTime(times: readonly number[], group: number, endMs: number, positionMs: number, clock: LandscapeDesign['clock']): number {
  if (clock.marks.length === 9 && times.length === 8 && group === 0)
    return landscapeInterpolate([...times, endMs], clock.marks, positionMs);
  if (!Number.isInteger(group) || group < 0 || group >= 4 || times.length !== 4 || clock.marks.length !== 17) return 0;
  const start = group * 4;
  return landscapeInterpolate([...times, endMs], clock.marks.slice(start, start + 5), positionMs);
}

function landscapeInterpolate(marks: readonly number[], cues: readonly number[], positionMs: number): number {
  if (marks.length !== cues.length || !marks.every(Number.isFinite) || !Number.isFinite(positionMs)) return 0;
  if (positionMs <= marks[0]) return cues[0];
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
export function landscapeDepth(t: number, clock: LandscapeDesign['clock']): number {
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
