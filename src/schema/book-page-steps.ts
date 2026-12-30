/**
 * 按随书入口合并原图跟学的动作和朗读。一个动作只有一个步号，
 * 不同的配音和示范可以停在同一步，提问时不猜孩子已经听完哪一句。
 */
import type { BookFollow } from './book-explanation.ts';
import { bookPlan } from './book-activity.ts';

type PageEntry = Extract<BookFollow['entries'][number], { kind: 'page' }>;
type Beat = NonNullable<PageEntry['stage']>['beats'][number];
type Move = Extract<Beat, { direction: string }>;
type Read = Exclude<Beat, Move> & { speech: string; ms: number };
export type PageLayout = { frames: Beat[] };

export function pageTool(zone: string, plan = bookPlan(zone)) {
  if (plan?.layout === 'illustration' && plan.player) return plan.task;
}

export function pageProblem(plan: PageLayout, entry: PageEntry) {
  const beats = plan.frames.filter(f => !('direction' in f));
  if (beats.length !== entry.frames.length) return entry.hit + ' 的跟学帧数不符';
  for (const [i, f] of entry.frames.entries()) {
    if (f.phase !== beats[i].phase || f.caption || f.gesture || f.counts || f.demo)
      return entry.hit + ' 的跟学动作不符，第 ' + (i + 1) + ' 帧';
  }
}

export function pageGuide(zone: string, start: number, follow?: BookFollow) {
  const index = bookPlan(zone)?.starts.indexOf(start) ?? -1;
  const entry = follow?.entries[index];
  if (entry?.kind !== 'page' || !entry.stage) return;
  const plan = { frames: entry.stage.beats };
  if (pageProblem(plan, entry)) return;
  const lines = entry.frames;
  let i = 0;
  const frames: (Move | Read)[] = plan.frames.map(f => {
    if ('direction' in f) return f;
    const { speech, ms } = lines[i++];
    return { ...f, speech, ms: f.ms ?? ms };
  });
  return { picture: entry.stage.picture, frames };
}
