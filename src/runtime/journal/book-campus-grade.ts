/**
 * 家庭服务按校园原图核对方位和路线。记录单的一对方向可以交换顺序，
 * 两对之间不能重复。观察自己校园时的四处景物没有标准答案。
 */
import type { CampusPlan } from '../../schema/book-activity.ts';
import { campusOptions, type CampusTask } from '../../schema/book-campus-tasks.ts';
import { clues, directions, directionAt, floor, places, sides } from '../../schema/book-campus-material.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import type { BookInk } from '../../schema/index.ts';
import type { RowResult } from './book-reasoning-grade.ts';

function samples(task: CampusTask): string[] {
  switch (task) {
    case 'facing': return ['左', '右', '北'];
    case 'sunrise': return ['东', '西', '北', '南', '北'];
    case 'record': return ['南', '西', '东', '东', '西', '南', '北'];
    case 'makeCard': return sides.map((_, i) => directionAt(1, i));
    case 'rotate': return [...[1, 0, 3, 2].map(i => sides[i]), '南', '西', '东'];
    case 'map': return ['南', '西', '东'];
    case 'plan': return [...places, '操场', '教学楼', '多功能厅', '操场', '图书馆'];
    case 'clues': return [0, 1, 1, 0].map((n, i) => clues[i].options[n]);
    case 'floor': return [1, 0, 1, 1, 0, 1].map((n, i) => floor[i].options[n]);
    case 'host': case 'research': return [];
  }
}

export function campusAnswers(plan: CampusPlan, writes: { at: string; text: string }[]) {
  const expected = samples(plan.task), ids = plan.groups.flat();
  if (expected.length !== ids.length) return;
  if (plan.task === 'record') {
    if (writes.length !== ids.length || writes.some(({ at, text }, i) => at !== ids[i] || text !== expected[i])) return;
  } else if (writes.length || expected.some((value, i) => !campusOptions(plan.task, i).includes(value))) return;
  return expected;
}

export function checkCampusChoice(plan: CampusPlan, cell: string, ink: BookInk['ink'], expected: string): RowResult {
  const index = plan.groups.flat().findIndex(id => plan.page + '.' + id === cell);
  if (index < 0) return { verdict: 'retry', corrections: [cell] };
  const options = campusOptions(plan.task, index);
  return options[decodeMatch(ink, options.length)] === expected
    ? { verdict: 'correct' } : { verdict: 'retry', corrections: [cell] };
}

// 只交了一部分时，保留所有还能补成两对的写法。
const pairs = directions.flatMap((first, i) => [1, 3].map(d =>
  [first, directionAt(i, 2), directionAt(i, d), directionAt(i, d + 2)]));

export function checkCampusRecord(cells: string[], values: (string | undefined)[], expected: string[]): RowResult {
  const unclear = cells.filter((_, i) => values[i] === '?');
  if (unclear.length) return { verdict: 'unclear', corrections: unclear };
  const options = cells.length === 4 ? pairs : [expected];
  if (options.some(row => values.every((v, i) => v === undefined || v === row[i]))) return { verdict: 'correct' };
  return { verdict: 'retry', corrections: cells.filter((_, i) => values[i] !== undefined) };
}
