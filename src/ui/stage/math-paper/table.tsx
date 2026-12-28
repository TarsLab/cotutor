/** 读写多行多列的答卷。保留跨行引用和图表的原格坐标。 */
import type { Row } from './types.ts';
import { drawnSource } from '../../../schema/book-math-bar-chart.ts';
import { NumberWorkshopLab } from '../book-math-number-workshop.tsx';
import { ZooMapLab } from '../book-math-zoo-map.tsx';
import { ChanceTableLab } from '../book-math-chance-table.tsx';
import { CashBookLab } from '../book-math-cash-book.tsx';
import { SampleLogLab } from '../book-math-sample-log.tsx';
import { DiceTrialLab } from '../book-math-dice-trial.tsx';
import { PlantingLab } from '../book-math-planting.tsx';
import { BarChartLab, CatalogLab } from '../book-math-bar-chart.tsx';
import { mathSelections } from '../../../schema/book-math-options.ts';

export function before({ part, rows, group, id, ids, scratch, input }: Row) {
  const { groups, at, change, note, disabled } = input;
  return <>
    {part.tool.kind === 'chanceTable' && <ChanceTableLab tool={part.tool} ids={ids} {...{at,change,disabled}}/>}
    {part.tool.kind === 'numberWorkshop' && <NumberWorkshopLab tool={part.tool} ids={ids}
      table={groups[rows.findIndex(r=>r.tool.kind==='numberWorkshop'&&r.tool.mode==='举数')]}
      {...{ disabled, at, change }}/> }
    {part.tool.kind === 'zooMap' && <ZooMapLab tool={part.tool} ids={ids} {...{ disabled, at, change }}/> }
    {part.tool.kind === 'cashBook' && <CashBookLab tool={part.tool} disabled={disabled}
      ids={ids} at={at} change={change} previous={rows[group-1]?.tool.kind==='cashBook'?groups[group-1]:undefined}/>}
    {part.tool.kind === 'sampleLog' && <SampleLogLab tool={part.tool} ids={ids} {...{at,change,disabled}}/>}
    {part.tool.kind === 'diceTrial' && <DiceTrialLab tool={part.tool} ids={ids} {...{disabled,at,change}}/>}
    {part.tool.kind === 'planting' && <PlantingLab tool={part.tool} blanks={part.blanks} ids={ids} {...{disabled,at,change}}/>}
    {part.tool.kind === 'barChart' && (part.tool.ask==='查表'?<CatalogLab tool={part.tool}/>:
      <BarChartLab tool={part.tool} id={id}
      copied={part.tool.catalog&&part.tool.ask==='作图'?rows[group-1].blanks.map((b,k)=>
        b.kind==='choice'?mathSelections(at(groups[group-1][k]),b.choices)[0]:undefined):undefined}
      source={drawnSource(rows,group)} groups={groups}
      paper={scratch} {...{ disabled, at, change, note }}/>) }
  </>;
}
