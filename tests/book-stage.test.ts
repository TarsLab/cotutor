/** 用出厂二上旧稿与同题编排并排回放。独立改动作、延时不能改变讲词，错误触点与跨题数据须在安装前拒绝。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { unitStage } from '../src/memory/textbook-stage.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { BookFollowSchema } from '../src/schema/book-explanation.ts';
import { lessonDrawing, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import type { PackedZone } from '../src/schema/zone-pack.ts';

const url = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const pack = parseZonePack(await readFile(url, 'utf8'));
const source = pack.content.source.sha256;
const questions: { page: number; q: PackedZone }[] = [];
function collect(page: number, zones: PackedZone[]) {
  for (const q of zones) {
    if (q.explanation?.follow?.entries.every(e => e.kind === 'lesson')) questions.push({ page, q });
    if (q.children) collect(page, q.children);
  }
}
for (const page of pack.content.pages) collect(page.page, page.zones);
assert.ok(questions.length);
const { page, q } = questions[0], zone = q.id, follow = q.explanation!.follow!;
const plan = compileActivity(page, q);
const run = <T>(f: () => T) => withBookActivities({ [zone]: plan }, f, source);
const original = run(() => plan.starts.map(start => followFrames(zone, start, follow)));
const entries = run(() => original.map((frames, i) => {
  const part = pageParts(zone)[i], drawing = lessonDrawing(zone, part.start)!;
  return { kind: 'lesson', hit: follow.entries[i].hit, picture: frames[0].picture, beats: frames.map(({ action, step }) =>
    ({ step, action, note: drawing.frames[step].note, revealed: revealedAnswers(part, step) })) };
}));
const text = JSON.stringify({ v: 1, source, questions: [{ zone, anchor: 'here', entries }] });
const unit = unitStage(source, text);
assert.throws(() => unitStage('other', text), /课本原件/);
assert.throws(() => unit.bind(zone, 'elsewhere', follow), /原题/);
assert.throws(() => unit.finish(), /未匹配/);
const staged = unit.bind(zone, 'here', follow);
unit.finish();
assert.throws(() => unit.bind(zone, 'here', follow), /缺少/);
q.explanation!.follow = staged;
compileActivity(page, q);
// 局部样包不可冒充整册。即便给它挂上早期修订号，也必须按编排内容提高版本门槛。
assert.throws(() => checkGuideRelease(pack), /完整的 100 页/);
const early = { ...pack, content: { ...pack.content, revision: 35 } };
assert.equal(checkGuideRelease(early), '0.6.13');
assert.throws(() => checkGuideRelease(early, '0.6.12'), /低估/);
const play = () => run(() => plan.starts.map(start => followFrames(zone, start, staged)));
const json = (v: unknown) => JSON.parse(JSON.stringify(v));
assert.deepEqual(json(play()), json(original));

const entry = staged.entries[0];
assert.ok(entry.kind === 'lesson' && entry.stage);
const index = entry.stage.beats.findIndex(b => b.action);
assert.ok(index >= 0);
const beat = entry.stage.beats[index], old = original[0][index];
beat.ms = 260;
beat.action!.from[0] += 2;
compileActivity(page, q);
const frame = play()[0][index];
assert.equal(frame.ms, 260);
assert.equal(frame.action!.from[0], old.action!.from[0] + 2);
assert.equal(frame.speech, old.speech);
assert.equal(frame.summary, old.summary);
beat.action!.from[0] = -10;
assert.equal(BookFollowSchema.safeParse(staged).success, false);
beat.action!.from[0] = 50;
const saved = beat.revealed;
beat.revealed = ['other-zone'];
assert.throws(() => compileActivity(page, q), /教具编排/);
beat.revealed = saved;
entry.stage.picture.unknown = 'unrelated';
assert.throws(() => compileActivity(page, q), /教具编排/);
delete entry.stage.picture.unknown;
beat.step = 63;
assert.throws(() => compileActivity(page, q), /跟学|教具编排/);
