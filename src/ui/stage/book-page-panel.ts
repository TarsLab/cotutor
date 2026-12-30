/**
 * 原图跟学的随书程序只回报当前纸面的展示信息、动作范围和当前小问内的声音序号。
 * 独立核对这些状态，不能把随书局面中的自由文本当作语音、笔迹或提问进度。
 */
import { SQUARE_PHASES, type SquareProgress, type SquarePhase } from '../../schema/book-squares.ts';
import type { Action, Point } from '../../schema/book-lesson-story.ts';
import type { GuideArea } from './book-guide-gesture.ts';

export type PagePanel = {
  illustration: string; layout?: string; label?: string; phase?: string; step: number | string;
  row?: number; demo?: string; ready: boolean; first?: number; played: number; advanced?: number;
  progress?: SquareProgress; audio?: { cue: number; ms: number; trace?: boolean };
  surface?: { label?: string; direction?: string; gesture?: { action: Action; area: GuideArea } };
};

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown, max: number, min = 0) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const tag = (v: unknown) => typeof v === 'string' && /^[a-z0-9-]{1,64}$/.test(v);
const text = (v: unknown) => v === undefined || typeof v === 'string' && v.length <= 512;
const edge = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= 8192;
const point = (v: unknown): v is Point => Array.isArray(v) && v.length === 2 && v.every(edge);

function gesture(v: unknown) {
  if (!object(v) || !object(v.action) || !object(v.area)) return false;
  const { gesture, from, to } = v.action, { left, top, right, bottom } = v.area;
  return (gesture === 'drag' || gesture === 'swipe') && point(from) && point(to) &&
    Math.hypot(from[0] - to[0], from[1] - to[1]) >= 1 &&
    edge(left) && edge(top) && edge(right) && edge(bottom) && left < right && top < bottom;
}

export function pagePanel(v: unknown, lines: number): PagePanel | undefined {
  if (!object(v) || !tag(v.illustration) || !tag(v.step) && !integer(v.step, 63) || typeof v.ready !== 'boolean' ||
      v.layout !== undefined && (!tag(v.layout) || !String(v.layout).startsWith('bk-')) || !text(v.label) ||
      v.demo !== undefined && !tag(v.demo) || v.phase !== undefined && !tag(v.phase) ||
      v.row !== undefined && !integer(v.row, 5, 1) || v.first !== undefined && !integer(v.first, lines - 1) ||
      !integer(v.played, 160) || v.advanced !== undefined && !integer(v.advanced, 160)) return;
  const { audio, surface, progress } = v;
  if (audio !== undefined && (!object(audio) || !integer(audio.cue, lines - 1) || !integer(audio.ms, 15000) ||
      audio.trace !== undefined && typeof audio.trace !== 'boolean' || v.played === 160 || v.ready)) return;
  if (surface !== undefined && (!object(surface) || !text(surface.label) ||
      surface.direction !== undefined && !tag(surface.direction) ||
      surface.gesture !== undefined && (!gesture(surface.gesture) || audio || v.ready || v.advanced === 160))) return;
  if (progress !== undefined && (!object(progress) || !SQUARE_PHASES.includes(progress.phase as SquarePhase) ||
      Object.keys(progress).some(k => !['phase', 'step', 'row', 'lit', 'spoken'].includes(k)) ||
      progress.step !== undefined && !integer(progress.step, 63) || progress.row !== undefined && !integer(progress.row, 5, 1) ||
      progress.lit !== undefined && !integer(progress.lit, 9) || progress.spoken !== undefined && !integer(progress.spoken, 9))) return;
  return v as PagePanel;
}
