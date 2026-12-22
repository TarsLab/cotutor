/**
 * 讲稿和舞台共用的题目索引。只含原题、格子顺序和教具参数。
 * 识图按每格的用途读笔迹，数学核对仍在服务端进行。不要把备课或示范值抄进索引。
 */
import type { GuideActivity } from './book-activity-source.ts';
import { activities } from './book-activity-data.ts';

export type CompiledActivity = GuideActivity & {
  page: number; kind: 'problem' | 'example' | 'column'; method: string; starts: number[];
};
export const bookPlan = (zone: string) => Object.hasOwn(activities, zone) ? activities[zone] : undefined;
export function activityPlan(zone: string) {
  const p = bookPlan(zone);
  if (p && (p.layout === 'share' || p.layout === 'baskets' || p.layout === 'dotFacts' || p.layout === 'quotient')) return p;
}

export type AnswerKind = 'digits' | 'character' | 'fact' | 'product' | 'division';
const dotFields: AnswerKind[] = ['fact', 'product', 'division'];
export function answerKind(zone: string, cell: string): AnswerKind {
  const p = bookPlan(zone);
  if (!p) return 'digits';
  const id = cell.replace(/^\d+\./, '');
  const index = p.groups.flat().indexOf(id);
  if (index < 0) return 'digits';
  if (p.layout === 'dotFacts') return dotFields[index];
  if (p.layout === 'array' && p.long.includes(id)) return 'fact';
  if (p.layout === 'quotient' && index % (p.withResult ? 3 : 2) === 1) return 'character';
  return 'digits';
}
