/** 浏览器回归用临时 workspace，走正式 HTTP 路由、实时连接和落盘。模型和配音只连本机测试端点。 */
import { createServer } from 'node:http';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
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

async function serve(home, { homePage = false, lectureWorkbook = false, tutor, dictation = false, textbook = false, mathTextbook, chineseTextbook, sandbox = false, transcript, audioMs }) {
  delete process.env.COTUTOR_WORKSPACE;
  const teacher = await startFakeTeacher();
  const mouth = await startFakeRealtime();
  if (Array.isArray(transcript)) mouth.kidTexts = transcript;
  else if (transcript) mouth.kidText = transcript;
  if (audioMs) mouth.audioMs = audioMs;
  const tts = await startFakeTts({ tone: true });
  process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
  process.env.COTUTOR_LIVE_ENDPOINT = mouth.endpoint;
  process.env.COTUTOR_TTS_ENDPOINT = tts.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { openSandbox } = await import('../src/app/cli/sandbox.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createBailian } = await import('../src/app/machine/bailian.ts');
  const { createContext, createHandler } = await import('../src/app/http/app.ts');
  const { makeLiveUpgrade } = await import('../src/app/ws/route.ts');
  const { localDate } = await import('../src/shared/time.ts');

  const workspace = await initWorkspace({ slug: 'probe', name: '小明', dir: join(home, 'ws') });
  const root = sandbox ? (await openSandbox(workspace.root)).root : workspace.root;
  const cf = join(root, 'cotutor.json');
  const cfg = JSON.parse(readFileSync(cf, 'utf8'));
  cfg.runtimes.api = { api: 'bailian', model: 'fake-stream' };
  const guideFile = mathTextbook ?? chineseTextbook;
  if (guideFile) {
    const { writeKeys } = await import('../tests/_keys.ts');
    writeKeys(home, { payg: 'local-probe', workspaceId: 'local-probe' });
    const who = mathTextbook ? 'math-tutor' : 'chinese-tutor';
    cfg.tutors[who].book = basename(guideFile);
    cfg.live = { ...cfg.live, voices: { ...cfg.live?.voices, [who]: 'Serena' } };
  }
  if (textbook) cfg.tutors['chinese-tutor'].book = '语文二年级上册.pdf';
  writeFileSync(cf, JSON.stringify(cfg));
  const words = [{ full: '3.心理辅导室的东面有两间教室。', box: [100, 560, 800, 620] }, { question: '3', box: [80, 520, 920, 840] }].map(x => JSON.stringify(x)).join('\n');
  const ctx = createContext(loadWorkspace(root), textbook ? { look: async o => { o.onDelta?.(words + '\n'); return { ok: true, text: words, ms: 1 }; } } : {});
  // 数学探针会撤下临时 key。就绪状态照真实配置判断，声音和追问仍只走上面的本机端点。
  if (guideFile) ctx.bailian = createBailian({ env: { ...process.env, COTUTOR_LIVE_ENDPOINT: undefined } });
  if (textbook) {
    // 用测试书的同一批字和坐标画 PDF，放入临时教材库。PDF 与分块都不需要家里的教材。
    const { pages, bookIndexOf } = await import('../tests/_book.ts');
    const { jpegPdf } = await import('../src/shared/pdf.ts');
    const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
    const { createRequire } = await import('node:module');
    const { createHash } = await import('node:crypto');
    const require = createRequire(import.meta.url);
    const { createCanvas } = createRequire(require.resolve('pdfjs-dist/package.json'))('@napi-rs/canvas');
    const pdf = jpegPdf(pages.map(pg => {
      const canvas = createCanvas(pg.w, pg.h), g = canvas.getContext('2d');
      g.fillStyle = 'white'; g.fillRect(0, 0, pg.w, pg.h); g.fillStyle = 'black';
      for (const i of pg.items) { g.font = i.z + 'px sans-serif'; g.fillText(i.s, i.x, i.y); }
      return canvas.toBuffer('image/jpeg');
    }));
    const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
    const index = { ...bookIndexOf(), sha, file: cfg.tutors['chinese-tutor'].book };
    const cache = join(root, '.cotutor', 'textbooks');
    mkdirSync(cache, { recursive: true }); mkdirSync(ctx.ws.paths.textbooks, { recursive: true });
    writeFileSync(join(ctx.ws.paths.textbooks, index.file), pdf);
    writeFileSync(join(cache, sha + '.json'), JSON.stringify(index));
    await rememberBook(ctx.ws, index.file, '小鱼吹泡泡', new Date());
  }
  if (guideFile) {
    const { bookIndex } = await import('../src/memory/textbook-pdf.ts');
    const { bookLesson } = await import('../src/board/lesson-fit.ts');
    const { bookSheets, bookCut } = await import('../src/chalk/index.ts');
    const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
    const file = basename(guideFile), title = mathTextbook ? '7～9的表内乘、除法' : '语文园地一';
    mkdirSync(ctx.ws.paths.textbooks, { recursive: true });
    cpSync(guideFile, join(ctx.ws.paths.textbooks, file));
    const index = await bookIndex(ctx.ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file);
    const lesson = bookLesson(index, title);
    const sheet = bookSheets(lesson.pages, undefined, bookCut(index.pages)).find(s => s.n === (mathTextbook ? 81 : 16));
    const y = sheet.top + (mathTextbook ? 230 : 560);
    await rememberBook(ctx.ws, file, title, new Date(), [0, y, 1000, y + 700]);
  }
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
  if (homePage) {
    for (const dir of ['bundles','lectures']) cpSync(fileURLToPath(new URL('../tests/fixtures/' + dir, import.meta.url)), join(root, dir), { recursive: true });
    cfg.kid ??= {};
    cfg.kid.tutorOrder = ['chinese-tutor', 'math-tutor', 'english-tutor'];
    writeFileSync(cf, JSON.stringify(cfg));
    await ctx.reload();
  }
  if (lectureWorkbook) {
    const { writePracticeLecture, writePracticeWorkbook } = await import('../tests/_lecture-workbook.ts');
    writePracticeLecture(ctx.ws.dirs.lectures);
    writePracticeWorkbook(ctx.ws.paths.workbooks);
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
