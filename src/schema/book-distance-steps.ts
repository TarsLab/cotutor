/**
 * 长度课入口与可见答格。连续描线、量边时按已经走过的动作记帮助，
 * 观察自己的实物只教量法，不设示范值。反复回看同一读数仍记到原来的格。
 */
import type { LengthLessonPlan } from './book-activity.ts';
import type { DistanceMaterial } from './book-distance-source.ts';
import type { DistanceTask } from './book-distance-tasks.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { scales } from './book-distance-scales.ts';
import { lines } from './book-distance-lines.ts';
import { observe } from './book-distance-observe.ts';
import { units } from './book-distance-units.ts';
import { bodyLessons } from './book-body-steps.ts';
export type { DistancePicture } from './book-distance-board.ts';

type Lessons = { [K in DistanceTask]: (i: number, m: DistanceMaterial[K]) => LessonLayout };
const lessons: Lessons = { ...scales, ...lines, ...observe, ...units, ...bodyLessons };
export function distanceLayoutSteps<K extends DistanceTask>({ task, material }: { task: K; material: DistanceMaterial[K] }, i: number) {
  return lessons[task](i, material);
}

export function distanceReveal(plan: LengthLessonPlan, i: number, step: number) {
  const { fields, task, page } = plan;
  if (!fields[i] || !plan.groups.length) return [];
  const frame = distanceLayoutSteps(plan, i).frames[step];
  if (!frame) return [];
  const end = !!frame.demo;
  let seen = end ? fields[i] : [];
  if (task === 'boat' && (i === 0 || i === 4)) seen = [0, 1, 2, 3].slice(0, end ? 4 : step);
  if (task === 'flag' && (i === 0 || i === 4)) seen = (i ? [0, 1, 2] : [0]).slice(0, Math.max(0, step - 1));
  if (task === 'rectangle') seen = fields[i].slice(0, step);
  if (task === 'half' && i === 2 && step) seen = end ? [0, 1] : [0];
  if (task === 'cut' && i === 2 && step) seen = end ? [1, 2] : [1];
  if (plan.task === 'golomb' && !i && step) {
    const { ticks, lengths } = plan.material;
    seen = [ticks[1] - ticks[0], ticks[2] - ticks[1]].slice(0, step).map(d => lengths.indexOf(d));
  }
  if (end) {
    switch (task) {
      case 'centimeter': if (i === 6) seen = [0]; break;
      case 'pencil': if (i === 1) seen = [0]; break;
      case 'fit': if (!i) seen = [0]; break;
      case 'ancient': if (i === 3) seen = [1, 2]; break;
      case 'fingers': if (!i) seen = [0]; break;
      case 'meter': if (i >= 3) seen = [0, 1]; break;
      case 'footprints': seen = [Math.floor(i / 2)]; break;
      case 'crayon': case 'strips': seen = [Math.floor(i / 2)]; break;
      case 'draw': if (i !== 1) seen = [0]; break;
      case 'copy': seen = [0]; break;
      case 'pole': seen = i === 2 ? [0] : i === 4 ? [0, 1] : [1]; break;
      case 'units': if (i === fields.length - 1) seen = fields[1]; break;
    }
  }
  const ids = plan.groups.flat();
  return seen.map(id => page + '.' + ids[id]);
}
