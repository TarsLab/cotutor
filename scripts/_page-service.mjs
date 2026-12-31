/** 浏览器回归用临时 workspace，走正式 HTTP 路由、实时连接和落盘。默认只连本机替身，数学交题、语文问字验收可单独启用真脑。 */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from './_guard.mjs';
import { fileURLToPath } from 'node:url';
import { bookPartBounds } from '../src/schema/index.ts';
import { startFakeTeacher } from '../tests/_fake-teacher.ts';
import { startFakeRealtime } from '../tests/_fake-realtime.ts';
import { startFakeTts } from '../tests/_fake-tts.ts';
import { PROBE_WAV } from './_quiet.mjs';

/** 讲稿包的目录里，哪一课带着这一页的这一块。子课只留自己那一截，整课开头的阅读提示不在里面，要用整课开 */
export function lessonAt(lessons, page, box) {
  return lessons.findLast(l => {
    if (l.pages ? page < l.pages[0] || l.pages.at(-1) < page : page < l.from) return false;
    const cut = l.pages && bookPartBounds(l, page);
    return !cut || (cut[0] <= box[1] && box[3] <= cut[1]);
  });
}

export async function pageService(dir, options = {}) {
  const live = options.liveMathBrain || options.liveChineseBrain;
  if (options.offlineOnly && (live || options.member)) throw new Error('断网探针只支持临时家庭和本机替身');
  if (live) {
    const math = options.liveMathBrain && options.mathTextbook && !options.liveChineseBrain && !options.chineseTextbook;
    const chinese = options.liveChineseBrain && options.chineseTextbook && !options.liveMathBrain && !options.mathTextbook;
    if (!process.argv.includes('--live-brain') || !process.env.HOME || !options.sandbox || !(math || chinese)
        || options.scienceTextbook || options.textbook || options.homePage || options.tutor)
      throw new Error('真脑验收仅限 --live-brain 指定的数学交题或语文认字课本沙盒');
  }
  const { member, ...settings } = options;
  // 只为回环会员模拟跨日使用，真会员验收不能改变自动检查节奏。
  if (options.autoGuides && (!member?.url || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(member.url).hostname)))
    throw new Error('自动更新探针只允许回环会员服务');
  // 正式会员路径必须用单独登录的临时 HOME。只让在线子进程使用，离线重启不带任何会员登录。
  const memberHome = member?.home && realpathSync(member.home);
  const localProse = options.autoGuides && options.chineseTextbook && memberHome;
  if (member && (live || options.sandbox || !options.mathTextbook && !localProse ||
      memberHome && (dirname(memberHome) !== realpathSync(tmpdir()) || !/^cotutor-member-probe-[A-Za-z0-9]+$/.test(basename(memberHome)))))
    throw new Error('会员探针需要临时家庭和独立的 cotutor-member-probe- 开头的临时 HOME');
  const home = join(dir, 'service');
  mkdirSync(home);
  const squareImages = [];
  let child, exit, base, workspace, offlineFetches = 0;
  async function start(offline = false) {
    const userHome = (!offline && memberHome) || home;
    const env = { ...process.env, HOME: userHome, USERPROFILE: userHome };
    if (member) {
      delete env.COTUTOR_ZONES_URL;
      delete env.COTUTOR_PROGRAM_KEY;
      if (!offline && member.url) env.COTUTOR_MEMBER_URL = member.url;
      else delete env.COTUTOR_MEMBER_URL;
    }
    const args = [fileURLToPath(import.meta.url), home, JSON.stringify(settings)];
    if (options.offlineOnly) {
      delete env.COTUTOR_ZONES_URL;
      delete env.COTUTOR_MEMBER_URL;
    }
    if (offline) {
      delete env.COTUTOR_ZONES_URL;
      args.push('', workspace);
    } else if (live) args.push(process.env.HOME);
    child = spawn(process.execPath, args, { env, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    exit = new Promise(resolve => child.once('exit', resolve));
    const ready = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', code => reject(new Error('测试服务启动失败 ' + code)));
      child.on('message', msg => {
        if (msg?.base) resolve(msg);
        if (msg?.squareImage) squareImages.push(msg.squareImage);
        if (msg?.offlineFetch) offlineFetches++;
      });
    });
    base = ready.base;
    workspace = ready.workspace;
  }
  async function stop() {
    if (child.connected) child.disconnect();
    await exit;
  }
  // 父进程只能等已触发的任务、推进检查时钟，不能由 IPC 代替家庭页面发起更新。
  let serial = 0;
  function guideCheckpoint(advance, textbookEnabled) {
    const id = ++serial;
    return new Promise((resolve, reject) => {
      const target = child;
      const finish = error => {
        clearTimeout(timer);
        target.off('message', received);
        target.off('exit', stopped);
        if (error) reject(error);
        else resolve();
      };
      const received = msg => { if (msg?.guideIdle === id) finish(); };
      const stopped = () => finish(new Error('家庭服务已停止'));
      const timer = setTimeout(() => finish(new Error('家庭自动检查超时')), 45_000);
      target.once('exit', stopped);
      target.on('message', received);
      target.send({ guideCheckpoint: id, advance, textbookEnabled }, error => { if (error) finish(error); });
    });
  }
  await start();
  return {
    get base() { return base; },
    workspace, squareImages,
    ...(options.autoGuides && {
      advanceGuideDay: () => guideCheckpoint(true),
      guideIdle: () => guideCheckpoint(false),
      setTextbookEnabled: enabled => guideCheckpoint(false, enabled),
    }),
    get offlineFetches() { return offlineFetches; },
    ...((member || options.offlineOnly) && {
      async restartOffline() {
        await stop();
        await start(true);
      },
    }),
    // 后一句要听了上一轮老师的话才能生成。等临时服务收好这句转写，再从页面按发送。
    async enqueueTranscript(text) {
      await new Promise((resolve, reject) => {
        const finish = error => {
          clearTimeout(timer);
          child.off('message', received);
          child.off('exit', stopped);
          if (error) reject(error);
          else resolve();
        };
        const received = msg => { if (msg === 'queued') finish(); };
        const stopped = () => finish(new Error('临时通话已结束'));
        const timer = setTimeout(() => finish(new Error('模拟转写未确认')), 5000);
        child.once('exit', stopped);
        child.on('message', received);
        child.send({ transcript: text }, error => { if (error) finish(error); });
      });
    },
    async close(browser) {
      if (browser && browser.exitCode === null && browser.signalCode === null) {
        const closed = new Promise((resolve) => browser.once('exit', resolve));
        browser.kill();
        await closed;
      }
      await stop();
      rmSync(home, { recursive: true, force: true });
      rmSync(join(dir, 'chrome'), { recursive: true, force: true });
      if (!readdirSync(dir).length) rmSync(dir, { recursive: true });
    },
  };
}

