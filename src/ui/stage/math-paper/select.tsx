/** 图上选择或整理卡片，用本问既有原笔接口。 */
import type { Row } from './types.ts';
import { EdgeSortLab } from '../book-math-edge-sort.tsx';
import { HeadingDialLab } from '../book-math-heading-dial.tsx';
import { CampusMapLab } from '../book-math-campus-map.tsx';
import { MetricRankLab } from '../book-math-metric-rank.tsx';
import { TriangleSortLab } from '../book-math-triangle-sort.tsx';
import { SpinDialLab } from '../book-math-spin-dial.tsx';
import { OverlayPaper } from '../book-math-motion.tsx';
import { TurnPaper } from '../book-math-turn-series.tsx';
import { toggleChoice } from '../../../schema/book-math-options.ts';

export function before({ part, id, write, input }: Row) {
  const { at, change, disabled } = input;
  return <>
    {part.tool.kind === 'spinDial' && <SpinDialLab tool={part.tool} field={part.blanks[0]} id={id}
      disabled={disabled} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'edgeSort' && <EdgeSortLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'headingDial' && part.blanks[0]?.kind==='choice' &&
      <HeadingDialLab tool={part.tool} blank={part.blanks[0]} ink={at(id)} disabled={disabled}
        choose={i=>{const b=part.blanks[0];if(b.kind==='choice')change(id,toggleChoice(b,at(id),i));}}/>}
    {part.tool.kind === 'campusMap' && part.blanks[0]?.kind==='choice' &&
      <CampusMapLab tool={part.tool} blank={part.blanks[0]} ink={at(id)} disabled={disabled}
        choose={i=>{const b=part.blanks[0];if(b.kind==='choice')change(id,toggleChoice(b,at(id),i));}}/>}
    {part.tool.kind === 'metricRank' && <MetricRankLab tool={part.tool} disabled={disabled}
      id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'triangleSort' && part.blanks[0]?.kind==='choice' &&
      <TriangleSortLab tool={part.tool} blank={part.blanks[0]} disabled={disabled}
        id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'overlay' && part.blanks[0]?.kind==='choice' &&
      <OverlayPaper tool={part.tool} blank={part.blanks[0]} disabled={disabled}
        id={id} ink={at(id)} onChange={write}/>}
    {part.tool.kind === 'turnSeries' && part.blanks[0]?.kind==='choice' &&
      <TurnPaper tool={part.tool} blank={part.blanks[0]} {...{ id, disabled }}
        ink={at(id)} onChange={write}/>}
  </>;
}
