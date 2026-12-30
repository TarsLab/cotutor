/**
 * 跟学接讲只保留本题每问已核验的静帧。板书、侧注和主图各有自己的取件许可，
 * 不共用画面。直接从中间预览或板书要求的演示位置不同，才需要逐张补画。
 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { Display, ToolFrame } from './book-tool-runtime.ts';

export type BoardArt = { main?: ToolFrame; board?: ToolFrame; notes?: ToolFrame };
export type GuideBoards = Map<number, BoardArt>;
export type BoardJob = { start: number; slot: keyof BoardArt };

// 普通讲解在演示末拍按未触碰位置重绘，带侧注时需完成动作。逐问教具的起始位置为 0。
export function matchesBoard(frame: LessonFrame, beat: number, position?: Display) {
  if (!frame.demo || frame.views?.board || !position || beat !== position.beat || frame.step !== position.step) return false;
  const done = !!frame.views?.notes;
  if (frame.picture.kind === 'mathLesson') return position.fraction === (done ? 1 : 0) && position.finished === undefined;
  return position.demo === frame.demo && position.fraction === (done ? 1 : -1) && position.finished === done;
}

export function missingBoards(boards: { start: number; last: LessonFrame }[], history: GuideBoards) {
  const jobs: BoardJob[] = [];
  for (const { start, last } of boards) {
    if (!last.demo) continue;
    const saved = history.get(start);
    if (last.views?.board) {
      if (!saved?.board) jobs.push({ start, slot: 'board' });
    } else {
      if (!saved?.main) jobs.push({ start, slot: 'main' });
      if (last.views?.notes && !saved?.notes) jobs.push({ start, slot: 'notes' });
    }
  }
  return jobs;
}
