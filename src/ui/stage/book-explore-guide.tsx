/**
 * 探究课的读题、个人记录和示范后可继续操作的教具。仅探究课加载，
 * 普通逐问讲解无需把算盘、钟、草稿、相册和试验程序带入跟学。
 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
export { ExploreChoice, ExploreStart, workLabel } from './book-explore-start.tsx';
export { ExploreWork } from './book-explore-work.tsx';
import { RankPlay } from './book-explore-rank.tsx';
import { AbacusPlay, ClockPlay } from './book-explore-instrument.tsx';
import { AxisPlay } from './book-explore-axis.tsx';
import { ColumnPlay } from './book-explore-column.tsx';
import { PlacePlay } from './book-explore-place.tsx';

export function exploreDemo(frame: LessonFrame, paused: boolean) {
  if (!frame.demo || frame.picture.kind !== 'explore') return;
  const { tool } = frame.picture, props = { title: frame.title, demo: frame.demo, paused };
  if (tool.kind === 'rank' && tool.mode !== 'compare') return <RankPlay tool={tool} {...props}/>;
  if (tool.kind === 'abacus') return <AbacusPlay tool={tool} {...props}/>;
  if (tool.kind === 'axis') return <AxisPlay tool={tool} {...props}/>;
  if (tool.kind === 'column' && !tool.unit) return <ColumnPlay tool={tool} {...props}/>;
  if (tool.kind === 'place') return <PlacePlay tool={tool} {...props}/>;
  if (tool.kind === 'clock') return <ClockPlay tool={tool} {...props}/>;
}
