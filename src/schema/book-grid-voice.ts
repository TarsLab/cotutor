/** 制稿和家庭服务还原无跟学稿的旧课。舞台使用已补好的分句，不能因此引入全套跟学规则。 */
import type { BookFollow } from './book-explanation.ts';
import { lessonFrames } from './book-lesson-steps.ts';
import { pageCues as cues } from './book-voice-cues.ts';
export { gridCues, GRID_CUES, gridCueCounts, gridLines, followCues, guideAudioTexts } from './book-voice-cues.ts';

export function pageCues(zone: string, start?: number, follow?: BookFollow): string[] {
  return cues(zone, start, follow, lessonFrames);
}
