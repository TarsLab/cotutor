/**
 * node scripts/probe-book-follow.mjs <数学二上原件.pdf> [整册.zones.json]
 * 在临时家庭只改一句跟学，验证摘要、逐题对象、老师提问和配音使用同一代。
 * 不出声。配音替身把真正收到的字写进响应，能查出界面换词但声音仍取旧稿的问题。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { bindBookActivities } from '../src/schema/book-activity.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { walkZones } from '../src/schema/zones.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';

const [, , pdf, file] = process.argv;
if (!pdf) throw Error('请指定人教数学二上原件，可再指定一份整册包');
const raw = readFileSync(file ?? new URL('../tests/fixtures/math-2a-follow.zones.json', import.meta.url), 'utf8');
const pack = parseZonePack(raw);
const zone = file ? '98-2' : '73-4';
const plans = lessonActivities(pack.content.pages, pack.content.source.sha256);
bindBookActivities(() => plans);
const part = pageParts(zone)[0];
const sheet = pack.content.pages.find(p => p.printed === Number(zone.split('-')[0]));
let target;
walkZones(sheet.zones, q => { if (q.id === zone) target = q; });
const line = target.explanation.follow.entries[0].frames[0];
const before = line.speech;
const after = '请从左往右看一看，边数边做记号。';
assert.notEqual(before, after);
const b = basename(pdf), page = String(sheet.page);
const service = await pageService(probeDir('cotutor-follow-'), {
  sandbox: true, mathTextbook: resolve(pdf), textbookPreset: false, readTtsText: true,
});
const get = (path, q) => fetch(service.base + '/api/kid/textbook/' + path + '?' + new URLSearchParams(q));
async function install(body, expected) {
  const res = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body,
  });
  assert.equal(res.status, 200, await res.text());
  const lines = await get('lines', { b, p: page, summary: '1' });
  assert.equal(lines.status, 200);
  const { generation, revision, followZones, zones, legacyFollow } = await lines.json();
  assert.equal(legacyFollow, undefined, '随书稿不下发兼容讲词');
  assert.ok(generation && revision && followZones.includes(zone));
  walkZones(zones[0].zones, q => {
    assert.equal(q.teacher, undefined);
    assert.equal(q.explanation?.follow, undefined);
  });
  const guide = await get('guide', { b, generation, page, id: zone });
  assert.equal(guide.status, 200);
  const script = await guide.json();
  assert.equal(script.follow.entries[0].frames[0].speech, expected);
  assert.equal(script.teacher, undefined);
  const context = squareContext({ base: b, revision, key: part.key,
    square: { cell: part.cells[0] ?? part.key, phase: line.phase, step: 0 } }, [sheet]);
  assert.ok(context.where.includes(expected), '开口时只附当前稿件的本步讲词');
  return { generation, revision };
}
try {
  const old = await install(raw, before);
  line.speech = after;
  pack.content.revision++;
  pack.sha256 = jsonDigest(pack.content);
  const next = await install(JSON.stringify(pack), after);
  assert.notEqual(next.generation, old.generation);
  assert.notEqual(next.revision, old.revision);
  const cue = { b, zone, start: '0', cue: '0', tutor: 'math-tutor' };
  for (const [generation, expected] of [[next.generation, after], [old.generation, before]]) {
    const res = await get('grid-voice', { ...cue, generation, text: '不能让请求替换讲词' });
    assert.equal(res.status, 200);
    assert.equal((await res.text()).split(':').at(-1), expected);
  }
  for (const generation of ['', 'bad', '00000000-0000-0000-0000-000000000000']) {
    assert.equal((await get('grid-voice', { ...cue, generation })).status, 404);
  }
  console.log(zone, '改稿后新旧课页各读本代原句，逐题取稿、提问、配音与失效版本检查通过');
} finally {
  await service.close();
}
