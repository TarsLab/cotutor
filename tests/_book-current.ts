/**
 * 数学二上布局、手势和批改测试使用同一份随书数据。题面按真实课页绑定，单测自行切换课本时以本次绑定为准。
 * 仅测试和本地探针读取，不进入安装包。制稿仓更新后用 node tests/_book-current.ts <二上原件的制稿目录> 重建。
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { bindBookActivities, type CompiledActivity } from '../src/schema/book-activity.ts';
import type { GuideActivity } from '../src/schema/book-activity-source.ts';
import type { BookFollow } from '../src/schema/book-explanation.ts';
import { local } from '../src/memory/textbook-activity-context.ts';
import { pageCues as readCues } from '../src/schema/book-voice-cues.ts';
import { followFrames } from '../src/schema/book-follow.ts';

import type { IndependentGrading } from '../src/schema/book-independent.ts';
export { gradeSquares } from './_book-judge.ts';

type Samples = {
  gradings: Record<string, IndependentGrading>;
  scripts: Record<string, string>;
  activities: Record<string, CompiledActivity>;
  sources: Record<string, GuideActivity>;
  guides: Record<string, BookFollow>;
};
const path = new URL('fixtures/math-2a.json.gz', import.meta.url);
if (import.meta.main && process.argv[2]) {
  const { compileActivity } = await import('../src/memory/textbook-activity-index.ts');
  const { buildGuideUnit } = await import('../src/memory/textbook-guide-pack.ts');
  const { SQUARES_SOURCE } = await import('../src/schema/book-squares.ts');
  const reader = resolve(process.argv[2], '../../../../../../tools/guide-audio/instruments.mjs');
  const read = (await import(reader)).toolReader();
  const data: Samples = { gradings: {}, scripts: {}, activities: {}, sources: {}, guides: {} };
  const dir = join(process.argv[2], 'units');
  for (const name of readdirSync(dir).filter(n => !n.startsWith('.')).sort()) {
    const { content } = await buildGuideUnit(join(dir, name));
    if (content.source.sha256 !== SQUARES_SOURCE) throw Error('请使用数学二上');
    for (const page of content.pages) {
      const queue = page.zones.slice();
      for (const q of queue) {
        queue.push(...q.children ?? []);
        if (!q.teacher?.activity) continue;
        const script = q.explanation?.follow;
        if (!script?.entries.every(e => e.stage) || data.activities[q.id]) throw Error('编排缺失或重复 ' + q.id);
        data.activities[q.id] = compileActivity(page.page, q, page.printed, content.source.sha256);
        data.sources[q.id] = q.teacher.activity;
        const ref = q.teacher.grading;
        if (ref) {
          data.gradings[q.id] = ref;
          data.scripts[ref.sha256] ??= read(ref.id, 2).toString('utf8');
        }
        data.guides[q.id] = script;
      }
    }
  }
  if (Object.keys(data.guides).length !== 294) throw Error('二上单元不全');
  writeFileSync(path, gzipSync(JSON.stringify(data), { level: 9 }));
}
export const { activities, sources, guides, gradings, scripts } = JSON.parse(gunzipSync(readFileSync(path)).toString()) as Samples;
export const PAGE_STARTS = Object.fromEntries(Object.entries(activities).map(([id, q]) => [id, q.starts]));
bindBookActivities(() => local.getStore()?.plans ?? activities);
export const lessonFrames = (id: string, start: number) => followFrames(id, start, guides[id]);
export const pageCues = (id: string, start?: number) => readCues(id, start, guides[id]);
