/** 英语课本点图片和点句子的备用配音，用不同长度的模拟 MP3 核对缓存、失败和并发。 */
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { synthesize, synthesizeTimed } from '../src/media/tts.ts';
import { check, done } from './_check.ts';
import { startFakeTts } from './_fake-tts.ts';
import { keysHome } from './_keys.ts';

// MPEG-2 Layer III，24 kHz，恒定 160 kbps，每帧 24 毫秒。
function mp3(frames: number) {
  const frame = Buffer.alloc(480);
  frame.set([0xff, 0xf3, 0xe4, 0xc0]);
  return Buffer.concat(Array(frames).fill(frame));
}
const home = keysHome({ payg: 'sk-test', workspaceId: 'llm-test' });
const short = await startFakeTts({ mp3: mp3(19) });
const normal = await startFakeTts({ mp3: mp3(40), rejectText: 'classroom' });
const wav = await startFakeTts({ wav: 'tone' });
const opts = (url: string, englishTap = false) => ({
  cacheDir: join(home, 'tts'), englishTap, env: { HOME: home, USERPROFILE: home, COTUTOR_TTS_ENDPOINT: url },
});
const say = (text: string) => ({ text, voice: 'test' });
try {
  const teacher = say('teacher');
  const old = await synthesize(teacher, opts(short.url));
  const requests = await Promise.all(Array.from({ length: 8 }, () => synthesize(teacher, opts(normal.url, true))));
  check('首次命中旧的 456 毫秒音频，多个点读请求只补一次', short.requests.length === 1
    && normal.requests.length === 1 && normal.requests[0].instruction && normal.requests[0].text === teacher.text
    && requests.every(r => r.file === requests[0].file) && readFileSync(requests[0].file!).equals(mp3(40)));
  const again = await synthesize(teacher, opts(normal.url, true));
  check('再次点图直接拿备用，其他入口仍用原音', again.file === requests[0].file
    && (await synthesize(teacher, opts(normal.url))).file === old.file && readFileSync(old.file!).equals(mp3(19))
    && normal.requests.length === 1);
  const sentence = say('Twenty tables.');
  const clipped = await synthesizeTimed(sentence, opts(short.url));
  const timed = await synthesizeTimed(sentence, opts(normal.url, true));
  check('点句保留原文和配套的字时间，重播不另收费', timed.file !== clipped.file && timed.words.length > 0
    && normal.requests[1]?.sse && normal.requests[1]?.text === sentence.text && normal.requests[1]?.instruction
    && (await synthesizeTimed(sentence, opts(normal.url, true))).file === timed.file && normal.requests.length === 2);
  const bad = say('classroom');
  const initial = await synthesize(bad, opts(short.url));
  for (let i = 0; i < 3; i++) check('备用失败沿用原音', (await synthesize(bad, opts(normal.url, true))).file === initial.file);
  check('备用失败后不反复请求', normal.requests.length === 3);
  const before = short.requests.length;
  const tooShort = say('seventeen');
  const weak = await synthesize(tooShort, opts(short.url, true));
  check('备用也短就保留原音，重播两份缓存都能用', short.requests.length === before + 2
    && weak.file === (await synthesize(tooShort, opts(short.url))).file
    && weak.file === (await synthesize(tooShort, opts(short.url, true))).file && short.requests.length === before + 2);
  await synthesize(say('pen'), opts(short.url, true));
  await synthesizeTimed(say('你好'), opts(short.url, true));
  await synthesizeTimed(say('Sixteen teachers.'), opts(wav.url, true));
  check('短词、非英语、WAV 文件都不触发备用合成', short.requests.length === before + 4 && wav.requests.length === 1);
} finally {
  await Promise.all([normal.close(), short.close(), wav.close()]);
  rmSync(home, { recursive: true, force: true });
}
done();
