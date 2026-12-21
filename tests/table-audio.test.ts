/** 用独立 MP3 帧和模拟波形验校准、补录和索引。单字读音与缓存调用走和课堂一样的本机配音替身。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { prepareTable, replacements, speechSpans } from '../scripts/table-audio.ts';
import { cachedTable, tableIndex } from '../src/app/http/table-audio.ts';
import type { ReadText } from '../src/chalk/index.ts';
import { keysHome } from './_keys.ts';
import { startFakeTts } from './_fake-tts.ts';

const voice = 'longanlingxin_v3.1';
const frame = Buffer.alloc(480);
frame.set([0xff, 0xf3, 0xe4, 0xc4]);
const raw = Buffer.concat(Array(80).fill(frame));
const tag = Buffer.from([73, 68, 51, 3, 0, 0, 0, 0, 0, 3, 0, 0, 0]);
const mp3 = Buffer.concat([tag, raw]);
const hash = (audio: Buffer) => createHash('sha256').update(audio).digest('hex').slice(0, 24);
const id = hash(mp3);
const samples = (...edges: number[]) => {
  const x = new Float32Array(80 * 576);
  for (let i = 0; i < edges.length; i += 2) x.fill(.2, edges[i] * 24, edges[i + 1] * 24);
  return x;
};
const joined = samples(120, 480, 660, 890, 1210, 1750);
assert.equal(speechSpans(joined, false).length, 3);
assert.deepEqual(speechSpans(joined, true), [{ from: 120, to: 890 }, { from: 1210, to: 1750 }]);
assert.deepEqual(replacements(3, speechSpans(joined, true)), [-1, -1, -1], '段数不符又没复听时不猜漏在哪一字');
assert.throws(() => replacements(3, speechSpans(joined, true), [2, 2]));
assert.equal(speechSpans(samples(), false).length, 0);
const decoder = (...buffers: Float32Array[]) => ({
  async reset() {},
  decode() {
    const pcm = buffers.shift();
    assert.ok(pcm, '命中缓存后不再解码');
    return { channelData: [pcm], samplesDecoded: pcm.length, sampleRate: 24000, errors: [] };
  },
});
const home = keysHome({ payg: 'test', workspaceId: 'test' }), fake = await startFakeTts({ mp3 });
const options = (name: string) => ({ cacheDir: join(home, name), env: { HOME: home, COTUTOR_TTS_ENDPOINT: fake.url } });
const part: ReadText = { list: '识字表', sents: ['行', '蝴', '蝶'], readings: ['háng', 'hú', 'dié'], rows: [], no: 0, line: { i: 0, n: 1 } };
try {
  const opts = options('cut'), dir = opts.cacheDir;
  assert.equal(await cachedTable(part, voice, dir, null), null);
  assert.equal(fake.requests.length, 0);
  assert.deepEqual(await prepareTable(part, voice, opts, decoder(joined)), { audio: id, reused: false, repaired: [] });
  const group = await cachedTable(part, voice, dir, null);
  assert.ok(group?.items);
  assert.deepEqual(group.times, [[24, 576, 1128]]);
  for (const [i, clip] of group.items.entries()) {
    const audio = await readFile(join(dir, clip.audio + '.mp3'));
    assert.deepEqual(audio, mp3.subarray(clip.offset, clip.offset + clip.length));
    assert.equal(clip.offset, tag.length + group.times[0][i] * 20);
    assert.deepEqual(await cachedTable(part, voice, dir, i), { audio: clip.audio, times: [[0]], end: clip.end });
  }
  assert.equal(await cachedTable({ ...part, readings: ['xíng', 'hú', 'dié'] }, voice, dir, null), null);
  assert.equal((await prepareTable(part, voice, opts, decoder())).reused, true);
  const index = tableIndex(join(dir, id + '.mp3'));
  const bad = JSON.parse(await readFile(index, 'utf8'));
  bad.items[1].offset += 480;
  await writeFile(index, JSON.stringify(bad));
  assert.equal(await cachedTable(part, voice, dir, null), null);
  assert.equal(fake.requests.length, 1);

  const fix = options('fix'), first = samples(120, 480, 960, 1750), single = samples(100, 750);
  const done = await prepareTable(part, voice, fix, decoder(first, single, single), { [id]: [1, 2] });
  assert.deepEqual(done.repaired, [1, 2]);
  assert.notEqual(done.audio, id);
  assert.deepEqual(fake.requests.slice(2).map(x => [x.text, x.pronunciation]), [['蝴', [{ 蝴: 'hu2' }]], ['蝶', [{ 蝶: 'die2' }]]]);
  const result = await cachedTable(part, voice, fix.cacheDir, null);
  assert.ok(result?.items);
  assert.deepEqual(result.times, [[24, 720 + 24, 720 + 1920 + 24]]);
  assert.equal(result.end, 720 + 1920 * 2);
  assert.equal((await readFile(join(fix.cacheDir, result.audio + '.mp3'))).length, result.end * 20);
  const fail = options('reject');
  await assert.rejects(prepareTable(part, voice, fail, decoder(first, joined), { [id]: [1, 2] }), /单项录音需要复听/);
  assert.equal(await cachedTable(part, voice, fail.cacheDir, null), null);
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
