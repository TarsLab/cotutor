/**
 * 钟面和经过时间共用秒数。时针随分针连续前进，12 时和跨整点按同一套刻度读。
 * 跟学画面只接收出发时刻与拨动的长度，制稿另对照示范和原格的含义。
 */
import type { ExploreTool, ExplorePart } from './book-explore-source.ts';
import type { Point } from './book-lesson-story.ts';

export type ClockTool = Extract<ExploreTool, { kind: 'clock' }>;
export type Hand = 'hour' | 'minute' | 'second';
export const turnLength: Record<Hand, number> = { hour: 43200, minute: 3600, second: 60 };
export function clockTime(seconds: number) {
  const time = ((Math.round(seconds) % 43200) + 43200) % 43200;
  const hour = Math.floor(time / 3600) || 12, minute = Math.floor(time / 60) % 60, second = time % 60;
  return { hour, minute, second };
}
export function timeLabel(seconds: number, withSeconds = false) {
  const { hour, minute, second } = clockTime(seconds);
  return hour + ':' + String(minute).padStart(2, '0') + (withSeconds ? ':' + String(second).padStart(2, '0') : '');
}
export function clockPoint(turn: number, radius: number, cx = 221, cy = 170): Point {
  const angle = turn * Math.PI * 2;
  return [cx + Math.sin(angle) * radius, cy - Math.cos(angle) * radius];
}
export function turnDelta(from: number, to: number) {
  const diff = to - from;
  return diff > .5 ? diff - 1 : diff < -.5 ? diff + 1 : diff;
}
// 滑块分两次拖。整小时先数短针走过的大格，整五分先数分针的大格，
// 大格数为奇数时多拨一格再停。两段轨迹、停住时的读数和手势提示须用同一个分点。
export function clockTrack(t: ClockTool) {
  const minutes = t.mode === 'span' ? t.minutes ?? 0 : 0;
  const hours = minutes >= 120 && minutes % 60 === 0;
  const unit = hours ? 60 : minutes >= 10 && minutes % 5 === 0 ? 5 : 1;
  const split = minutes > 1 ? Math.ceil(minutes / unit / 2) * unit / minutes : .5;
  const xs = [442, 442 + 294 * split, 736] as const;
  return { hours, split, xs };
}

// 手指没到下一分钟时，经过时间和钟面都只数走完的分钟。全程仅一分钟时，半程要读秒。
export function clockDuration(t: ClockTool, seconds: number) {
  const passed = Math.round(seconds);
  if (t.minutes === 1 && passed % 60) return passed + ' 秒';
  const minutes = Math.floor(passed / 60);
  if (!clockTrack(t).hours) return minutes + ' 分';
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return !m ? h + ' 小时' : h ? h + ' 时 ' + m + ' 分' : m + ' 分';
}
export function clockFacts(t: ClockTool) {
  const start = t.hour * 3600 + t.minute * 60 + (t.second ?? 0);
  const elapsed = t.mode === 'span' ? (t.minutes ?? 0) * 60
    : t.mode === 'minute' || t.mode === 'hour' || t.mode === 'second' ? turnLength[t.mode] : 0;
  const end = start + elapsed;
  const demo = t.mode === 'ticks' ? '12×5＝60（小格）' : t.mode === 'parts' ? '时针、分针、秒针'
    : t.mode === 'read' ? timeLabel(start) + '　' + t.hour + '时' + (t.minute ? t.minute + '分' : '整')
    : t.mode === 'hour' ? '时针一圈＝12小时' : t.mode === 'minute' ? '分针一圈＝60分＝1时'
    : t.mode === 'second' ? '秒针一圈＝60秒＝1分'
    : timeLabel(start) + '→' + timeLabel(end) + '　经过' + (elapsed % 3600 ? elapsed / 60 + '分' : elapsed / 3600 + '小时');
  return { start, elapsed, end, demo };
}
export function clockValue(t: ClockTool, role: NonNullable<ExplorePart['slots'][number]['role']>) {
  const { end, elapsed } = clockFacts(t);
  const { hour, minute } = clockTime(end);
  switch (role) {
    case 'hour': return String(hour);
    case 'minute': return String(minute);
    case 'elapsedMinutes': return String(elapsed / 60);
    case 'elapsedHours': return String(elapsed / 3600);
    case 'elapsedSeconds': return String(elapsed);
    case 'hourMarks': return '12';
    case 'ticksPerMark': return '5';
    case 'ticks': return '60';
  }
}
