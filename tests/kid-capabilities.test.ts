/** 优先使用每位老师的实时状态。课本入口、播放与录音是三个各自独立的判断。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { kidMedia, localBookEntry, teacherAvailable } from '../src/ui/kid/capabilities.ts';

assert.equal(teacherAvailable({}, true), true);
assert.equal(teacherAvailable({}, false), false);
assert.equal(teacherAvailable({ capabilities: { live: false } }, true), false);
assert.equal(teacherAvailable({ capabilities: { live: true } }, false), true);

const book = { base: 'textbook', kind: 'start', cover: { kind: 'book' } };
assert.equal(localBookEntry(book), true);
assert.equal(localBookEntry({ ...book, cover: null }), false);
assert.equal(localBookEntry({ ...book, kind: 'lecture' }), false);
assert.equal(localBookEntry({ ...book, base: 'homework' }), false);
const device = { secure: true, getUserMedia: true, audio: true, webAudio: true };
assert.deepEqual(kidMedia(device), { playback: true, capture: true });
for (const absent of [{ secure: false }, { webAudio: false }, { getUserMedia: false }, { permission: 'denied' as const }]) {
  assert.deepEqual(kidMedia({ ...device, ...absent }), { playback: true, capture: false });
}
assert.deepEqual(kidMedia({ ...device, audio: false }), { playback: false, capture: true });
console.log('本地课本、老师、录音和播放能力分别判断通过');
