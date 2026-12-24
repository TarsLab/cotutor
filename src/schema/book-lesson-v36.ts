/**
 * 仅供缺少 follow 的旧版课页回放。固定文字按题型或原题号冻结，换数题按旧规则还原。
 * 新题不需要在这里登记。所有动作、格序和示范行数由新旧稿共用的教具决定。
 */
import type { CompiledActivity } from './book-activity.ts';
import type { LegacyWords, LessonLayout } from './book-lesson-layout.ts';
import { legacyRelationWords } from './book-relation-v36.ts';
import { legacyPondWords } from './book-track-v36.ts';
import { legacyWordScript } from './book-word-v36.ts';
import { wordWork } from './book-word-steps.ts';
import campus from './book-campus-v36.json' with { type: 'json' };
import connections from './book-connections-v36.json' with { type: 'json' };
import distance from './book-distance-v36.json' with { type: 'json' };
import original from './book-lesson-v36.json' with { type: 'json' };
import multiples from './book-multiples-v36.json' with { type: 'json' };
import practice from './book-practice-v36.json' with { type: 'json' };
import reasoning from './book-reasoning-v36.json' with { type: 'json' };
import review from './book-review-v36.json' with { type: 'json' };
import sharing from './book-sharing-v36.json' with { type: 'json' };
import situation from './book-situation-v36.json' with { type: 'json' };
import sorting from './book-sorting-v36.json' with { type: 'json' };
import study from './book-study-v36.json' with { type: 'json' };
import times from './book-times-v36.json' with { type: 'json' };
import track from './book-track-v36.json' with { type: 'json' };

const fixed: Record<string, LegacyWords[]> = original;
const oldGaps: Record<string, LegacyWords> = multiples.recall;
const tasks: Record<string, Record<string, LegacyWords[]>> = {
  campus, connections, lengthLesson: distance, practice: { ...practice, ...situation },
  reasoning, review, sharingLesson: sharing, sorting, study, timesLesson: times,
};

export function legacyWords(zone: string, p: CompiledActivity, i: number, { picture, frames }: LessonLayout): LegacyWords | undefined {
  if (p.layout === 'illustration') return fixed[zone]?.[i];
  if ('task' in p) return tasks[p.layout]?.[p.task]?.[i];
  switch (p.layout) {
    case 'relations': return legacyRelationWords(p.model, i);
    case 'multiples': return p.motif === 'recall' ? oldGaps[p.gaps![i]] : multiples[p.motif][i];
    case 'tracks': return track.tracks[i];
    case 'lotus': return picture.kind === 'pond' ? legacyPondWords(picture) : undefined;
    case 'word': return picture.kind === 'word' ? legacyWordScript({ picture, frames }, wordWork(p)) : undefined;
    default: return fixed[zone]?.[i];
  }
}
