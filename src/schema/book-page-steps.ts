/**
 * 第 76 页琴键、点图、添减一组和跳格子的跟学节拍。step 只数孩子做过的动作，
 * 补念口诀和回看示范不多记一步。手势只需无障碍提示，朗读帧由当前题稿提供。
 */
import type { BookFollow } from './book-explanation.ts';
import { multiplicationFact } from './book-lesson-story.ts';
import { PAGE_FACTS, PAGE_STARTS, PIANO_ZONE, SQUARES_ZONE, type SquareProgress } from './book-squares.ts';
import legacy from './book-page-v36.json' with { type: 'json' };

export type PianoLine = 'white' | 'black' | 'answer';
type Beat = { phase: SquareProgress['phase']; step: number };
type Move = Beat & { direction: 'left' | 'right'; cue: string };
type Read = Beat & { demo?: PianoLine };
type Words = { speech: string; ms: number };
export type PageFrame = Move | (Read & Words);
type PageEntry = Extract<BookFollow['entries'][number], { kind: 'page' }>;

// 专用教具只认对应的原题。同一页新增的口算等题仍按自己的题型跟学、答题和提问。
export function pageTool(zone: string) {
  switch (zone) {
    case '76-1.1': return 'fact';
    case PIANO_ZONE: return 'keys';
    case SQUARES_ZONE: return 'grid';
    case '76-1.4': return 'group';
    case '76-1.5': return 'jump';
  }
}

export function pageLayout(zone: string, index: number) {
  if (index < 0) return;
  const frames: (Move | Read)[] = [];
  const kind = pageTool(zone);
  switch (kind) {
    case 'fact': {
      if (!PAGE_FACTS[index]) return;
      const [each, groups] = PAGE_FACTS[index];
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
      return { kind, frames } as const;
    }
    case 'group': {
      if (index >= 3) return;
      const each = index + 6, groups = index * 2 + 3;
      // 右栏从 8 × 8 − 8 入手，反推加法那一行。
      const first = index === 2 ? -1 : 1;
      for (const [step, delta] of [first, -first].entries()) {
        frames.push({ phase: 'group', step, direction: delta > 0 ? 'right' : 'left', cue: delta > 0 ? '添一组' : '减一组' });
        frames.push({ phase: step === 0 ? 'group' : 'result', step: step + 1 });
      }
      frames.push({ phase: 'fill', step: 2 });
      return { kind, each, groups, first, frames } as const;
    }
    case 'jump': {
      if (index >= 11) return;
      const forward = index < 4;
      const anchor = forward ? 21 : 64, delta = forward ? 7 : -8;
      const hops = forward ? index + 1 : index - 3;
      for (let step = 0; step < hops; step++) {
        frames.push({ phase: 'jump', step, direction: forward ? 'right' : 'left', cue: forward ? '加 7，往前跳' : '减 8，往回跳' });
        frames.push({ phase: step + 1 === hops ? 'result' : 'jump', step: step + 1 });
      }
      frames.push({ phase: 'fill', step: hops });
      return { kind, anchor, delta, hops, frames } as const;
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
  const index = Object.hasOwn(PAGE_STARTS, zone) ? PAGE_STARTS[zone].indexOf(start) : -1;
  const plan = pageLayout(zone, index);
  if (!plan) return;
  const entry = follow?.entries[index];
  if (follow && (entry?.kind !== 'page' || pageProblem(plan, entry))) return;
  const lines: Words[] = entry?.kind === 'page' ? entry.frames : legacy[zone as keyof typeof legacy][index];
  let i = 0;
  const frames: PageFrame[] = plan.frames.map(f => {
    if ('direction' in f) return f;
    const { speech, ms } = lines[i++];
    return { ...f, speech, ms };
  });
  return { ...plan, frames };
}

export type PageGuidePlan = NonNullable<ReturnType<typeof pageGuide>>;
