/**
 * 分类与整理的家庭端核对。固定分类从题图重数，涂圈、选图和分纽扣直接读原笔。
 * 自定标准的表格另按孩子写出的各类核对，示范分法只用于检查教材与答卷是否同版。
 */
import type { SortingPlan } from '../../schema/book-activity.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import { sortingMark } from '../../schema/book-sorting-tasks.ts';
import {
  buttonBox, byBall, byDimension, byGender, byVehicle, byWings, counts, digits, enoughButtons, garment, vegetableKind,
} from '../../schema/book-sorting-material.ts';
import type { SortingData } from '../../schema/book-sorting-source.ts';
import type { BookInk } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import type { AnswerSheet } from './book-hand-in.ts';
import type { RowResult } from './book-reasoning-grade.ts';
import { matchesCount, readSortingTable } from './book-sorting-table.ts';

function samples({ task, material: m }: SortingData): (number | string)[] {
  const table = (names: string[], keys: string[]) => [...names, ...counts(names, keys)];
  const blank = (title: string, names: string[], unit: string, keys: string[]) => [title, ...names, unit, ...counts(names, keys)];
  switch (task) {
    case 'balloons': return counts(m.colors, m.items.map(b => b.color));
    case 'leaves': return counts(m.names, m.items.map(l => l.name)).flatMap(n => [n, n]);
    case 'vegetables': return counts(m.names, m.items.map(vegetableKind));
    case 'people': return [...counts(m.genders, byGender(m)), ...table(['抱球', '没抱球'], byBall(m))];
    case 'clothes': return table(['上衣', '裤子'], m.items.map(c => garment(c.name)));
    case 'animals': return table(['有翅膀', '没翅膀'], byWings(m));
    case 'buttons': return m.items.map(b => m.boxes.indexOf(buttonBox(b)));
    case 'pairs': return enoughButtons(m).map(Number);
    case 'cards': return table(m.shapes, m.items.map(c => c.shape));
    case 'vehicles': {
      const chosen = byVehicle(m);
      return [chosen.filter(Boolean).length, ...chosen.map(Number)];
    }
    case 'votes': return m.items.map(([, n]) => n);
    case 'signs': return [...counts(m.shapes, m.items.map(s => s.shape)), ...blank('颜色', m.colors, '个数', m.items.map(s => s.color))];
    case 'differences': return blank('减数', ['一位数', '两位数'], '道数', m.items.map(digits));
    case 'shapes': return blank('类别', ['平面', '立体'], '个数', byDimension(m));
    case 'life': case 'bag': case 'classmates': case 'journal': return [];
  }
}

export function sortingAnswers(plan: SortingPlan, writes: { at: string; text: string }[]) {
  const expected = samples(plan).map(String), ids = plan.groups.flat();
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

function readMark({ task, material: m }: SortingData, ink: BookInk['ink']) {
  if (task === 'buttons') return decodeMatch(ink, m.boxes.length);
  if (task === 'leaves') return decodeMatch(ink, m.capacity) + 1;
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
    if (sortingMark(plan.task, i)) return String(readMark(plan, ink(id)!)) === expected
      ? { verdict: 'correct' } : { verdict: 'retry', corrections: [id] };
    const value = text[ids.indexOf(id)];
    if (!value) return { verdict: 'unavailable' };
    const label = plan.task === 'vegetables' ? plan.material.names[i] : undefined;
    if (matchesCount(plan, value, expected, label)) return { verdict: 'correct' };
    return { verdict: value === '?' ? 'unclear' : 'retry', corrections: [id] };
  });
}
