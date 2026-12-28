/**
 * 数学课本随动作播放的短句。舞台和服务端按小问读取同一代题稿。
 * 分开准备每个累计数、算式、口诀和结论，让画面跟着老师的语速推进，不用猜整句的断点。
 */
import type { BookGridTool } from './book-grid.ts';
import { gridModes, type GridSeries } from './book-grid-series.ts';
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import { bookPlan } from './book-activity.ts';

// 首排逐格数，余下每排各有一句分组和一句累计。三幅图末尾都是算式、口诀和结论。
export function gridCueCounts({ rows, cols }: Pick<GridSeries, 'rows' | 'cols'>) {
  return [cols + (rows - 1) * 2 + 3, 4, 5] as const;
}

/** 方格题的稿按动作位置排列。第一排最后一格和第一次累计共用一句，其他位置即使同词也各自保留。 */
export function gridLines({ mode, rows }: BookGridTool, script?: BookFollow) {
  const index = gridModes.indexOf(mode);
  const entry = script?.entries[index];
  const cues = entry?.kind === 'grid' ? entry.cues : [];
  const cols = rows[0][1], split = cols + rows.length - 1;
  const end = gridCueCounts({ rows: rows.length, cols })[index] - 3;
  return {
    numbers: cues.slice(0, cols), groups: cues.slice(cols, split), totals: [cues[cols - 1], ...cues.slice(split, end)],
    moves: cues.slice(0, end), equation: cues[end], fact: cues[end + 1], ending: cues[end + 2],
  };
}

/** 服务端和舞台按同样的顺序去重。同一个数在小问内出现多次也只准备一份声音。 */
export function followCues(follow: BookFollow, starts: number[], start?: number) {
  const at = start === undefined ? 0 : starts.indexOf(start);
  if (at < 0 || !follow.entries[at]) return [];
  const entries = start === undefined ? follow.entries : [follow.entries[at]];
  return [...new Set(entries.flatMap(entry => entry.kind === 'grid' ? entry.cues :
    entry.frames.flatMap(frame => [frame.speech, ...frame.counts ?? []])))];
}

/** 制稿和家庭安装按相同顺序核对整题。保留计数的每个动作，只有声音按原文去重。 */
export function guideAudioTexts(script: BookExplanation): string[] {
  const words = new Set(script.follow ? followCues(script.follow, []) : []);
  for (const method of script.methods) for (const step of method.steps) words.add(step.say);
  return [...words];
}

/** 小问必须同时来自本课题面和该题的随书稿，不按题号推演讲词。 */
export function pageCues(zone: string, start?: number, follow?: BookFollow): string[] {
  const starts = bookPlan(zone)?.starts;
  return starts && follow ? followCues(follow, starts, start) : [];
}
