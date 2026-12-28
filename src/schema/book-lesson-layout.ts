/**
 * 画面只决定动作、计数位置和示范行数。制包和播放共用同一份布局，
 * 防止换稿后跳过一步或把下一问的讲词配到当前动作。旧包只在没有跟学稿时取兼容文字。
 */
import type { BookFollow } from './book-explanation.ts';
import type { LessonFrame, LessonPicture } from './book-lesson-steps.ts';
import type { Action } from './book-lesson-story.ts';

export type LessonEntry = Extract<BookFollow['entries'][number], { kind: 'lesson' }>;
export type LayoutFrame = {
  phase: LessonFrame['phase'];
  action?: Action;
  counts?: number;
  demo?: number;
  /** 跟学稿给出示范后才知道应指向哪件物品，未开跟学的题面不含落点。 */
  actionFor?(demo: string[]): Action;
  /** 教具推算的进度，只给提问中的老师。 */
  note?: string;
};
export type LessonLayout = {
  picture: LessonPicture;
  frames: LayoutFrame[];
  /** 部分图的标签或提示取自该步字幕、讲词。两版稿共用同一张图时，各自生成文字。 */
  pictureFor?(lines: { caption?: string; speech: string; demo?: string[] }[]): LessonPicture;
};
export type LegacyWords = {
  title: string;
  frames: { speech: string; caption: string; demo?: string[]; counts?: string[]; ms?: number }[];
};

export function layout(picture: LessonPicture) {
  const frames: LayoutFrame[] = [];
  function add(phase: LayoutFrame['phase'], action?: Action, counts?: number, note?: string) {
    frames.push({ phase, action, counts, note });
  }
  function show(demo = 1) {
    frames.push({ phase: 'fill', demo });
  }
  return { picture, frames, add, show };
}

export function layoutProblem(plan: LessonLayout, entry: LessonEntry) {
  if (entry.frames.length !== plan.frames.length) return entry.hit + ' 的跟学帧数不符';
  for (const [i, line] of entry.frames.entries()) {
    const f = plan.frames[i];
    if (!f || !line.caption || f.phase !== line.phase || f.action?.gesture !== line.gesture ||
        line.counts?.length !== f.counts || line.demo?.length !== f.demo)
      return entry.hit + ' 的跟学动作、计数或示范不符，第 ' + (i + 1) + ' 帧';
  }
}

function framesWithWords(plan: LessonLayout, { title, frames: lines }: LegacyWords | LessonEntry): LessonFrame[] {
  const { frames } = plan;
  if (frames.length !== lines.length) return [];
  const picture = plan.pictureFor?.(lines) ?? plan.picture;
  return frames.map(({ phase, actionFor, action: gesture, note }, step) => {
    const action = actionFor ? actionFor(lines.at(-1)?.demo ?? []) : gesture;
    const line = lines[step], caption = line.caption!, demo = line.demo?.slice();
    const summary = [title, caption, ...(demo ?? [])].join('，') + (note ?? '');
    return { step, phase, title, picture, caption, speech: line.speech, summary, action, demo,
      ms: line.ms ?? (action ? 0 : demo ? 1500 : 950), ...(line.counts && { counts: line.counts.slice() }) };
  });
}

export function renderLayout(plan: LessonLayout, entry: LessonEntry) {
  return layoutProblem(plan, entry) ? [] : framesWithWords(plan, entry);
}

export function legacyFrames(plan: LessonLayout, words: LegacyWords) {
  return framesWithWords(plan, words);
}
