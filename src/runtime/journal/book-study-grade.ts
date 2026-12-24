/**
 * 复习题的纸面条件和手写位置。给识图和老师描述位置时保留印刷字，
 * 不根据已知答案补写孩子的笔迹。只有整份题稿与参考值一致才允许批改。
 */
import type { StudyPlan } from '../../schema/book-activity.ts';
import { divisionCell, divisionPositions, symbolValues } from '../../schema/book-study.ts';
import { multiplicationFact, num } from '../../schema/book-lesson-story.ts';

// 先由图表反推每个空，再校对每一处示范。反查入口可以重复写同一格，但写法必须一致。
export function studyAnswers({ task, material: m }: StudyPlan) {
  switch (task) {
    case 'bands': return m.sizes.flatMap(size => [size, m.total / size, m.total / size]).map(String);
    case 'symbols': return symbolValues(m).map(String);
    case 'triangle': return m.gaps.flatMap(([row, col], i) => {
      if (i === 0) return [num(col), num(row * col)];
      return [i === 2 ? num(row * col) : multiplicationFact(col, row)];
    });
    case 'divisionTable': return divisionPositions(m).map(([r, c]) => divisionCell(r, c));
    case 'history': case 'recall': case 'hideCell': return [];
  }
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
