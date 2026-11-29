/** 浏览器回归用临时 workspace，走正式 HTTP 路由、实时连接和落盘。模型和配音只连本机测试端点。 */
import { createServer } from 'node:http';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from './_guard.mjs';
import { fileURLToPath } from 'node:url';
import { startFakeTeacher } from '../tests/_fake-teacher.ts';
import { startFakeRealtime } from '../tests/_fake-realtime.ts';
import { startFakeTts } from '../tests/_fake-tts.ts';

export async function pageService(dir, options = {}) {
  const home = join(dir, 'service');
  mkdirSync(home);
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), home, JSON.stringify(options)], {
    env: { ...process.env, HOME: home, USERPROFILE: home },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  const exit = new Promise((resolve) => child.once('exit', resolve));
  const base = await new Promise((resolve, reject) => {
    child.once('message', resolve);
    child.once('error', reject);
    child.once('exit', (code) => reject(new Error('测试服务启动失败 ' + code)));
  });
  return {
    base,
    async close(browser) {
      if (browser && browser.exitCode === null && browser.signalCode === null) {
        const closed = new Promise((resolve) => browser.once('exit', resolve));
        browser.kill();
        await closed;
      }
      if (child.connected) child.disconnect();
      await exit;
      rmSync(home, { recursive: true, force: true });
      rmSync(join(dir, 'chrome'), { recursive: true, force: true });
      if (!readdirSync(dir).length) rmSync(dir, { recursive: true });
    },
  };
}

async function serve(home, { homePage = false, tutor, dictation = false, sandbox = false, transcript, audioMs }) {
  delete process.env.COTUTOR_WORKSPACE;
  const teacher = await startFakeTeacher();
  const mouth = await startFakeRealtime();
  if (transcript) mouth.kidText = transcript;
  if (audioMs) mouth.audioMs = audioMs;
  const tts = await startFakeTts({ tone: true });
  process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
  process.env.COTUTOR_LIVE_ENDPOINT = mouth.endpoint;
  process.env.COTUTOR_TTS_ENDPOINT = tts.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { openSandbox } = await import('../src/app/cli/sandbox.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, createHandler } = await import('../src/app/http/app.ts');
  const { makeLiveUpgrade } = await import('../src/app/ws/route.ts');
  const { publishHome } = await import('../src/runtime/home/store.ts');
  const { localDate } = await import('../src/shared/time.ts');

  const workspace = await initWorkspace({ slug: 'probe', name: '小明', dir: join(home, 'ws') });
  const root = sandbox ? (await openSandbox(workspace.root)).root : workspace.root;
  const cf = join(root, 'cotutor.json');
  const cfg = JSON.parse(readFileSync(cf, 'utf8'));
  cfg.runtimes.api = { api: 'bailian', model: 'fake-stream' };
  writeFileSync(cf, JSON.stringify(cfg));
  const ctx = createContext(loadWorkspace(root));
  if (dictation) {
    const { dictationBook } = await import('../tests/_dictation-book.ts');
    const { createHash } = await import('node:crypto');
    const pdf = Buffer.from('%PDF-1.4\nword-table-fixture');
    const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
    const cache = join(root, '.cotutor', 'textbooks');
    mkdirSync(cache, { recursive: true });
    mkdirSync(ctx.ws.paths.textbooks, { recursive: true });
    writeFileSync(join(ctx.ws.paths.textbooks, dictationBook.file), pdf);
    writeFileSync(join(cache, sha + '.json'), JSON.stringify({ ...dictationBook, sha }));
  }
  if (homePage || dictation) {
    const md = ['---', 'for: ' + localDate(ctx.now()), '---', ''];
    if (homePage) {
      for (const dir of ['bundles', 'lectures']) {
        cpSync(fileURLToPath(new URL('../tests/fixtures/' + dir, import.meta.url)), join(root, dir), { recursive: true });
      }
      md.push('```tutor chinese-tutor', 'activity 看图说话 我要看图说话', '```', '',
        '```tutor math-tutor', '小课堂 2026-09-18-po13-jian-8 13 减 8 怎么拆', '小课堂 2026-10-06-pingjunfen 平均分怎么分', '```');
    }
    if (dictation) md.push('', '```dictation chinese-tutor', '春天', '鼓励', '叶', '```', '',
      '```dictation english-tutor', 'red', 'yellow yellow, a yellow bus', '🚌 bus', '```');
    mkdirSync(ctx.ws.dirs.home, { recursive: true });
    writeFileSync(join(ctx.ws.dirs.home, 'draft.md'), md.join('\n') + '\n');
    const pub = await publishHome(ctx.ws, { now: ctx.now() });
    if (!pub.ok) throw new Error(JSON.stringify(pub.check.issues));
  }
  for (const who of tutor ? [tutor] : homePage ? Object.keys(cfg.tutors) : []) {
    const turn = await ctx.runner.send(who, { from: 'kid', text: '看一下作业', activity: { name: '检查作业', params: {} }, newThread: true, live: {} });
    await turn.done;
  }
  const upgrade = makeLiveUpgrade({ endpoint: mouth.endpoint });
  const server = createServer(createHandler(ctx));
  server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then((ok) => { if (!ok) socket.destroy(); }); });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return {
    base: 'http://127.0.0.1:' + server.address().port,
    async close() {
      mouth.close();
      server.closeAllConnections();
      await Promise.all([teacher.close(), tts.close(), new Promise((r) => server.close(r))]);
    },
  };
}

if (process.send && process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(process.argv[2], JSON.parse(process.argv[3]));
  process.once('disconnect', async () => { await server.close(); process.exit(0); });
  process.send(server.base);
}
