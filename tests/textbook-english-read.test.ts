/** 英语 PDF 课堂里，轻点一句要有自己的完整配音。用假配音核对整题缓存和换版后旧课页上的句子与插图。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { keysHome } from './_keys.ts';
import { startFakeTts, WORD_MS } from './_fake-tts.ts';
import { installEnglishBook } from './_english-book.ts';

const home = keysHome({ payg: 'test-key' });
process.env.HOME = home;
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { root } = await initWorkspace({ slug: 'reader', dir: join(home, 'ws') });
  const ws = loadWorkspace(root), ctx = createContext(ws);
  const { file: b, e, p, sents } = await installEnglishBook(ws);
  const get = (path: string, extra: Record<string, string> = {}) => route('GET',
    '/api/kid/textbook/' + path + '?' + new URLSearchParams({ b, e, p, tutor: 'english-tutor', ...extra }), ctx);
  const lines = await get('lines');
  assert.equal(lines.status, 200);
  const { generation, revision } = lines.json as { generation: string; revision: string };
  assert.ok(generation && revision);
  const unit = { generation, revision, unit: '0' };
  const sentence = { ...unit, item: '1' };
  const figure = { generation, revision, z: '1-1.4', meta: '1' };
  // 已配置合成时，自学页的只读请求也不得触发模型。检查命中和未命中两种情况。
  assert.equal((await get('read', { ...sentence, cached: '1' })).status, 404);
  assert.equal((await get('say', { ...figure, cached: '1' })).status, 404);
  assert.equal(fake.requests.length, 0);
  const [tap, duplicate] = await Promise.all([get('read', sentence), get('read', sentence)]);
  assert.equal(tap.status, 200);
  assert.deepEqual(duplicate.json, tap.json);
  const clip = tap.json as { times: number[][]; audio: string };
  assert.deepEqual(clip.times, [[WORD_MS]]);
  const audio = await route('GET', '/api/kid/reading/' + clip.audio + '.mp3', ctx);
  assert.equal(audio.file, (await get('read', { ...sentence, audio: '1' })).file);
  assert.equal((await readFile(audio.file!, 'utf8')).split(':').at(-1), sents[1]);
  const full = await get('read', unit);
  assert.equal(full.status, 200);
  const whole = full.json as { times: number[][]; audio: string };
  assert.notEqual(clip.audio, whole.audio);
  assert.equal(whole.times[0].length, sents.length);
  const picture = await get('say', figure);
  assert.equal(picture.status, 200);
  assert.deepEqual((await get('read', { ...sentence, cached: '1' })).json, tap.json);
  assert.deepEqual((await get('say', { ...figure, cached: '1' })).json, picture.json);
  assert.deepEqual(fake.requests.map(r => r.text), [sents[1], sents.join(' '), 'teacher']);
  for (const item of ['-1', '', '0.5', String(sents.length)]) {
    assert.equal((await get('read', { ...unit, item })).status, 404);
  }
  assert.equal((await get('read', { ...sentence, unit: '99' })).status, 404);
  assert.equal((await get('read', { ...sentence, generation: 'bad' })).status, 404);
  assert.equal((await get('say', { ...figure, generation: 'bad' })).status, 404);

  // 升级同一册后，旧页可以继续听原稿。只传旧 revision 而没有锁定安装代时，不能把同一位置的新稿念出来。
  const updated = await installEnglishBook(ws, 2);
  assert.equal((await get('read', { unit: '0', item: '1', revision })).status, 409);
  assert.equal((await get('say', { z: figure.z, revision })).status, 409);
  assert.deepEqual((await get('read', sentence)).json, tap.json);
  assert.deepEqual((await get('read', unit)).json, full.json);
  assert.deepEqual((await get('say', figure)).json, picture.json);
  assert.equal(fake.requests.length, 3);
  assert.equal((await get('read', { unit: '0', item: '1' })).status, 200);
  assert.equal((await get('say', { z: figure.z, meta: '1' })).status, 200);
  assert.deepEqual(fake.requests.slice(3).map(r => r.text), [updated.sents[1], 'desk']);
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
