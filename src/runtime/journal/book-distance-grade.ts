/**
 * 长度与身体尺的家庭服务核对。量图用图上标出的刻度，画线看两端的距离，实物记录不核对。
 * 识图只抄原书格和附卷里的手写值。勾选、连点和尺上的操作由家庭服务从原笔直接还原。
 */
import { valuesBySlot } from '../../schema/book-exercise-slots.ts';
import type { LengthLessonPlan } from '../../schema/book-activity.ts';
import { decodeSpan, sailEdges, sailOrder } from '../../schema/book-distance-material.ts';
import { distanceLayouts } from '../../schema/book-distance-tasks.ts';
import { distanceValues } from '../../schema/book-distance-values.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import type { BookInk } from '../../schema/index.ts';
import type { RowResult } from './book-reasoning-grade.ts';

/** 两次示范可以回到同一格。核对格名、次数和内容，不能要求勾选题向空白处写字。 */
export function distanceAnswers(plan: LengthLessonPlan, writes: { at: string; text: string }[], key?: string[]) {
  const values = distanceValues(plan, key);
  const ids = plan.groups.flat(), layout = distanceLayouts[plan.task];
  if (!values || ids.length !== values.length) return;
  const expected = layout.list ? valuesBySlot(plan, values) : values;
  const printed = layout.list ? ids : ids.slice(0, layout.printed);
  const remaining = new Map(printed.map((id, i) => [id, expected[i] === '留白' ? 0 : plan.task === 'crossing' ? 2 : 1]));
  for (const { at, text } of writes) {
    const left = remaining.get(at);
    if (!left || expected[ids.indexOf(at)] !== text) return;
    remaining.set(at, left - 1);
  }
  if ([...remaining.values()].some(n => n !== 0)) return;
  return expected;
}

type Mark = { value: string; detail?: string };
export function distanceMark({ task, material: m }: LengthLessonPlan, index: number, ink?: BookInk['ink']): Mark | undefined {
  const { mode } = distanceLayouts[task];
  if ('questions' in m) {
    const options = m.questions[index]?.options;
    const value = options?.[decodeMatch(ink, options.length)];
    if (value) return { value };
  }
  if (task === 'fit') {
    const value = m.targets[decodeMatch(ink, m.targets.length)];
    if (value && m.sources[index]) return { value, detail: '连到了“' + value + '”' };
  }
  if (mode === 'check') {
    const check = readCheck(ink);
    if (check !== undefined) return { value: check ? '√' : '留白' };
  }
  if (task === 'flag' || task === 'fingers') {
    const tick = decodeMatch(ink, m.end + 1);
    if (tick >= 0) return { value: String(tick), detail: '点了刻度' + tick };
  }
  if (task === 'boat') {
    const edge = sailEdges[index];
    if (edge) return readCheck(ink) ? { value: '连线', detail: '连了' + edge.map(j => m.labels[sailOrder[j]]).join('') + '两个点' } : undefined;
    const n = m.options[decodeMatch(ink, m.options.length)];
    if (n !== undefined) return { value: String(n), detail: '选了' + n + '条' };
  }
  if (task === 'golomb' || task === 'draw' || task === 'copy') {
    const ends = decodeSpan(ink);
    if (!ends || !ends.every(v => task === 'golomb' ? m.ticks.includes(v) : v <= m.end)) return;
    const [a, b] = ends;
    return { value: String(Math.abs(a - b)), detail: '选了刻度' + a + '和' + b };
  }
}

export function checkDistance(cell: string, value: string | undefined, expected: string): RowResult {
  if (value === expected) return { verdict: 'correct' };
  return { verdict: value === '?' ? 'unclear' : 'retry', corrections: [cell] };
}
