/** 家庭服务也负责旧稿的联判。舞台只在已装载旧卷时附带这份兼容规则。 */
import { computedRow } from './legacy-math/computed-row.ts';
import { rowPolicy } from './book-row-policy.ts';

export function dependsOnRow(zone: string, cell?: string) {
  return rowPolicy(zone, cell, computedRow);
}
