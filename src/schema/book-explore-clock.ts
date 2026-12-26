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
