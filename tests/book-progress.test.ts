/** 模拟长课进度请求和逐格帮助上报。改写一题、换课和仅跟学都不应恢复过期勋章。 */
import { guides, lessonFrames } from './_book-current.ts';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { gridDiagram } from '../src/schema/book-illustration.ts';
import { pageGroups, pageParts, pageZones } from '../src/schema/book-squares.ts';
import { SQUARES_ZONE } from './_book-page76.ts';
import { pageGrades, pageHelp } from '../src/ui/stage/book-square-grade.ts';
import { check, done } from './_check.ts';

const zones = Array.from({ length: 18 }, (_, i) => pageZones(78 + i)).flat();
const questions = zones.map(zone => ({ zone }));
const edited = zones.find(zone => zone !== SQUARES_ZONE && pageGroups(zone).length)!;
const initial = { passed: ['旧凭据'], medal: true };
const requests: string[] = [];
let refreshed = 0;
const original = globalThis.fetch;
try {
  globalThis.fetch = async input => {
    requests.push(String(input));
    return Response.json({ [edited]: initial, [SQUARES_ZONE]: initial });
  };
  const grades = pageGrades('/grade?tutor=math', questions, () => refreshed++);
  const stop = grades.load();
  grades.snapshot()[edited].invalidate(['旧凭据']);
  await setImmediate();
  assert.deepEqual(requests, ['/grade?tutor=math&all=1']);
  assert.equal(refreshed, 1);
  assert.deepEqual(grades.snapshot()[edited].passed, []);
  assert.equal(grades.snapshot()[SQUARES_ZONE].medal, true);
  stop?.();
  check('长课只取一次进度，等待期间改写一题不影响其余题的恢复', true);
  grades.load()?.();
  pageGrades('/grade?tutor=math', [{ zone: '86-3' }], () => refreshed++).load();
  await setImmediate();
  assert.equal(requests.length, 2);
  assert.equal(refreshed, 1);
  check('离开一课忽略未完成的回包，纯跟学不请求', true);

  let submitted = 0;
  const graded = { passed: ['选择'], saved: ['手写'], medal: false };
  globalThis.fetch = async (_, init) => {
    if (init?.method === 'POST') {
      submitted++;
      return Response.json({ ...graded, verdict: 'saved' });
    }
    return Response.json({ [SQUARES_ZONE]: graded });
  };
  const local = pageGrades('/grade?local=1', [{ zone: SQUARES_ZONE }], () => {}, undefined, true);
  const current = () => local.snapshot()[SQUARES_ZONE];
  assert.equal((await current().submitGroup([{ cell: '手写', strokes: [[[1, 1]]] }], undefined)).verdict, 'saved');
  assert.equal(submitted, 1);
  assert.deepEqual(current().saved, ['手写']);
  const close = local.load();
  await setImmediate();
  assert.deepEqual(current().saved, ['手写']);
  current().invalidate(['手写']);
  assert.deepEqual(current().passed, ['选择']);
  assert.deepEqual(current().saved, []);
  close?.();
  check('写完只确认一次，回看保留待一起看的格，改写保留其他原笔的核对结果', true);

  const sent: unknown[] = [];
  globalThis.fetch = async (_, init) => {
    assert.equal(init?.method, 'PUT');
    sent.push(JSON.parse(String(init.body)));
    return Response.json({});
  };
  const diagram = gridDiagram(SQUARES_ZONE)!;
  const originalRows = diagram.rows;
  for (const rows of [3, 5]) {
    diagram.rows = rows;
    const { remember } = pageGrades('/grade', [{ zone: SQUARES_ZONE }], () => {}).snapshot()[SQUARES_ZONE];
    const cell = pageParts(SQUARES_ZONE)[0].cells[0];
    remember(cell, { phase: 'count', row: rows - 1 });
    await setImmediate();
    assert.deepEqual(sent.splice(0), [{ cell, help: 'guided' }]);
    remember(cell, { phase: 'count', row: rows });
    await setImmediate();
    assert.deepEqual(sent.splice(0), [{ cell, help: 'shown' }]);
  }
  diagram.rows = originalRows;
  check('三排和五排分别在最后一次累计时记为已揭晓', true);

  async function demo(zone: string, i: number) {
    const part = pageParts(zone)[i];
    const { remember } = pageGrades('/grade', [{ zone }], () => {}).snapshot()[zone];
    const entry = guides[zone].entries[i];
    assert.ok(entry.kind === 'lesson' && entry.stage, part.key);
    const frames = lessonFrames(zone, part.start);
    assert.equal(frames.length, entry.stage.beats.length);
    for (const [index, { phase, step }] of frames.entries()) {
      const beat = entry.stage.beats[index];
      pageHelp(part, { phase, step }, remember, () => beat.revealed);
    }
    await setImmediate();
    return sent.splice(0);
  }
  assert.deepEqual(await demo('40-1', 0), [{ cell: '45.40-格2', help: 'shown' }]);
  assert.deepEqual(await demo('41-2', 0), [{ cell: '46.41-格2', help: 'shown' }]);
  assert.deepEqual(await demo('16-3', 1), [{ cells: ['21.16-格14', '21.16-格15', '21.16-格16', '21.16-格17'], help: 'shown' }]);
  assert.deepEqual(await demo('95-2', 1), [{ cells: pageParts('95-2')[1].cells, help: 'guided' }]);
  assert.deepEqual(await demo('98-1', 2), [{ cell: '103.98-北', help: 'guided' }, { cell: '103.98-方向1', help: 'shown' }]);
  assert.deepEqual(await demo('98-2', 1), [{ cell: '103.98-格5', help: 'shown' }]);
  assert.deepEqual(await demo('98-2', 8), [{ cell: '103.98-格10', help: 'guided' }]);
  check('跨问给出的数记为已揭晓，自选的住户和分类只记为引导', true);
} finally {
  globalThis.fetch = original;
}
done();
