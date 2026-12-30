/** 给识图提示与老师上下文定位学生的笔迹。只描述填在何处和做了什么。 */
import { printedProductCount, productCells, productPairs, productRows, type ConnectionPlan } from '../../schema/book-connections.ts';
import type { StudyPlan } from '../../schema/book-activity.ts';
import { divisionPositions } from '../../schema/book-study.ts';
import { num } from '../../schema/book-lesson-story.ts';
import type { LengthLessonPlan } from '../../schema/book-activity.ts';
import { decodeSpan, sailEdges, sailOrder } from '../../schema/book-distance-material.ts';
import { distanceLayouts } from '../../schema/book-distance-tasks.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import type { BookInk } from '../../schema/index.ts';

type ProductPlan = Extract<ConnectionPlan, { task: 'products' }>;
const pairs = productPairs();
export function productLocation(plan: ProductPlan, cell: string) {
  const id = cell.slice(String(plan.page).length + 1);
  const index = plan.groups.flat().indexOf(id);
  if (index < 0) return '';
  const positions = productCells(plan.material);
  if (index < positions.length) {
    const [r, c] = positions[index];
    return '大表第' + r + '行第' + c + '列';
  }
  const group = plan.groups.findIndex(g => g.includes(id));
  if (index < printedProductCount) {
    const blank = plan.material.windows[group - 9].flatMap((v, i) => v === null ? [i] : []);
    const corner = blank[plan.groups[group].indexOf(id)];
    return (group === 9 ? '左' : '右') + '边小表的' + ['左上', '右上', '左下', '右下'][corner] + '格';
  }
  const [a, b] = pairs[group - productRows];
  const row = plan.groups[group];
  const which = row.length === 1 ? '' : row[0] === id ? '第一道' : '第二道';
  return a + '乘' + b + '对应的' + which + '除法';
}

export function studyLocation(plan: StudyPlan, cell: string) {
  const id = cell.slice(String(plan.page).length + 1);
  const g = plan.groups.findIndex(group => group.includes(id));
  if (g < 0) return '';
  const index = plan.groups[g].indexOf(id);
  switch (plan.task) {
    case 'bands': return '第' + (g + 1) + '行' + ['乘号前', '乘号后', '除号后'][index];
    case 'symbols': return '第' + (g + 1) + '组' + (index ? '方框' : '三角形') + '答题格';
    case 'triangle': {
      const [r, c] = plan.material.gaps[g];
      return '口诀表第' + r + '行第' + c + '格' + (g === 0 ? num(r) + (index ? '后' : '前') : g === 2 ? num(c) + num(r) + '后' : '');
    }
    case 'divisionTable': {
      const [r, c] = divisionPositions(plan.material)[plan.groups.flat().indexOf(id)];
      return '第' + num(r) + '行第' + num(c) + '列的算式';
    }
    default: return '';
  }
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
