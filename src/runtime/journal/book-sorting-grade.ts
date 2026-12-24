/**
 * 分类与整理的家庭端核对。固定分类从题图重数，涂圈、选图和分纽扣直接读原笔。
 * 自定标准的表格另按孩子写出的各类核对，示范分法只用于检查教材与答卷是否同版。
 */
import type { SortingPlan } from '../../schema/book-activity.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import { sortingMark, type SortingTask } from '../../schema/book-sorting-tasks.ts';
import { balloons, buttonBoxes, buttons, cards, leafNames, leaves, pairRows, people, signs, vegetables,
  vegetableNames, vehicles, votes } from '../../schema/book-sorting-material.ts';
import type { BookInk } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import type { AnswerSheet } from './book-hand-in.ts';
import type { RowResult } from './book-reasoning-grade.ts';
import { matchesCount, readSortingTable } from './book-sorting-table.ts';

function samples(task: SortingTask): (number | string)[] {
  switch (task) {
    case 'balloons': return ['红', '黄', '蓝'].map(color => balloons.filter(b => b.color === color).length);
    case 'leaves': return leafNames.flatMap(name => {
      const n = leaves.filter(leaf => leaf === name).length;
      return [n, n];
    });
    case 'vegetables': return vegetableNames.map(name => vegetables.filter(v => v === name).length);
    case 'people': return [...[true, false].map(m => people.filter(p => p.male === m).length), '抱球', '没抱球', 1, 13];
    case 'clothes': return ['上衣', '裤子', 5, 4];
    case 'animals': return ['有翅膀', '没翅膀', 5, 4];
    case 'buttons': return buttons.map(b => buttonBoxes.indexOf(b.color + b.shape));
    case 'pairs': return pairRows.map(row => Number(row.length >= 2));
    case 'cards': {
      const names = ['三角形', '正方形', '圆形'];
      return [...names, ...names.map(shape => cards.filter(c => c.shape === shape).length)];
    }
    case 'vehicles': {
      const road = vehicles.map(v => Number(v.endsWith('车')));
      return [road.filter(Boolean).length, ...road];
    }
    case 'votes': return votes.map(([, n]) => n);
    case 'signs': return [...['长方形', '三角形', '圆形'].map(shape => signs.filter(s => s.shape === shape).length),
      '颜色', '蓝底', '黄底', '红圈', '个数', 5, 2, 2];
    case 'differences': return ['减数', '一位数', '两位数', '道数', 7, 4];
    case 'shapes': return ['类别', '平面', '立体', '个数', 15, 13];
    case 'life': case 'bag': case 'classmates': case 'journal': return [];
  }
}

export function sortingAnswers(plan: SortingPlan, writes: { at: string; text: string }[]) {
  const expected = samples(plan.task).map(String), ids = plan.groups.flat();
  if (expected.length !== ids.length || expected.includes('-1')) return;
  // 交通标志的第一张表有逐列讲解，也有整表示范，两处必须相符。
  const left = new Map(printedCells(plan).map((id, i) => [id, plan.task === 'signs' && i < 3 ? 2 : 1]));
  for (const { at, text } of writes) {
    const n = left.get(at);
    if (!n || text !== expected[ids.indexOf(at)]) return;
    left.set(at, n - 1);
  }
  if (![...left.values()].some(Boolean)) return expected;
}

function readMark(task: SortingTask, ink: BookInk['ink']) {
  if (task === 'buttons') return decodeMatch(ink, buttonBoxes.length);
  if (task === 'leaves') return decodeMatch(ink, 6) + 1;
  const checked = readCheck(ink);
  return checked === undefined ? undefined : Number(checked);
}

export async function gradeSorting(plan: SortingPlan, answers: ReadonlyMap<string, string>, groups: string[][],
  ink: (id: string) => BookInk['ink'] | undefined, model: string, look: Look, paper: AnswerSheet | undefined,
  digits: (ids: string[]) => Promise<(string | null)[]>): Promise<RowResult[]> {
  if (groups.some(g => g.length > 1)) return readSortingTable(plan, answers, groups, ink, model, look, paper!);
  const all = [...answers.keys()];
  const ids = groups.flat().filter(id => !sortingMark(plan.task, all.indexOf(id)));
  // 手写读图暂不可用时，已经点选的部分也能保存自己的凭据。
  const text = ids.length ? await digits(ids).catch(() => []) : [];
  return groups.map(([id]) => {
    const i = all.indexOf(id), expected = answers.get(id)!;
    if (sortingMark(plan.task, i)) return String(readMark(plan.task, ink(id)!)) === expected
      ? { verdict: 'correct' } : { verdict: 'retry', corrections: [id] };
    const value = text[ids.indexOf(id)];
    if (!value) return { verdict: 'unavailable' };
    const label = plan.task === 'vegetables' ? vegetableNames[i] : undefined;
    if (matchesCount(plan.task, value, expected, label)) return { verdict: 'correct' };
    return { verdict: value === '?' ? 'unclear' : 'retry', corrections: [id] };
  });
}
