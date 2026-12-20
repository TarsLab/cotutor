/**
 * 用可辨别次序的合成波形检查第 76 页分句和播放。模拟 WebKit 挂起、收起时迟到的 ended，
 * 以及没有任何音色的平板。测试不使用真实配音、操作系统的声音或计时延迟。
 */
import assert from 'node:assert/strict';
import { gridClips, gridVoice } from '../src/app/http/grid-voice.ts';
import { TutorSchema } from '../src/schema/config.ts';
import type { Workspace } from '../src/schema/workspace.ts';
import { GRID_CUES, GRID_HZ } from '../src/schema/book-grid-voice.ts';
import { wavOfPcm } from '../src/shared/wav.ts';
import { GridVoice } from '../src/ui/stage/book-grid-voice.ts';

const gap = Buffer.alloc(GRID_HZ * 2);
const parts = GRID_CUES.map((_, i) => Buffer.alloc(GRID_HZ / 2, i + 1));
const audio = Buffer.concat(parts.flatMap(p => [p, gap]));
const clips = gridClips(wavOfPcm(audio, GRID_HZ));
assert.ok(clips);
assert.deepEqual(Object.keys(clips), GRID_CUES);
for (const [i, text] of GRID_CUES.entries()) {
  const data = Buffer.from(clips[text], 'base64');
  assert.ok(data.includes(parts[i]));
  assert.ok(data.length < GRID_HZ);
}
assert.equal(gridClips(wavOfPcm(audio, 16000)), null);
assert.equal(gridClips(wavOfPcm(audio.subarray(parts[0].length), GRID_HZ)), null);
assert.equal(gridClips(wavOfPcm(Buffer.from(''), GRID_HZ)), null);
const tutors: Workspace['config']['tutors'] = { english: TutorSchema.parse({ display: '外教', subject: '英语' }) };
const ws = { config: { tutors } } as Workspace;
assert.equal((await gridVoice(ws, new URLSearchParams('tutor=english'))).status, 404);
assert.equal((await gridVoice(ws, new URLSearchParams('tutor=missing'))).status, 404);

class Source {
  buffer?: { samples: Float32Array };
  onended?: () => void;
  stopped = false;
  connect() {}
  start() { played.push(this); }
  stop() { this.stopped = true; }
  disconnect() {}
}
const played: Source[] = [];
let resumes = 0, closed = 0;
class FakeAudio {
  state = 'suspended';
  async resume() { resumes++; this.state = 'running'; }
  async close() { closed++; }
  createBuffer(_channels: number, size: number, hz: number) {
    const samples = new Float32Array(size);
    return { duration: size / hz, samples, getChannelData: () => samples };
  }
  createBufferSource() { return new Source(); }
}
const timers = new Set<() => void>();
Object.assign(globalThis, {
  AudioContext: FakeAudio,
  window: {
    setTimeout(fn: () => void) { timers.add(fn); return fn; },
    clearTimeout(fn: () => void) { timers.delete(fn); },
  },
  fetch: async () => ({ status: 200, json: async () => clips }),
});
const voice = new GridVoice('math');
voice.unlock();
await new Promise<void>(r => setImmediate(r));
assert.equal(resumes, 1);
const first = Promise.all(GRID_CUES.slice(0, 11).map(text => voice.speak(text)));
for (let i = 0; i < 11; i++) {
  assert.equal(played.length, i + 1);
  const data = played[i].buffer!.samples;
  assert.equal(data[Math.floor(data.length / 2)] * 32768, (i + 1) * 257);
  played[i].onended!();
}
await first;
assert.equal(timers.size, 0);

const cancelled = Promise.all([voice.speak('转了四分之一圈。'), voice.speak('拼成了正方形，五个五。')]);
const oldEnd = played.at(-1)!.onended!;
voice.stop();
await cancelled;
assert.equal(played.length, 12);
assert.ok(played.at(-1)!.stopped);
const next = voice.speak('一');
oldEnd();
assert.equal(timers.size, 1);
// Safari 暂停播放、没有 ended 时仍要完成，避免下一步卡住。
for (const expire of [...timers]) expire();
await next;
assert.ok(played.at(-1)!.stopped);
assert.equal(timers.size, 0);
voice.dispose();
await voice.speak('二');
assert.equal(closed, 1);
assert.equal(played.length, 13);

Object.assign(globalThis, { fetch: async () => { throw new Error('离线'); } });
const silent = new GridVoice('math');
const beat = silent.speak('三');
assert.equal(timers.size, 1);
for (const expire of [...timers]) expire();
await beat;
assert.equal(timers.size, 0);
silent.dispose();
