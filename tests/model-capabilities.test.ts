/**
 * 临时家庭从未配百炼到开通、故障再恢复。只允许回环假服务，检测真实请求和记账副作用。
 * 直接走孩子的首页、听写、WebSocket 升级和 Runner，避免只测按钮状态。
 */
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { join } from 'node:path';
import { keysHome, writeKeys } from './_keys.ts';
import { startFakeTts } from './_fake-tts.ts';
import { startFakeTeacher } from './_fake-teacher.ts';
import { CHAT_RUN, writeChat } from './_chat.ts';

const home = keysHome();
process.env.HOME = process.env.USERPROFILE = home;
for (const k of Object.keys(process.env)) if (k.startsWith('COTUTOR_')) delete process.env[k];
const external: string[] = [];
const original = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const u = new URL(input instanceof Request ? input.url : input);
  if (u.hostname === '127.0.0.1') return original(input, init);
  external.push(u.host);
  return Promise.reject(new Error('测试家庭禁止联网'));
};
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, kidHome } = await import('../src/app/http/app.ts');
const { modelCapabilities, speechOptions } = await import('../src/app/machine/model-capabilities.ts');
const { makeLiveUpgrade } = await import('../src/app/ws/route.ts');
const { synthesize, synthesizeTimed } = await import('../src/media/tts.ts');
const { dictationDeps } = await import('../src/app/dictation/route.ts');
const { autoBookkeep } = await import('../src/runtime/auto-bookkeep.ts');
const { readIndex } = await import('../src/runtime/journal/store.ts');
const tts = await startFakeTts(), teacher = await startFakeTeacher();
const server = createServer();

try {
  const tutor = 'math-tutor', now = new Date(2026, 11, 31, 10);
  const { root } = await initWorkspace({ slug: 'local', name: '小明', dir: join(home, 'local') });
  writeChat(root, [tutor]);
  const ws = loadWorkspace(root);
  ws.config.vault.autoBookkeep = true;
  const env: NodeJS.ProcessEnv = { HOME: home };
  const ctx = createContext(ws, { env, now: () => now });
  const caps = () => modelCapabilities(ctx, tutor);
  const empty = { live: false, state: 'unconfigured', vision: false, tts: false, bookkeep: false };
  const ready = { live: true, state: 'ready', vision: true, tts: true, bookkeep: true };
  const page = async () => (await kidHome(ctx, now)).tutors.find(t => t.name === tutor)!;
  assert.deepEqual((await page()).capabilities, empty);
  assert.equal((await page()).hasVoice, true);

  const upgrade = makeLiveUpgrade();
  server.on('upgrade', (req, socket, head) => {
    void upgrade(req, socket, head, ctx).then(took => { if (!took) socket.destroy(); });
  });
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const connect = () => new Promise<number | undefined>((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: address.port, path: '/api/live/math-tutor/ws',
      headers: { Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==' } },
    res => { res.resume(); resolve(res.statusCode); });
    req.on('upgrade', (_, socket) => { socket.destroy(); resolve(101); });
    req.on('error', reject);
    req.end();
  });
  assert.equal(await connect(), 503);
  assert.equal(upgrade.openCalls(), 0);

  // 同一台测试电脑还有假模型。空家庭不能误用进程环境中的端点，也不能把它当成自己的能力。
  process.env.COTUTOR_TTS_ENDPOINT = tts.url;
  const say = { text: '你好', voice: 'longanlingxin_v3.1' };
  const audio = dictationDeps(ctx);
  assert.equal(await audio.say(say.text, tutor), null);
  const picture = { data: Buffer.from('image'), mime: 'image/png' };
  assert.equal((await audio.recognize(picture, () => {})).ok, false);
  assert.equal(tts.requests.length, 0);
  const injected = createContext(ws, { env: { HOME: home, COTUTOR_TTS_ENDPOINT: tts.url, COTUTOR_BRAIN_ENDPOINT: teacher.baseURL },
    look: async () => ({ ok: true, text: '字', ms: 0 }), now: () => now });
  assert.deepEqual(modelCapabilities(injected, tutor), { ...empty, vision: true, tts: true, bookkeep: true });
  const online = speechOptions(injected, say.voice);
  assert.ok((await synthesize(say, online)).file);
  assert.ok((await synthesizeTimed(say, online)).file);
  const local = speechOptions(ctx, say.voice);
  assert.ok((await synthesize(say, local)).file);
  assert.ok((await synthesizeTimed(say, local)).words.length);
  const miss = { ...say, text: '明天' };
  assert.equal((await synthesize(miss, { ...online, cacheOnly: true })).file, null);
  assert.equal((await synthesizeTimed(miss, { ...online, cacheOnly: true })).file, null);
  assert.equal(tts.requests.length, 2);

  // 有过对话后家长移除了 key。不能消耗自动记账次数、写失败话题或触发整理记忆。
  const talk = await injected.runner.send(tutor, { from: 'kid', text: '帮我看看钟面', newThread: true, activity: CHAT_RUN });
  await talk.done;
  const date = '2026-12-31', before = await readIndex(ws, tutor, date);
  assert.equal(before.messages.length, 1);
  const manual = await ctx.runner.bookkeep(tutor, date, [talk.job]);
  assert.deepEqual(manual.queued, []);
  assert.match(manual.skipped[0].why, /暂时不能记账/);
  assert.deepEqual(await autoBookkeep(ctx.runner, ws, new Date(2027, 0, 1, 10)), []);
  assert.deepEqual(await readIndex(ws, tutor, date), before);

  writeKeys(home, { payg: 'sk-local-only' });
  assert.deepEqual(caps(), { ...empty, vision: true, bookkeep: true });
  writeKeys(home, { payg: 'sk-local-only', workspaceId: 'workspace-test' });
  assert.deepEqual((await page()).capabilities, ready);
  await ctx.bailian.note('mouth', 'InvalidApiKey');
  assert.deepEqual(caps(), { ...empty, state: 'blocked' });
  assert.equal(await connect(), 503);
  assert.equal(upgrade.openCalls(), 0);
  assert.equal((await audio.recognize(picture, () => {})).ok, false);
  assert.ok((await synthesize(say, speechOptions(ctx, say.voice))).file);
  ctx.bailian.fine();
  await ctx.bailian.note('mouth', 'network');
  await ctx.bailian.note('mouth', 'network');
  assert.deepEqual(caps(), { ...empty, state: 'offline' });
  ctx.bailian.fine();
  assert.deepEqual(caps(), ready);

  // Token Plan 只支持部分模型和旧音色，不能据此开通实时老师或所有音色。
  writeKeys(home, { payg: 'sk-sp-plan' });
  ws.config.dictation.model = 'qwen3.8-max';
  ws.config.tutors[tutor].voice = 'longanlingxin_v3.1';
  ws.config.tutors[tutor].runtime = 'plan';
  ws.config.runtimes.plan = { api: 'bailian', model: 'qwen4-max' };
  assert.deepEqual(caps(), { ...empty, vision: true, bookkeep: true });
  ws.config.tutors[tutor].voice = 'qwen-audio-3.0-tts-plus-test';
  ws.config.runtimes.plan.model = 'qwen-plus';
  assert.deepEqual(caps(), { ...empty, vision: true, tts: true });
  assert.deepEqual(external, []);
  console.log('临时家庭的本地资源、实时连接、识图、配音和记账能力独立通过');
} finally {
  globalThis.fetch = original;
  server.close();
  await Promise.all([tts.close(), teacher.close()]);
  rmSync(home, { recursive: true, force: true });
}
