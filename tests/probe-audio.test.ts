/** 浏览器验收要走真实解码和播放时钟。这里只在内存中比较样本，不启用声卡。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { startFakeTts, WORD_MS } from './_fake-tts.ts';
import { startFakeRealtime } from './_fake-realtime.ts';

async function samples(wav: 'silent' | 'tone', timed: boolean, voice = 'demo') {
  const tts = await startFakeTts({ wav, vadVoice: 'input' });
  try {
    const r = await fetch(tts.url, {
      method: 'POST', body: JSON.stringify({ input: { text: '先看 一排', voice } }),
      headers: timed ? { 'X-DashScope-SSE': 'enable' } : {},
    });
    if (!timed) {
      const { output } = await r.json();
      return Buffer.from(await (await fetch(output.audio.url)).arrayBuffer());
    }
    const ev = JSON.parse((await r.text()).split('data:')[1]);
    assert.equal(ev.output.sentence.words.at(-1).end_time, 5 * WORD_MS);
    return Buffer.from(ev.output.audio.data, 'base64');
  } finally { await tts.close(); }
}

for (const timed of [false, true]) {
  const before = await samples('tone', timed), after = await samples('silent', timed);
  assert.equal(after.toString('ascii', 8, 12), 'WAVE');
  assert.deepEqual(after.subarray(0, 44), before.subarray(0, 44));
  assert.equal(after.length, before.length);
  assert.equal(after.length - 44, timed ? 6 * WORD_MS * 48 : 1150 * 48);
  assert.ok(before.subarray(44).some(v => v));
  assert.ok(after.subarray(44).every(v => !v), '点读和整段讲解都只有静音采样');
}

assert.ok((await samples('silent', false, 'input')).subarray(44).some(v => v), '只给离线解码的麦克风输入保留非零采样');
assert.ok((await samples('silent', true, 'input')).subarray(44).every(v => !v), '即使选到同一个音色，逐字配音仍静音');

const mouth = await startFakeRealtime();
const ws = new WebSocket(mouth.endpoint);
try {
  const pcm = await new Promise<Buffer>((resolve, reject) => {
    ws.onerror = reject;
    ws.onmessage = e => {
      const event = JSON.parse(e.data);
      if (event.type === 'session.created') ws.send(JSON.stringify({ type: 'response.create' }));
      if (event.type === 'response.audio.delta') resolve(Buffer.from(event.delta, 'base64'));
    };
  });
  assert.equal(pcm.length, mouth.audioMs * 48);
  assert.ok(pcm.every(v => !v), '实时回复起停时没有非零直流分量');
} finally { ws.close(); mouth.close(); }
