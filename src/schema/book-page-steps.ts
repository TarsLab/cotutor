/**
 * 原页琴键、点图、添减一组和跳格子的跟学节拍。step 只数孩子做过的动作，
 * 补念口诀和回看示范不多记一步。手势只需无障碍提示，朗读帧由当前题稿提供。
 */
import type { BookFollow } from './book-explanation.ts';
import { multiplicationFact } from './book-lesson-story.ts';
import { bookPlan } from './book-activity.ts';
import type { SquarePhase } from './book-squares.ts';
import { legacyBook } from './book-legacy.ts';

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

export function pageLayout(zone: string, index: number, plan = bookPlan(zone)) {
  if (plan?.layout !== 'illustration' || index < 0 || index >= plan.fields.length) return;
  const frames: (Move | Read)[] = [];
  const kind = plan.task;
  switch (kind) {
    case 'fact': {
      const [each, groups] = plan.facts[index];
      frames.push(
        { phase: 'fact', step: 0, direction: 'right', cue: '一列一列地数' },
        { phase: 'multiply', step: 1 }, { phase: 'result', step: 1 }, { phase: 'fill', step: 1 },
      );
      return { kind, each, groups, rhyme: multiplicationFact(each, groups), frames } as const;
    }
    case 'keys': {
      if (index !== 0) return;
      frames.push(
        { phase: 'keys', step: 0, direction: 'right', cue: '数一组里的白键' },
        { phase: 'keys', step: 1 },
        { phase: 'keys', step: 1, direction: 'right', cue: '再数黑键' },
        { phase: 'keys', step: 2 },
        { phase: 'keys', step: 2, direction: 'right', cue: '沿着红线，一组一组数' },
        { phase: 'multiply', step: 3 }, { phase: 'result', step: 3 }, { phase: 'fill', step: 3 },
      );
      for (const demo of ['white', 'black', 'answer'] as const) frames.push({ phase: 'fill', step: 3, demo });
      return { kind, octaves: plan.diagram.octaves, keyboard: plan.material, frames } as const;
    }
    case 'group': {
      const [each, groups] = plan.pairs[index];
      const adjust = plan.material.first[index], first = adjust || 1;
      for (const [step, delta] of [first, -first].entries()) {
        frames.push({ phase: 'group', step, direction: delta > 0 ? 'right' : 'left', cue: delta > 0 ? '添一组' : '减一组' });
        frames.push({ phase: step === 0 ? 'group' : 'result', step: step + 1 });
      }
      frames.push({ phase: 'fill', step: 2 });
      return { kind, adjust, each, groups, first, frames } as const;
    }
    case 'jump': {
      const first = plan.groups[0].length, row = index < first ? 0 : 1;
      const [anchor, delta] = plan.jumps[row], forward = delta > 0;
      const hops = index + 1 - (row ? first : 0);
      const cue = (forward ? '加 ' : '减 ') + Math.abs(delta) + (forward ? '，往前跳' : '，往回跳');
      for (let step = 0; step < hops; step++) {
        frames.push({ phase: 'jump', step, direction: forward ? 'right' : 'left', cue });
        frames.push({ phase: step + 1 === hops ? 'result' : 'jump', step: step + 1 });
      }
      frames.push({ phase: 'fill', step: hops });
      return { kind, anchor, delta, hops, length: plan.groups[row].length, frames } as const;
    }
  }
}

type PageLayout = NonNullable<ReturnType<typeof pageLayout>>;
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
  const stage = entry?.kind === 'page' && entry.stage;
  const plan = stage ? { ...stage.picture, frames: stage.beats } as PageLayout : pageLayout(zone, index);
  if (!plan) return;
  if (follow && (entry?.kind !== 'page' || pageProblem(plan, entry))) return;
  const old: Record<string, Words[][]> = legacyBook?.pages ?? {};
  const lines = entry?.kind === 'page' ? entry.frames : old[zone]?.[index];
  if (!lines || lines.length !== plan.frames.filter(f => !('direction' in f)).length) return;
  let i = 0;
  const frames: PageFrame[] = plan.frames.map(f => {
    if ('direction' in f) return f;
    const { speech, ms } = lines[i++];
    return { ...f, speech, ms: f.ms ?? ms };
  });
  return { ...plan, frames };
}

export type PageGuidePlan = NonNullable<ReturnType<typeof pageGuide>>;
