/**
 * 原页琴键、点图、添减一组和跳格子的跟学节拍。step 只数孩子做过的动作，
 * 补念口诀和回看示范不多记一步。手势只需无障碍提示，朗读帧由当前题稿提供。
 */
import type { BookFollow } from './book-explanation.ts';
import { bookPlan } from './book-activity.ts';
import type { SquarePhase } from './book-squares.ts';

export type PianoLine = 'white' | 'black' | 'answer';
type Beat = { phase: SquarePhase; step: number };
type Move = Beat & { direction: 'left' | 'right'; cue: string };
type Read = Beat & { demo?: PianoLine; ms?: number };
type Words = { speech: string; ms: number };
export type PageFrame = Move | (Read & Words);
type PageEntry = Extract<BookFollow['entries'][number], { kind: 'page' }>;

// 页面位置、教材题号和主讲法名都可改，只有相同的教具才共享动作与作答方式。
export function pageTool(zone: string, plan = bookPlan(zone)) {
  if (plan?.layout !== 'illustration') return;
  switch (plan.task) {
    case 'fact': case 'keys': case 'grid': case 'group': case 'jump': return plan.task;
  }
}

export type PageLayout = { frames: (Move | Read)[] } & NonNullable<PageEntry['stage']>['picture'];

export function pageProblem(plan: Pick<PageLayout, 'frames'>, entry: PageEntry) {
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
  const plan = { ...entry.stage.picture, frames: entry.stage.beats } as PageLayout;
  if (pageProblem(plan, entry)) return;
  const lines = entry.frames;
  let i = 0;
  const frames: PageFrame[] = plan.frames.map(f => {
    if ('direction' in f) return f;
    const { speech, ms } = lines[i++];
    return { ...f, speech, ms: f.ms ?? ms };
  });
  return { ...plan, frames };
}

export type PageGuidePlan = NonNullable<ReturnType<typeof pageGuide>>;
