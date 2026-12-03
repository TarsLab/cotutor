/** 视频制作技能交给 chalk dub 的逐句稿，以及交给剪辑、字幕、练习册共用的配音时间表。 */
import { z } from 'zod';

const oneLine = z.string().trim().min(1).regex(/^[^\r\n]+$/, '要写在一行');
export const VideoScriptSchema = z.strictObject({
  lines: z.array(z.strictObject({
    id: oneLine,
    text: oneLine,
    pauseAfterMs: z.number().int().nonnegative().default(0),
  })).min(1),
}).superRefine(({ lines }, ctx) => {
  const seen = new Set<string>();
  lines.forEach(({ id }, i) => {
    if (seen.has(id)) ctx.addIssue({ code: 'custom', path: ['lines', i, 'id'], message: `镜头名「${id}」重复` });
    seen.add(id);
  });
});
export type VideoScript = z.infer<typeof VideoScriptSchema>;

export interface VideoDubLine {
  id: string;
  text: string;
  /** 相对 timeline.json 的 MP3 路径。startMs 是影片整秒起点，durationMs 是音轨实测长度。 */
  file: string;
  startMs: number;
  durationMs: number;
  /** 实际留白，含补到下一整秒的时间。 */
  pauseAfterMs: number;
  /** 字词起止相对于这一句的音频。 */
  words: { text: string; startMs: number; endMs: number }[];
}

export interface VideoDubTimeline {
  version: 1;
  voice: string;
  model: string;
  instruction?: string;
  totalMs: number;
  lines: VideoDubLine[];
}
