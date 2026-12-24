/**
 * 把题稿的跟学文字配到教具上。制作、审稿和安装都要先核对触点和手势，
 * 避免某一问加减一步后，下一问念出错位的词。旧包没有 follow，仍使用原播放器。
 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import { gridCues } from './book-grid-voice.ts';
import { lessonFrames } from './book-lesson-steps.ts';
import { pageGuide } from './book-page-steps.ts';
import { PAGE_STARTS, SQUARES_ZONE } from './book-squares.ts';

type Entry = BookFollow['entries'][number];

// 迁移已有题稿时把原播放器使用的文字导出一次。新词不由应用重新生成。
export function initialFollow(zone: string, script: BookExplanation): BookFollow {
  const entries = PAGE_STARTS[zone].map((start, i): Entry => {
    const hit = script.methods[0].steps[start].hit!;
    if (zone === SQUARES_ZONE) return { kind: 'grid', hit, cues: [...gridCues[i]] };
    const page = pageGuide(zone, start);
    if (page) return { kind: 'page', hit, frames: page.frames.flatMap(f =>
      'speech' in f ? [{ phase: f.phase, speech: f.speech, ms: f.ms }] : []) };
    const frames = lessonFrames(zone, start);
    return { kind: 'lesson', hit, title: frames[0].title,
      frames: frames.map(({ phase, action, caption, speech, counts, demo, ms }) => ({
        phase, ...(action && { gesture: action.gesture }), caption, speech,
        ...(counts && { counts }), ...(demo && { demo }), ms,
      })) };
  });
  return { v: 1, entries };
}

export function followProblems(zone: string, script: BookExplanation): string[] {
  const follow = script.follow;
  if (!follow) return [];
  const starts = Object.hasOwn(PAGE_STARTS, zone) && PAGE_STARTS[zone];
  const hits = script.methods[0].steps.flatMap((s, i) => i === 0 || s.hit ? [i] : []);
  if (!starts || starts.length !== follow.entries.length || hits.length !== starts.length ||
      starts.some((s, i) => s !== hits[i])) return ['跟学入口与主讲触点不符'];
  const expected = initialFollow(zone, script);
  for (const [i, entry] of follow.entries.entries()) {
    const ref = expected.entries[i];
    if (!ref.hit || entry.hit !== ref.hit || entry.kind !== ref.kind) return ['跟学触点或画面不符：' + entry.hit];
    if (entry.kind === 'grid' || ref.kind === 'grid') {
      if (entry.kind !== 'grid' || ref.kind !== 'grid' || entry.cues.length !== ref.cues.length)
        return ['方格图的跟学分句数不符'];
      continue;
    }
    if (entry.frames.length !== ref.frames.length) return [entry.hit + ' 的跟学帧数不符'];
    for (const [j, f] of entry.frames.entries()) {
      const before = ref.frames[j];
      if (before.phase !== f.phase || before.gesture !== f.gesture || !!before.caption !== !!f.caption ||
          before.counts?.length !== f.counts?.length || before.demo?.length !== f.demo?.length)
        return [entry.hit + ' 的跟学动作、计数或示范不符，第 ' + (j + 1) + ' 帧'];
    }
  }
  return [];
}

/** 同一份标题、字幕和示范供孩子、回看及提问使用。保留教具另外算出的过程说明。 */
export function followFrames(zone: string, start: number, follow?: BookFollow) {
  const frames = lessonFrames(zone, start);
  if (!follow || !frames.length) return frames;
  const entry = follow.entries[PAGE_STARTS[zone].indexOf(start)];
  if (entry?.kind !== 'lesson' || entry.frames.length !== frames.length) return [];
  return frames.map((frame, i) => {
    const { caption, speech, counts, demo, ms } = entry.frames[i];
    const title = entry.title;
    const base = [frame.title, frame.caption, ...frame.demo ?? []].join('，');
    const summary = [title, caption, ...demo ?? []].join('，') + frame.summary.slice(base.length);
    return { ...frame, title, caption: caption!, speech, counts, demo, ms, summary };
  });
}

export function followPage(zone: string, start: number, follow?: BookFollow) {
  const page = pageGuide(zone, start);
  if (!follow || !page) return page;
  const entry = follow.entries[PAGE_STARTS[zone].indexOf(start)];
  if (entry?.kind !== 'page') return;
  let i = 0;
  for (const f of page.frames) if ('speech' in f) {
    const line = entry.frames[i++];
    if (!line) return;
    f.speech = line.speech;
    f.ms = line.ms;
  }
  return page;
}
