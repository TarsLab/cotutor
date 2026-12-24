/**
 * 舞台不带旧讲词。用出厂样课模拟旧讲稿缺 follow 时的课页摘要，
 * 逐一核对旧播放器和家庭服务补稿的图、动作、示范、停留时间与配音序号。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { practiceSummary } from '../src/runtime/journal/book-grade-rules.ts';
import { followFrames, followPage } from '../src/schema/book-follow.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { walkZones, type PackedZone, type Zone } from '../src/schema/index.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const unpack = ({ label, say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(unpack) });
let total = 0;
const kinds = new Set<string>();
for (const { page, zones, fallback } of parseZonePack(readFileSync(file, 'utf8')).content.pages) {
  if (fallback) continue;
  const sheet = { page, zones: zones.map(unpack) };
  const current = practiceSummary([sheet]);
  assert.equal(current.legacyFollow, undefined);
  walkZones(sheet.zones, q => { if (q.explanation) delete q.explanation.follow; });
  const { activities, practiceZones, legacyFollow } = practiceSummary([sheet]);
  assert.deepEqual(activities, current.activities);
  assert.deepEqual(Object.keys(legacyFollow!).sort(), [...practiceZones].sort());
  assert.doesNotMatch(JSON.stringify(legacyFollow), /"teacher"|"teaching"|"answers"|"feedback"|"prep"/);
  withBookActivities(activities, () => {
    for (const id of practiceZones) {
      const script = legacyFollow![id];
      for (const entry of script.entries) kinds.add(entry.kind);
      for (const start of activities[id].starts) {
        total++;
        assert.deepEqual(followFrames(id, start, script), followFrames(id, start));
        assert.deepEqual(followPage(id, start, script), followPage(id, start));
        assert.deepEqual(pageCues(id, start, script), pageCues(id, start));
      }
    }
  });
  walkZones(sheet.zones, q => {
    const a = q.teacher?.activity;
    if (a && 'heading' in a) a.heading = '换过的题面不能借用旧词';
  });
  assert.equal(practiceSummary([sheet]).legacyFollow, undefined);
}
assert.equal(total, 168);
assert.deepEqual(kinds, new Set(['lesson', 'page', 'grid']));
