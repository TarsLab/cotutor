/** 英语课本预备配音。用模拟时钟验移动视口、在途复用和每课上限，不发请求也不播放。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { EnglishReading, englishVisible } from '../src/ui/kid/english-reading.ts';
import type { EnglishTarget } from '../src/ui/stage/protocol.ts';

const targets: EnglishTarget[] = [
  { k: 2, s: 0, box: [0, 0, 20, 20] },
  { k: 2, s: 1, box: [10, 50, 90, 60] },
  { k: 2, s: 1, box: [20, 60, 80, 70] },
  { z: 'desk', box: [30, 20, 70, 30] },
  { z: 'pen', box: [40, 75, 60, 85] },
  { k: 2, s: 2, box: [40, 100, 60, 110] },
];
assert.deepEqual(englishVisible(targets, [0, 0, 100, 100]), [targets[1], targets[3], targets[4]]);
assert.deepEqual(englishVisible(targets, [30, 100, 90, 200]), [targets[5]]);
assert.deepEqual(englishVisible(targets, [100, 0, 200, 200]), []);

mock.timers.enable({ apis: ['setTimeout'] });
const advance = async () => { mock.timers.tick(800); await setImmediate(); };
const calls: string[] = [];
let allowed = true, fail = true;
let resolveFirst!: (result: { audio: string }) => void;
const first = new Promise<{ audio: string }>(resolve => { resolveFirst = resolve; });
const reading = new EnglishReading(async url => {
  calls.push(url);
  if (url === 'first') return first;
  if (url === 'retry' && fail) throw Error('未取到');
  return { audio: url };
}, () => allowed);
try {
  reading.prepare(['gone']);
  mock.timers.tick(799);
  reading.prepare(['first', 'old']);
  await advance();
  assert.deepEqual(calls, ['first']);
  const tap = reading.load('first');
  reading.prepare(['first', 'new']);
  await advance();
  assert.deepEqual(calls, ['first']);
  resolveFirst({ audio: 'ready' });
  assert.deepEqual(await tap, { audio: 'ready' });
  await setImmediate();
  assert.deepEqual(calls, ['first', 'new']);
  allowed = false;
  reading.prepare(['hidden']);
  await advance();
  allowed = true;
  reading.prepare(['leaving']);
  reading.clear();
  await advance();
  assert.deepEqual(calls, ['first', 'new']);
  reading.prepare(['retry', 'after-failure']);
  await advance();
  fail = false;
  reading.prepare(['retry']);
  await advance();
  assert.deepEqual(calls.slice(2), ['retry']);
  assert.deepEqual(await reading.load('retry'), { audio: 'retry' });
  assert.deepEqual(calls.slice(2), ['retry', 'retry']);
  reading.clear();
  for (let i = 0; i < 5; i++) {
    reading.prepare(['a', 'b', 'c'].map(x => x + i));
    await advance();
  }
  assert.equal(calls.length, 4 + 12);
  assert.deepEqual(await reading.load('a4'), { audio: 'a4' });
  assert.equal(calls.length, 4 + 13);
} finally { mock.timers.reset(); }
