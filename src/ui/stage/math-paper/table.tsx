/**
 * 通用与旧版表格答卷共用八个入口。跨行取数以整张答卷的原格为准，
 * 调查画在另存的草稿，不占正式答格。表旁仍可有独立的随书试做和普通答格。
 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import type { TableLayout } from '../../../schema/book-math-table.ts';
import { drawnSource } from '../../../schema/book-math-bar-chart.ts';
import { mathSelections } from '../../../schema/book-math-options.ts';
import { paperFeatures, tableNames } from '../book-paper-features.ts';

const modules = {
  chanceTable: () => import('../book-math-chance-table.tsx'),
  numberWorkshop: () => import('../book-math-number-workshop.tsx'),
  zooMap: () => import('../book-math-zoo-map.tsx'),
  cashBook: () => import('../book-math-cash-book.tsx'),
  sampleLog: () => import('../book-math-sample-log.tsx'),
  diceTrial: () => import('../book-math-dice-trial.tsx'),
  planting: () => import('../book-math-planting.tsx'),
  barChart: () => import('../book-math-bar-chart.tsx'),
};
type Board<K extends TableLayout> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<TableLayout, Board<TableLayout>>(modules, tableNames);
export const { ready, preload } = boards;

function loaded<K extends TableLayout>(kind: K) {
  return boards.loaded.get(kind) as Board<K>;
}

export function before({ part, rows, group, id, ids, scratch, input }: Row) {
  const { tool, blanks, answer } = part;
  const [layout] = tableNames(part);
  if (layout !== tool.kind || answer && answer.views[0].bind.length !== ids.length)
    throw Error('表格布局与原格不符');
  const { groups, at, change, note, disabled } = input;
  const props = { ids, at, change, disabled };
  switch (tool.kind) {
    case 'chanceTable': {
      const { ChanceTableLab } = loaded(tool.kind);
      return <ChanceTableLab tool={tool} {...props}/>;
    }
    case 'numberWorkshop': {
      const { NumberWorkshopLab } = loaded(tool.kind);
      const table = groups[rows.findIndex(r => r.tool.kind === 'numberWorkshop' && r.tool.mode === '举数')];
      return <NumberWorkshopLab tool={tool} table={table} {...props}/>;
    }
    case 'zooMap': {
      const { ZooMapLab } = loaded(tool.kind);
      return <ZooMapLab tool={tool} {...props}/>;
    }
    case 'cashBook': {
      const { CashBookLab } = loaded(tool.kind);
      const previous = rows[group - 1]?.tool.kind === 'cashBook' ? groups[group - 1] : undefined;
      return <CashBookLab tool={tool} previous={previous} {...props}/>;
    }
    case 'sampleLog': {
      const { SampleLogLab } = loaded(tool.kind);
      return <SampleLogLab tool={tool} {...props}/>;
    }
    case 'diceTrial': {
      const { DiceTrialLab } = loaded(tool.kind);
      const Chart = tool.mode === '画图' ? loaded('barChart').BarChartLab : undefined;
      return <DiceTrialLab tool={tool} Chart={Chart} {...props}/>;
    }
    case 'planting': {
      const { PlantingLab } = loaded(tool.kind);
      return <PlantingLab tool={tool} blanks={blanks} {...props}/>;
    }
    case 'barChart': {
      const { CatalogLab, BarChartLab } = loaded(tool.kind);
      if (tool.ask === '查表') return <CatalogLab tool={tool}/>;
      const copied = tool.catalog && tool.ask === '作图' ? rows[group - 1].blanks.map((b, k) =>
        b.kind === 'choice' ? mathSelections(at(groups[group - 1][k]), b.choices)[0] : undefined) : undefined;
      return <BarChartLab tool={tool} id={id} copied={copied} source={drawnSource(rows, group)}
        groups={groups} paper={scratch} {...{ disabled, at, change, note }}/>;
    }
  }
}

// 这四种表整行在表内填写。其他表只接管记录格，保留旁边的选项、手写与小数键盘。
export function fields({ part: { tool } }: Row) {
  switch (tool.kind) {
    case 'cashBook': case 'chanceTable': case 'numberWorkshop': case 'zooMap': return null;
  }
}

export function cell(_row: Row, _index: number, blank: MathBlank) {
  switch (blank.kind) {
    case 'barHeights': case 'trialMarks': case 'rollPaper': case 'treeRow': return null;
  }
}
