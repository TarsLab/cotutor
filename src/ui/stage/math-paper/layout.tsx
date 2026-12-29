/**
 * 按本问的原格顺序排统计行、算式、鸡兔表和知识树。抄表题的来源与表头一起加载，
 * 试做和联动预览由各自入口处理。
 */
import type { ReactNode } from 'react';
import type { Row } from './types.ts';
import type { FieldLayout } from '../../../schema/book-math-layout.ts';
import { layoutNames, paperFeatures } from '../book-paper-features.ts';

const modules = {
  frequency: () => import('../book-math-frequency-fields.tsx'),
  statTable: () => import('../book-math-stat-source.tsx'),
  operationLaw: () => import('../book-math-law-example.tsx'),
  cageTable: () => import('../book-math-cage-table.tsx'),
  topicTree: () => import('../book-math-topic-tree.tsx'),
};
type Board<K extends FieldLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<FieldLayout, Board<FieldLayout>>(modules, layoutNames);
export const { ready, preload } = boards;

function loaded<K extends FieldLayout>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function crop({ part: { tool } }: Row, image: ReactNode) {
  if (tool.kind !== 'statTable' || tool.from === undefined) return image;
  const { StatSource } = loaded(tool.kind);
  return <StatSource tool={tool}>{image}</StatSource>;
}

export function fields({ part, field, ids, input: { disabled, at, change } }: Row) {
  const { tool, blanks, answer } = part;
  const [layout] = layoutNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('排版与原格不符');
  switch (tool.kind) {
    case 'frequency': {
      const { FrequencyRow } = loaded(tool.kind);
      return <FrequencyRow {...{ tool, field }}/>;
    }
    case 'statTable': {
      const { TableRow } = loaded(tool.kind);
      return <TableRow {...{ tool, field }}/>;
    }
    case 'operationLaw': {
      const { LawExamplePaper } = loaded(tool.kind);
      return <LawExamplePaper {...{ tool, field }}/>;
    }
    case 'cageTable': {
      const { CageTablePaper } = loaded(tool.kind);
      return <CageTablePaper {...{ tool, field }}/>;
    }
    case 'topicTree': {
      const { TopicTreeLab } = loaded(tool.kind);
      return <TopicTreeLab {...{ tool, blanks, ids, disabled, at, change }}/>;
    }
  }
}