async function serve(home, { homePage = false, lectureWorkbook = false, tutor, dictation = false, textbook = false, recall = false, mathTextbook, chineseTextbook, scienceTextbook, textbookPreset = true, readTtsText = false, openMic = false, sandbox = false, transcript, audioMs, squareAnswers, proseAnswers, mathPage, mathTitle, chineseLesson, offlineOnly, autoGuides, practiceOnly, selfStudy }, brainHome, offlineRoot) {
  delete process.env.COTUTOR_WORKSPACE;
  if (offlineRoot || offlineOnly || autoGuides) {
    // 冷启动仅保留本机替身。不能让回环地址通过重定向把请求转到外网。
    const request = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
        if (process.connected) process.send({ offlineFetch: true });
        throw new Error('断网探针禁止外部请求');
      }
      return request(input, { ...init, redirect: 'error' });
    };
  }
  const teacher = brainHome ? null : await startFakeTeacher();
  const mouth = await startFakeRealtime();
  if (Array.isArray(transcript)) mouth.kidTexts = transcript;
  else if (transcript) mouth.kidText = transcript;
  process.on('message', msg => {
    if (typeof msg?.transcript !== 'string') return;
    mouth.kidTexts.push(msg.transcript);
    process.send('queued');
  });
  if (audioMs) mouth.audioMs = audioMs;
  const { TRIAL_KID_VOICE } = await import('../src/app/http/trial-voice.ts');
  const tts = await startFakeTts({ wav: readTtsText ? undefined : PROBE_WAV, vadVoice: homePage || openMic ? TRIAL_KID_VOICE : undefined });
  if (teacher) process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
  process.env.COTUTOR_LIVE_ENDPOINT = mouth.endpoint;
  process.env.COTUTOR_TTS_ENDPOINT = tts.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { openSandbox } = await import('../src/app/cli/sandbox.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createBailian } = await import('../src/app/machine/bailian.ts');
  const { createContext, createHandler } = await import('../src/app/http/app.ts');
  const { makeLiveUpgrade } = await import('../src/app/ws/route.ts');
  const { localDate } = await import('../src/shared/time.ts');

  let root = offlineRoot;
  if (!root) {
    const workspace = await initWorkspace({ slug: 'probe', name: '小明', dir: join(home, 'ws') });
    root = sandbox ? (await openSandbox(workspace.root)).root : workspace.root;
  }
  const cf = join(root, 'cotutor.json');
  const cfg = JSON.parse(readFileSync(cf, 'utf8'));
  const guideFile = mathTextbook ?? chineseTextbook ?? scienceTextbook;
  if (!offlineRoot) {
    if (teacher) cfg.runtimes.api = { api: 'bailian', model: 'fake-stream' };
    if (guideFile) {
      const { writeKeys } = await import('../tests/_keys.ts');
      if (!selfStudy) writeKeys(home, { payg: 'local-probe', workspaceId: 'local-probe' });
      const who = mathTextbook ? 'math-tutor' : 'chinese-tutor';
      cfg.tutors[who].book = basename(guideFile);
      if (scienceTextbook) cfg.tutors[who].subject = '科学';
      cfg.live = { ...cfg.live, voices: { ...cfg.live?.voices, [who]: 'Serena' } };
    }
    if (openMic) cfg.live = { ...cfg.live, listen:'open' };
    if (textbook) cfg.tutors['chinese-tutor'].book = '语文二年级上册.pdf';
    writeFileSync(cf, JSON.stringify(cfg));
  }
  const words = [{ full: '3.心理辅导室的东面有两间教室。', box: [100, 560, 800, 620] }, { question: '3', box: [80, 520, 920, 840] }].map(x => JSON.stringify(x)).join('\n');
  // 单独给 runner 选线。临时 HOME、通话和配音仍用测试配置，不把真实密钥放进测试目录或交给本机替身。
  // 只替换手写认图。把实际收到的图的摘要交回探针，防止交的是整题，识别时仍改成逐格竖排。
  const ctx = createContext(loadWorkspace(root), proseAnswers ? { look: async o => {
    // 语文写字题一次交几格，就按顺序回几行。给的一条用完了就当没连上
    const text = o.image?.mime === 'image/png' ? proseAnswers.shift() : undefined;
    return text === undefined ? { ok: false, error: 'missing_answer', ms: 1 } : { ok: true, text, ms: 1 };
  } } : squareAnswers ? { look: async o => {
    if (!o.image?.data?.length || o.image.mime !== 'image/jpeg' || !squareAnswers.length)
      return { ok: false, error: 'missing_answer', ms: 1 };
    const digest = createHash('sha256').update(o.image.data).digest('hex');
    const boxes = [...o.prompt.matchAll(/\[(?:\d+,){3}\d+\]/g)].map(m => JSON.parse(m[0]));
    const questions = o.prompt.startsWith('请批改这张开放题答卷。')
      ? JSON.parse(o.prompt.trim().split('\n').at(-1)).map(({ index, question }) => ({ index, question })) : undefined;
    process.send({ squareImage: { digest, boxes, questions } });
    let text = squareAnswers.shift();
    if (o.prompt.startsWith('只抄写下方蓝色编号')) {
      // 替身按同一道题的交卷顺序接收原文，分区只改变每次回复的行数和编号。
      const lines = text.split('\n');
      text = lines.splice(0, boxes.length).map((s, i) => (i + 1) + ':' + s).join('\n');
      if (lines.length) squareAnswers.unshift(lines.join('\n'));
    }
    return { ok: true, text, ms: 1 };
  } } : brainHome ? { env: { HOME: brainHome }, bailian: createBailian() }
    : textbook ? { look: async o => { o.onDelta?.(words + '\n'); return { ok: true, text: words, ms: 1 }; } } : {});
  // 数学探针会撤下临时 key。就绪状态照真实配置判断，声音和追问仍只走上面的本机端点。
  if (guideFile) ctx.bailian = createBailian({ env: { ...process.env, COTUTOR_LIVE_ENDPOINT: undefined } });
  if (!offlineRoot && textbook) {
    // 用测试书的同一批字和坐标画 PDF，放入临时教材库。PDF 与分块都不需要家里的教材。
    const { pages, bookIndexOf } = await import('../tests/_book.ts');
    const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
    const { createHash } = await import('node:crypto');
    const { PDFDocument } = await import('@napi-rs/canvas');
    // 文字层按测试书的原始点数排。作业本的 A4 页边会把画面缩进一圈，点中的字就错位了。
    const doc = new PDFDocument();
    for (const pg of pages) {
      const g = doc.beginPage(pg.w, pg.h);
      if (recall && pg.n === 2) {
        // 《小鱼吹泡泡》页下半的配图，单独标在插图表里，不占朗读和点字的块。
        g.fillStyle = '#e4f7fa'; g.fillRect(75, 358, 370, 204);
        g.fillStyle = '#f58949';
        g.beginPath(); g.moveTo(134, 433); g.lineTo(199, 476); g.lineTo(134, 519); g.fill();
        g.beginPath(); g.ellipse(225, 476, 62, 43, 0, 0, 2 * Math.PI); g.fill();
        g.fillStyle = '#40312f'; g.beginPath(); g.arc(258, 465, 6, 0, 2 * Math.PI); g.fill();
        g.strokeStyle = '#52b4d7'; g.lineWidth = 5;
        for (const [x, y, r] of [[309, 466, 10], [339, 432, 16], [381, 402, 22]]) {
          g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.stroke();
        }
        g.fillStyle = '#000';
      }
      for (const i of pg.items) { g.font = i.z + 'px sans-serif'; g.fillText(i.s, i.x, i.y); }
      doc.endPage();
    }
    const pdf = doc.close();
    const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
    const index = { ...bookIndexOf(), sha, file: cfg.tutors['chinese-tutor'].book };
    const cache = join(root, '.cotutor', 'textbooks');
    mkdirSync(cache, { recursive: true }); mkdirSync(ctx.ws.paths.textbooks, { recursive: true });
    writeFileSync(join(ctx.ws.paths.textbooks, index.file), pdf);
    writeFileSync(join(cache, sha + '.json'), JSON.stringify(index));
    if (recall) {
      const { ruleZones } = await import('../src/memory/textbook-zones-rules.ts');
      const { writeZonePages } = await import('../src/memory/textbook-zones.ts');
      const { vaultZonesDir } = await import('../src/memory/textbook-disk.ts');
      const { setLearned } = await import('../src/memory/learned.ts');
      const zones = ruleZones(index).filter(p => p.page === 2 || p.page === 3);
      zones[0].illustrations = [{ words: ['泡泡'], box: [145, 487, 855, 763] }];
      await writeZonePages(vaultZonesDir(ctx.ws.paths.textbooks, sha), index, zones, 'workbench');
      const source = createHash('sha256').update(pdf).digest('hex');
      await setLearned(root, source, { page: 2, y: 1000 }, localDate(new Date()), new Date());
    }
    await rememberBook(ctx.ws, index.file, '小鱼吹泡泡', new Date());
  }
  if (!offlineRoot && guideFile) {
    const { bookIndex } = await import('../src/memory/textbook-pdf.ts');
    const { bookLesson } = await import('../src/board/lesson-fit.ts');
    const { bookSheets, bookCut } = await import('../src/chalk/index.ts');
    const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
    const file = basename(guideFile), title = mathTextbook ? mathTitle ?? '7～9的表内乘、除法' : scienceTextbook ? '认识空气' : chineseLesson?.title ?? '语文园地一';
    mkdirSync(ctx.ws.paths.textbooks, { recursive: true });
    cpSync(guideFile, join(ctx.ws.paths.textbooks, file));
    // 全册探针导入成品后按该版目录选择课文，不能假定原始 PDF 能单独抽到“语文园地一”。
    if (textbookPreset) {
      const index = await bookIndex(ctx.ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file);
      // 三上、三下、四上的原件目录把园地印成「.◎.语文园地」，也没有单元名。导入讲稿包后课名才对得上，这里先按页认课
      const lesson = bookLesson(index, title) ?? bookLesson(index, index.lessons.findLast(l => l.pages[0] <= chineseLesson?.page && chineseLesson.page <= l.pages[1]) ?? null);
      const sheets = bookSheets(lesson.pages, undefined, bookCut(index.pages));
      const target = mathPage ? mathPage + 5 : mathTextbook ? 81 : scienceTextbook ? 7 : chineseLesson?.page ?? 16;
      const sheet = sheets.find(s => s.n === target) ?? sheets[0];
      const y = sheet.top + (mathTextbook ? 230 : scienceTextbook ? 0 : chineseLesson?.y ?? 560);
      await rememberBook(ctx.ws, file, title, new Date(), [0, y, 1000, y + 700]);
    }
  }
  if (!offlineRoot && dictation) {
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
  if (!offlineRoot && homePage) {
    for (const dir of ['bundles','lectures']) cpSync(fileURLToPath(new URL('../tests/fixtures/' + dir, import.meta.url)), join(root, dir), { recursive: true });
    cfg.kid ??= {};
    cfg.kid.tutorOrder = ['chinese-tutor', 'math-tutor', 'english-tutor'];
    writeFileSync(cf, JSON.stringify(cfg));
    await ctx.reload();
  }
  if (!offlineRoot && lectureWorkbook) {
    const { writePracticeLecture, writePracticeWorkbook } = await import('../tests/_lecture-workbook.ts');
    writePracticeLecture(ctx.ws.dirs.lectures);
    writePracticeWorkbook(ctx.ws.paths.workbooks);
  }
  for (const who of offlineRoot ? [] : tutor ? [tutor] : homePage ? Object.keys(cfg.tutors) : []) {
    const turn = await ctx.runner.send(who, { from: 'kid', text: '看一下作业', activity: { name: '检查作业', params: {} }, newThread: true, live: {} });
    await turn.done;
  }
  const upgrade = makeLiveUpgrade({ endpoint: mouth.endpoint });
  let guides, checkGuides;
  // 整册试课只用随包录音，特别是 Safari 和真机上不应申请麦克风或进入实时通话。
  if (autoGuides || practiceOnly) ctx.bailian = { ...ctx.bailian, blocked: () => true };
  if (autoGuides) {
    const { guideUpdates, maintainGuides } = await import('../src/app/member/guide-updates.ts');
    await maintainGuides(ctx.ws);
    let now = Date.now(), running;
    const busy = () => upgrade.openCalls() > 0 || Object.keys(ctx.ws.config.tutors).some(t => ctx.runner.running(t) !== null);
    guides = guideUpdates(() => ctx.ws, busy, () => now);
    checkGuides = () => { running = guides.check() ?? running; };
    process.on('message', async msg => {
      if (!msg?.guideCheckpoint) return;
      await running;
      if (typeof msg.textbookEnabled === 'boolean') {
        const tutor = ctx.ws.config.tutors[mathTextbook ? 'math-tutor' : 'chinese-tutor'];
        tutor.tiles = { ...tutor.tiles, textbook: msg.textbookEnabled };
      }
      if (msg.advance) now += 86_400_000;
      if (process.connected) process.send({ guideIdle: msg.guideCheckpoint });
    });
  }
  let handler = createHandler(ctx, checkGuides);
  if (sandbox && mathTextbook && squareAnswers) {
    const { previewLessonJudges } = await import('./_book-lesson-preview.mjs');
    handler = await previewLessonJudges(root, handler);
  }
  const server = createServer(handler);
  server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then((ok) => { if (!ok) socket.destroy(); }); });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return {
    base: 'http://127.0.0.1:' + server.address().port,
    workspace: root,
    async close() {
      guides?.stop();
      mouth.close();
      server.closeAllConnections();
      await Promise.all([teacher?.close(), tts.close(), new Promise((r) => server.close(r))]);
    },
  };
}

if (process.send && process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(process.argv[2], JSON.parse(process.argv[3]), process.argv[4], process.argv[5]);
  process.once('disconnect', async () => { await server.close(); process.exit(0); });
  process.send({ base: server.base, workspace: server.workspace });
}
