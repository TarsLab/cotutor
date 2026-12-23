/** 模拟长课进度请求延迟。改写一题、换课和仅跟学都不应恢复过期勋章。 */
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { pageGroups, pageZones, SQUARES_ZONE } from '../src/schema/book-squares.ts';
import { pageGrades } from '../src/ui/stage/book-square-grade.ts';
import { check, done } from './_check.ts';

const zones = Array.from({ length: 18 }, (_, i) => pageZones(78 + i)).flat();
const questions = zones.filter(zone => zone !== SQUARES_ZONE).map(zone => ({ zone }));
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
  const grades = pageGrades('/grade?tutor=math', questions, true, () => refreshed++);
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
  pageGrades('/grade?tutor=math', [{ zone: '86-3' }], false, () => refreshed++).load();
  await setImmediate();
  assert.equal(requests.length, 2);
  assert.equal(refreshed, 1);
  check('离开一课忽略未完成的回包，纯跟学不请求', true);
} finally {
  globalThis.fetch = original;
}
done();
