/**
 * 新旧选择题按问取图。方向盘和校园图与下方选项共用首格，分类与转向直接在图上作答。
 * 试转只改变图的朝向，只有第一瓣的定点题在图上写入答案。
 */
import type { Row } from './types.ts';
import type { SelectLayout } from '../../../schema/book-math-select.ts';
import { toggleChoice, type MathBlank } from '../../../schema/book-math-options.ts';
import { paperFeatures, selectNames } from '../book-paper-features.ts';

const modules = {
  edgeSort: () => import('../book-math-edge-sort.tsx'),
  headingDial: () => import('../book-math-heading-dial.tsx'),
  campusMap: () => import('../book-math-campus-map.tsx'),
  metricRank: () => import('../book-math-metric-rank.tsx'),
  triangleSort: () => import('../book-math-triangle-sort.tsx'),
  spinDial: () => import('../book-math-spin-dial.tsx'),
  overlay: () => import('../book-math-motion.tsx'),
  turnSeries: () => import('../book-math-turn-series.tsx'),
};
type Board<K extends SelectLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<SelectLayout, Board<SelectLayout>>(modules, selectNames);
export const { ready, preload } = boards;

function loaded<K extends SelectLayout>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function before({ part, id, ids, write, input }: Row) {
  const { tool, answer, blanks: [blank] } = part;
  const [layout] = selectNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('选择布局与原格不符');
  const { at, disabled } = input;
  const props = { id, ink: at(id), disabled, onChange: write };
  switch (tool.kind) {
    case 'spinDial': {
      const { SpinDialLab } = loaded(tool.kind);
      return <SpinDialLab tool={tool} field={blank} {...props}/>;
    }
    case 'edgeSort': {
      const { EdgeSortLab } = loaded(tool.kind);
      return <EdgeSortLab tool={tool} {...props}/>;
    }
    case 'metricRank': {
      const { MetricRankLab } = loaded(tool.kind);
      return <MetricRankLab tool={tool} {...props}/>;
    }
  }
  if (blank.kind !== 'choice') return;
  const choose = (i: number) => write(toggleChoice(blank, at(id), i));
  switch (tool.kind) {
    case 'headingDial': {
      const { HeadingDialLab } = loaded(tool.kind);
      return <HeadingDialLab {...{ tool, blank, disabled, choose }} ink={props.ink}/>;
    }
    case 'campusMap': {
      const { CampusMapLab } = loaded(tool.kind);
      return <CampusMapLab {...{ tool, blank, disabled, choose }} ink={props.ink}/>;
    }
    case 'triangleSort': {
      const { TriangleSortLab } = loaded(tool.kind);
      return <TriangleSortLab tool={tool} blank={blank} {...props}/>;
    }
    case 'overlay': {
      const { OverlayPaper } = loaded(tool.kind);
      return <OverlayPaper tool={tool} blank={blank} {...props}/>;
    }
    case 'turnSeries': {
      const { TurnPaper } = loaded(tool.kind);
      return <TurnPaper tool={tool} blank={blank} {...props}/>;
    }
  }
}

export function fields({ part: { tool } }: Row) {
  switch (tool.kind) {
    case 'spinDial': if (tool.task.item === '花瓣' && tool.task.number === 1) return null; break;
    case 'triangleSort': case 'overlay': case 'turnSeries': return null;
  }
}

// 整理卡片和分组写在图上，分组后还要手写数量时，下一格交还给卷面。
export function cell(_row: Row, _index: number, blank: MathBlank) {
  if (blank.kind === 'edgeGroups' || blank.kind === 'rankCards') return null;
}
