/**
 * 长度与身体尺的家庭服务核对。量图用图上标出的刻度，画线看两端的距离，实物记录不核对。
 * 识图只抄原书格和附卷里的手写值。勾选、连点和尺上的操作由家庭服务从原笔直接还原。
 */
import type { LengthLessonPlan } from '../../schema/book-activity.ts';
import { decodeSpan, distanceQuestions, fitMatch, fitObjects, fitTargets, golombTicks } from '../../schema/book-distance-material.ts';
import { distanceLayouts, type DistanceTask } from '../../schema/book-distance-tasks.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import type { BookInk } from '../../schema/index.ts';
import type { RowResult } from './book-reasoning-grade.ts';

function samples(task: DistanceTask): (string | number)[] {
  const options = (indices: number[]) => indices.map((n, i) => distanceQuestions[task]![i].options[n]);
  switch (task) {
    case 'clothing': return options([1, 0, 1]);
    case 'stride': return options([0, 1]);
    case 'bodyUnits': return options([0, 1, 1, 0, 1, 0, 1]);
    case 'fit': return fitObjects.map((_, i) => fitTargets[fitMatch.column(i)]);
    case 'heads': return [4, 5, 6, 7, 8];
    case 'ancient': return options([1, 0, 1]);
    case 'bodyRecord': case 'partners': case 'objectRecord': return [];
    case 'spans': return options([1, 1, 0]);
    case 'centimeter': return [5];
    case 'pencil': return [8];
    case 'align': return options([0, 1, 2]);
    case 'fingers': return [5, 10];
    case 'board': return options([1, 0, 1]);
    case 'meter': return [10, 100];
    case 'bench': return ['√', '留白', '留白', '√', '√', '留白'];
    case 'footprints': return [4, 4];
    case 'longest': return [1];
    case 'compare': return ['＞', '＝', '＜'];
    case 'crayon': return [4, 4 - 1];
    case 'readings': return ['留白', '√', '√'];
    case 'cut': return [100, 30 / 10, 100 - 30];
    case 'tools': return options([0, 1, 2, 3]);
    case 'tilt': return options([0, 2, 1]);
    case 'draw': return [3];
    case 'straight': return options([1, 0, 0, 1]);
    case 'sides': return [4, 3, 4];
    case 'boat': return ['连线', '连线', '连线', 3];
    case 'copy': return [6];
    case 'flag': return [3, 5, 10];
    case 'pole': return options([0, 1]);
    case 'units': return ['厘米', '米', '厘米'];
    case 'blocks': return [12, 12];
    case 'objects': return ['厘米', '厘米', '米', '米'];
    case 'crossing': return [6];
    case 'recall': return [100, 4 - 1];
    case 'strips': return [3, 8 - 2];
    case 'clip': return [3, 6];
    case 'rectangle': return [3, 3, 2, 2, 2, 2, 2, 2];
    case 'count': return [5, 6, 5];
    case 'chooseUnit': return ['厘米', '厘米', '米', '厘米', '米', '米'];
    case 'half': return [3 * 2, 3 * 2 * 2];
    case 'golomb': return [1, 2, 3, 4, 5, 6];
    case 'pace': case 'height': case 'rope': case 'estimate': case 'edges':
    case 'organize': case 'practice': case 'chain': case 'reflection': return [];
  }
}

/** 两次示范可以回到同一格。核对格名、次数和内容，不能要求勾选题向空白处写字。 */
export function distanceAnswers(plan: LengthLessonPlan, writes: { at: string; text: string }[]) {
  const expected = samples(plan.task).map(String);
  const ids = plan.groups.flat();
  if (ids.length !== expected.length) return;
  const printed = ids.slice(0, distanceLayouts[plan.task].printed);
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
export function distanceMark(task: DistanceTask, index: number, ink?: BookInk['ink']): Mark | undefined {
  const { mode } = distanceLayouts[task];
  if (mode === 'select') {
    const options = distanceQuestions[task]?.[index]?.options;
    const value = options?.[decodeMatch(ink, options.length)];
    if (value) return { value };
  }
  if (mode === 'match') {
    const value = fitTargets[decodeMatch(ink, fitTargets.length)];
    if (value && fitObjects[index]) return { value, detail: '连到了“' + value + '”' };
  }
  if (mode === 'check') {
    const check = readCheck(ink);
    if (check !== undefined) return { value: check ? '√' : '留白' };
  }
  if (mode === 'tick') {
    const tick = decodeMatch(ink, task === 'flag' ? 13 : 12);
    if (tick >= 0) return { value: String(tick), detail: '点了刻度' + tick };
  }
  if (mode === 'join') {
    if (index < 3) return readCheck(ink) ? { value: '连线', detail: '连了' + ['上下', '上右', '右下'][index] + '两个点' } : undefined;
    const n = decodeMatch(ink, 4);
    if (n >= 0) return { value: String(n + 1), detail: '选了' + (n + 1) + '条' };
  }
  if (mode === 'line') {
    const ends = decodeSpan(ink);
    if (!ends || !ends.every(v => task === 'golomb' ? golombTicks.includes(v) : v <= 10)) return;
    const [a, b] = ends;
    return { value: String(Math.abs(a - b)), detail: '选了刻度' + a + '和' + b };
  }
}

export function checkDistance(cell: string, value: string | undefined, expected: string): RowResult {
  if (value === expected) return { verdict: 'correct' };
  return { verdict: value === '?' ? 'unclear' : 'retry', corrections: [cell] };
}
