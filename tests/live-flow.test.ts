/**
 * 实时老师整条线,假百炼(_fake-realtime.ts)+ 假老师(_fake-teacher.ts,逐行吐),不花钱:
 * 连上(手动轮次、嘴的人设)→ 按住说、松手 → 嘴先接住 → 转写交给脑(实时轮,消息记 live、上下文包带 caught)→ 一拍一拍照念(念的字就是讲稿)→
 * 念的时候按下 = 打断(清队列,下一轮上下文包带 cut)→ 挂了落录像;两轮之间安静够久了录像切段(电话不挂,一段一轮,家长端的录像跨段照样拼);
 * 没开 / 不在 live.voices 拒升级;嘴连不上告诉孩子端走板书。
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, done } from './_check.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';
import { startFakeRealtime } from './_fake-realtime.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-live-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, createHandler } = await import('../src/app/http/app.ts');
const { makeLiveUpgrade } = await import('../src/app/ws/route.ts');
const { catchCue } = await import('../src/realtime/cues.ts');
const { localDate } = await import('../src/shared/time.ts');

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => boolean, ms = 6000): Promise<boolean> => { const t = Date.now() + ms; while (!f() && Date.now() < t) await sleep(10); return f(); };


const fake = await startFakeRealtime();
const wsRoot = join(home, 'ws');
await initWorkspace({ slug: 'ray', name: 'Ray', dir: wsRoot });
const cfgFile = join(wsRoot, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, any>;
cfg.runtimes = { ...FAKE_RUNTIMES, default: 'stream' };
for (const t of Object.values(cfg.tutors as Record<string, { runtime?: string }>)) delete t.runtime;
cfg.tutors['chinese-tutor'].voice = 'v-chinese';
cfg.live = { voices: { 'chinese-tutor': 'Serena' } };
cfg.kid.name = 'Ray';
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
const ctx = createContext(loadWorkspace(wsRoot));
// 话题都从 activity 开始(2026-11-16):每位老师先开一个「聊」,下面按住说的、打字的都接着它(孩子端不再发 newThread)
const { CHAT_RUN, writeChat } = await import('./_chat.ts');
writeChat(wsRoot, Object.keys(ctx.ws.config.tutors));
for (const t of Object.keys(ctx.ws.config.tutors)) await (await ctx.runner.send(t, { from: 'kid', text: '开始', newThread: true, activity: CHAT_RUN, live: {} })).done;
await ctx.reload();
const finished: [string, string][] = [];
// 心跳缺省 30 秒,前面几段跑不到;断线那段改短
const liveDeps: { endpoint: string; heartbeatMs?: number; keepAliveMs?: number; swapTokens?: number; idleSwapMs?: number; echoWaitMs?: number; stallMs?: number; heardWaitMs?: number; idleCutMs?: number; maxTakeMs?: number; onFinished: (tutor: string, why: string) => void } = { endpoint: fake.endpoint, onFinished: (tutor, why) => finished.push([tutor, why]) };
const liveUpgrade = makeLiveUpgrade(liveDeps);
const server = createServer(createHandler(ctx));
server.on('upgrade', (req, socket, head) => { void liveUpgrade(req, socket, head, ctx).then((took) => { if (!took) socket.destroy(); }); });
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const port = (server.address() as { port: number }).port;

type Msg = Record<string, any>;
async function connect(tutor: string, query = '', cookie?: string) {
  // Node 的 WebSocket(undici)认 headers:设备 cookie 由浏览器自己带,这里手填
  const ws = cookie ? new WebSocket(`ws://127.0.0.1:${port}/api/live/${tutor}/ws${query}`, { headers: { cookie } } as never) : new WebSocket(`ws://127.0.0.1:${port}/api/live/${tutor}/ws${query}`);
  ws.binaryType = 'arraybuffer';
  const k = { ws, msgs: [] as Msg[], bins: 0, closed: null as { code: number; reason: string } | null, refused: false };
  ws.onmessage = (e) => { if (typeof e.data === 'string') k.msgs.push(JSON.parse(e.data)); else k.bins++; };
  ws.onclose = (e) => { k.closed = { code: e.code, reason: e.reason }; };
  await new Promise<void>((resolve) => { ws.onopen = () => resolve(); ws.onerror = () => { k.refused = true; resolve(); }; });
  return k;
}
const has = (k: { msgs: Msg[] }, f: (m: Msg) => boolean): boolean => k.msgs.some(f);
const loud = (): Uint8Array => new Uint8Array(3200).fill(9);
const quoted = (ins: string | undefined): string => { const at = (ins ?? '').indexOf('说完就停:「'); return at >= 0 ? (ins ?? '').slice(at + '说完就停:「'.length, -1) : ''; };
const indexOf = (date: string) => JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${date}.json`), 'utf8')) as { messages: Msg[] };

{
  const k = await connect('chinese-tutor', '', 'cotutor_kid=a1b2c3d4e5f6');
  const okReady = await until(() => has(k, (m) => m.t === 'ready'));
  const c = fake.conns[0];
  check('连上:手动轮次、嘴的人设(语文老师、Ray、只照做)、音色是 live.voices 的', okReady && c.session?.turn_detection === null && String(c.session?.instructions).includes('语文老师') && String(c.session?.instructions).includes('Ray') && String(c.session?.instructions).includes('原样说出来') && c.session?.voice === 'Serena', JSON.stringify(c.session).slice(0, 300));
  k.ws.send(JSON.stringify({ t: 'view', w: 1180, h: 820 }));

  // ---- 一轮:按住说 → 松手 → 嘴不出声 → 脑 → 照念 ----
  fake.kidText = '老师板书怎么写';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  for (let i = 0; i < 4; i++) k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const okCatch = await until(() => c.responses.length >= 1 && has(k, (m) => m.t === 'kid'));
  check('松手:推了按着时的声音、commit、嘴不先说(第一次开口就是照念讲稿)、孩子那句的转写到孩子端', okCatch && c.audio === 4 * 3200 && c.commits === 1 && String(c.responses[0]?.instructions).startsWith('把这几句话原样说给孩子听') && has(k, (m) => m.t === 'kid' && m.text === '老师板书怎么写'), JSON.stringify({ audio: c.audio, commits: c.commits, r: c.responses[0] }));
  const okTurn = await until(() => has(k, (m) => m.t === 'turn'));
  const turn = k.msgs.find((m) => m.t === 'turn')!;
  const okRun = await until(() => ctx.runner.running('chinese-tutor') === null && c.responses.length >= 3, 15000);
  const today = localDate(ctx.now());
  const msg = indexOf(today).messages.find((m) => m.job === turn.job)!;
  const lines: string[] = (msg.section?.lines ?? []).map((l: Msg) => String(l.text));
  // 脑写完了,嘴还在一段一段念:等讲稿每句都亮过
  const okAll = await until(() => k.msgs.filter((m) => m.t === 'read' && m.job === turn.job).length === lines.length, 10000);
  await until(() => k.bins >= c.responses.length);
  const said = c.responses.map((r) => quoted(r?.instructions)).join('');
  check('脑:实时轮(消息记 live、讲稿没配音、升级请求里的设备)、接着先开好的那个话题', okTurn && okRun && msg.live === true && msg.deviceId === 'a1b2c3d4e5f6' && msg.thread === turn.thread && lines.length >= 2 && msg.section.lines.every((l: Msg) => !l.audio), JSON.stringify({ live: msg.live, lines }));
  check('照念:一拍一拍交给嘴,念的字拼起来就是讲稿,一句不多一句不少', okAll && said === lines.join(''), JSON.stringify({ said, lines }));
  const reads = k.msgs.filter((m) => m.t === 'read');
  check('孩子端:每句开始放时收到 {t:read, job, line, text},一句一个、序号连起来是全部讲稿、字就是讲稿', reads.length >= 2 && reads.every((m) => m.job === turn.job) && reads.map((m) => m.line).join() === lines.map((_l, i) => i).join() && reads.every((m) => m.text === lines[m.line]), JSON.stringify(reads));
  check('孩子端:嘴的字都标照念(说话那轮没有接住)', !has(k, (m) => m.t === 'tutor' && m.of === 'catch') && has(k, (m) => m.t === 'tutor' && m.of === 'read' && m.done === lines[0]));
  const runFile = JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${turn.job}.run.json`), 'utf8')) as { prompt: string };
  check('上下文包:嘴没说话就没有 caught;第一轮没有 cut', !runFile.prompt.includes('caught:') && !runFile.prompt.includes('    cut:'), runFile.prompt.slice(0, 400));
  check('嘴的声音、字幕都到孩子端', k.bins >= 3 && has(k, (m) => m.t === 'tutor' && typeof m.done === 'string'));
  {
    // 嘴这一道补进这一轮的事件:按下、松手、接住在老师进程起来之前(t 负的),之后每句开始放一条
    const evFile = join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${turn.job}.events.jsonl`);
    // 嘴的事件是追加的(异步),最后一句的那条比发给孩子端的 read 晚一点落盘
    await until(() => (readFileSync(evFile, 'utf8').match(/"lane":"mouth","kind":"read"/g) ?? []).length >= lines.length, 2000);
    const evText = readFileSync(evFile, 'utf8');
    const mouth = evText.split('\n').filter(Boolean).map((l) => JSON.parse(l) as Msg).filter((e) => e.lane === 'mouth').sort((a, b) => a.t - b.t);
    const kinds = mouth.map((e) => e.kind).join(',');
    const pre = mouth.filter((e) => e.kind === 'hold' || e.kind === 'release');
    check('事件:嘴这一道(按下、松手在老师进程起来之前,t 负的;说话那轮没有接住;之后每句开始放一条)', kinds.startsWith('hold,release,') && pre.length === 2 && pre.every((e) => e.t < 0) && !mouth.some((e) => e.kind === 'catch') && mouth.filter((e) => e.kind === 'read').map((e) => e.line).join() === lines.map((_l, i) => i).join() && mouth.filter((e) => e.kind === 'read').every((e) => e.t > 0), kinds + ' ' + JSON.stringify(pre));
  }

  // ---- 打断:念讲稿时按下 → 清队列;下一轮上下文包带 cut ----
  fake.kidText = '再讲一遍板书';
  const n0 = k.msgs.length;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => k.msgs.slice(n0).some((m) => m.t === 'turn'));
  const turn2 = k.msgs.slice(n0).find((m) => m.t === 'turn')!;
  // 第二轮第一拍一交给嘴(声音还在放的那 400 毫秒里)就按下
  const okRead2 = await until(() => k.msgs.slice(n0).some((m) => m.t === 'read' && m.job === turn2.job), 15000);
  fake.kidText = '我懂了';
  const n1 = k.msgs.length;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  const okFlush = await until(() => k.msgs.slice(n1).some((m) => m.t === 'flush'));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => ctx.runner.running('chinese-tutor') === null && k.msgs.slice(n1).some((m) => m.t === 'turn'), 15000);
  const turn3 = k.msgs.slice(n1).find((m) => m.t === 'turn')!;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const prompt3 = (JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${turn3.job}.run.json`), 'utf8')) as { prompt: string }).prompt;
  // 按下那一刻之前亮到的最后一句(服务端先发的 read 先到;flush 之后不该再有这一轮的 read)
  const fl = k.msgs.findIndex((m, i) => i >= n1 && m.t === 'flush');
  const read2 = k.msgs.slice(n0, fl).filter((m) => m.t === 'read' && m.job === turn2.job).at(-1);
  check('打断:嘴的声音还在放时按下 → 孩子端清播放队列;那一轮没念的句不再亮、不再念', okRead2 && okFlush && Boolean(read2) && !k.msgs.slice(fl).some((m) => m.t === 'read' && m.job === turn2.job), JSON.stringify({ read2 }));
  {
    const ev2File = join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${turn2.job}.events.jsonl`);
    await until(() => readFileSync(ev2File, 'utf8').includes('"kind":"cut"'), 2000);
    const ev2 = readFileSync(ev2File, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Msg);
    const cutEv = ev2.find((e) => e.lane === 'mouth' && e.kind === 'cut');
    check('事件:嘴在念时按下 → 被打断的那一轮记一条 cut(念到第几句)', Boolean(cutEv) && cutEv!.line === read2?.line && cutEv!.t > 0, JSON.stringify(cutEv));
  }
  check('下一轮:同一话题接着(不开新话题)、上下文包带 cut(孩子听到第几句,1 起:按下前亮到的那句)', turn3.thread === turn.thread && prompt3.includes(`    cut: ${(read2?.line ?? -9) + 1}\n`), prompt3.slice(0, 500));

  // ---- 按得太短作废(hush):按下又作废 → 不 commit、不接住、不交给脑 ----
  {
    await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
    const nh = k.msgs.length, rh = c.responses.length, ch = c.commits, clr = c.clears;
    k.ws.send(JSON.stringify({ t: 'hold' }));
    k.ws.send(loud());
    k.ws.send(JSON.stringify({ t: 'hush' }));
    await sleep(400);
    check('按下又作废:hush → 声音缓冲清掉、不 commit、嘴不接住、没有新一轮', c.commits === ch && c.clears >= clr + 2 && c.responses.length === rh && !k.msgs.slice(nh).some((m) => m.t === 'turn') && has(k, (m) => m.t === 'state' && m.holding === false), JSON.stringify({ commits: c.commits - ch, clears: c.clears - clr, responses: c.responses.length - rh }));
  }

  // ---- 打字发一句:一轮普通的(嘴不先说,消息正文是孩子端给的;课里的卡 2026-11-17 删了,不再带 focus) ----
  const na = k.msgs.length;
  const ra = c.responses.length;
  k.ws.send(JSON.stringify({ t: 'send', body: { text: '我想问这一题' } }));
  const okAsk = await until(() => k.msgs.slice(na).some((m) => m.t === 'turn'), 10000);
  const turnA = k.msgs.slice(na).find((m) => m.t === 'turn')!;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const promptA = (JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${turnA.job}.run.json`), 'utf8')) as { prompt: string }).prompt;
  check('打字发的:嘴不先说、上下文包没有 focus、消息正文是孩子端给的', okAsk && c.responses.slice(ra).every((r) => String(r?.instructions).startsWith('把这几句话原样说给孩子听')) && !promptA.includes('focus:') && promptA.trimEnd().endsWith('我想问这一题'), promptA.slice(0, 300));
  await sleep(800);

  // ---- 按头像没说出话当没按(2026-11-30 孩子边读边划,笔碰到头像):嘴不出声、不交给脑,孩子端收到空的转写 ----
  // 转写是空的;页上有新画的(带着板松手)也一样不交;按住「给老师看」没说出话照交板
  const silent = async (body: Record<string, unknown>, voice: boolean, drop: 'unclear' | 'retry'): Promise<{ ok: boolean; why: string }> => {
    await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
    const n = k.msgs.length, r = c.responses.length, cm = c.commits;
    k.ws.send(JSON.stringify({ t: 'hold', holdId: 101 }));
    if (voice) k.ws.send(loud());
    k.ws.send(JSON.stringify({ t: 'release', body }));
    const heard = await until(() => k.msgs.slice(n).some((m) => m.t === 'kid'));
    await sleep(600);
    const ok = heard && c.responses.length === r && has({ msgs: k.msgs.slice(n) }, (m) => m.t === 'kid' && m.text === '' && m.drop === drop && m.holdId === 101) && !k.msgs.slice(n).some((m) => m.t === 'turn') && (voice || c.commits === cm);
    return { ok, why: JSON.stringify({ commits: c.commits - cm, r: c.responses.slice(r), msgs: k.msgs.slice(n) }) };
  };
  fake.kidText = '';
  {
    const a = await silent({}, true, 'unclear');
    check('转写确实为空:只提示本次按住没听清、不交给脑', a.ok, a.why);
    const b = await silent({ action: 'submit', give: false }, true, 'unclear');
    check('页上有新画的、按头像没说出话:板也不交', b.ok, b.why);
  }

  // ---- 按着一块声音都没到(2026-10-19 iPad 麦克风没开):不 commit,同样当没按 ----
  {
    fake.kidText = '不该有这句';
    const a = await silent({}, false, 'retry');
    check('没采到音频:不 commit、不交给脑,提醒重试而不说没听清', a.ok, a.why);
  }

  // ---- commit 没收下或转写报错:不能说没听清 ----
  {
    fake.failCommit = true;
    const a = await silent({}, true, 'retry');
    fake.failCommit = false;
    check('commit 没收下:嘴不出声、不交给脑', a.ok, a.why);
    fake.failTranscript = true;
    const b = await silent({}, true, 'retry');
    check('转写服务报错:不说没听清', b.ok, b.why);
  }

  // ---- 按住「给老师看」没说出话:板照交 ----
  {
    fake.kidText = '';
    const n = k.msgs.length;
    k.ws.send(JSON.stringify({ t: 'hold' }));
    k.ws.send(loud());
    k.ws.send(JSON.stringify({ t: 'release', body: { action: 'submit', give: true } }));
    const gave = await until(() => k.msgs.slice(n).some((m) => m.t === 'turn'), 10000);
    check('按住「给老师看」没说出话:板照交(起一轮,孩子端不收空的转写)', gave && !k.msgs.slice(n).some((m) => m.t === 'kid'), JSON.stringify(k.msgs.slice(n)));
    // 这一轮念完再往下(后面数嘴的回答)
    await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
    for (let last = -1; last !== c.responses.length;) { last = c.responses.length; await sleep(800); }
  }

  // ---- 拍照(P2.7):嘴说「我看看」,照片交给脑(嘴不看图);只有照片没有字也行 ----
  {
    await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
    await sleep(300);
    const JPEG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43, 0xff, 0xd9]).toString('base64');
    const up = await fetch(`http://127.0.0.1:${port}/api/kid/conversations/chinese-tutor/photos`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image: JPEG }) });
    const photo = ((await up.json()) as { path: string }).path;
    const np = k.msgs.length, rp = c.responses.length;
    k.ws.send(JSON.stringify({ t: 'send', body: { text: '', photos: [photo] } }));
    const okPhoto = await until(() => k.msgs.slice(np).some((m) => m.t === 'turn'), 10000);
    const turnP = k.msgs.slice(np).find((m) => m.t === 'turn')!;
    await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
    const mp = indexOf(localDate(ctx.now())).messages.find((m) => m.job === turnP?.job);
    const promptP = turnP ? (JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${localDate(ctx.now())}.${turnP.job}.run.json`), 'utf8')) as { prompt: string }).prompt : '';
    check('拍照:嘴先说「我看一看图片」、上下文包带它(caught)、照片交给脑(消息记 photos;铺着页的一节里照片在页上,不进 photos:)、嘴的会话里没塞图', up.status === 201 && okPhoto && c.responses[rp]?.instructions === catchCue('photo') && promptP.includes('    caught: ') && mp?.photos?.join() === photo && promptP.includes('\n  board:') && !promptP.includes('  photos:') && c.images === 0, JSON.stringify({ status: up.status, catch: c.responses[rp], photos: mp?.photos }));
  }

  // ---- 脑这一轮没成、一句没写(2026-11-14 Token Plan 拒了一下午):嘴说一句;要家长动手的叫爸爸妈妈,别的请他再说一遍 ----
  for (const [say, kind] of [['老师被拒', 'away'], ['老师卡住', 'retry']] as const) {
    await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
    await sleep(300);
    const n = k.msgs.length, r = c.responses.length;
    k.ws.send(JSON.stringify({ t: 'send', body: { text: say } }));
    const ok = await until(() => c.responses.length === r + 1, 10000);
    await sleep(300);
    check(`脑没成(${say}):嘴说 ${kind} 那句(一次),孩子端照常收到 turn`, ok && c.responses[r]?.instructions === catchCue(kind) && c.responses.length === r + 1 && k.msgs.slice(n).some((m) => m.t === 'turn'), JSON.stringify(c.responses.slice(r)));
  }

  // ---- 挂断:落录像 ----
  k.ws.send(JSON.stringify({ t: 'bye' }));
  const okEnd = await until(() => finished.length === 1 && k.closed !== null);
  const liveDir = join(wsRoot, 'conversations', 'chinese-tutor', `${today}.live`);
  const files = existsSync(liveDir) ? readdirSync(liveDir) : [];
  const reel = files.find((f) => f.endsWith('.reel.json'));
  const rj = reel ? JSON.parse(readFileSync(join(liveDir, reel), 'utf8')) : null;
  check('挂断:嘴关了、孩子端收到 end、落录像(reel.json 记进出的消息、屏幕尺寸,call.wav)', okEnd && finished[0][1] === 'bye' && c.closed && has(k, (m) => m.t === 'end') && files.some((f) => f.endsWith('.wav')) && rj?.view?.[0] === 1180 && rj.msgs.some((m: Msg) => m[1] === 'i' && m[2].t === 'hold'), JSON.stringify({ files, view: rj?.view }));
}

{
  // ---- activity 也走实时(P3.1):首页按钮的开场 → 嘴不先说、脑照 activity 带;上一句念的是问句,孩子再开口嘴也不先说 ----
  // 小课堂(2026-11-17 起是一节课里的一页):课包拷进来,牌上第二个按钮是它
  cpSync(fileURLToPath(new URL('./fixtures/bundles/2026-09-18-po13-jian-8/', import.meta.url)), join(wsRoot, 'bundles', '2026-09-18-po13-jian-8'), { recursive: true });
  ctx.ws.config.kid.lectures = { '2026-09-18-po13-jian-8': 'chinese-tutor' };
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const c = fake.conns.at(-1)!;
  k.ws.send(JSON.stringify({ t: 'send', body: { text: '聊', via: { button: 'check' } } }));
  const okTurn = await until(() => has(k, (m) => m.t === 'turn'), 10000);
  const turn = k.msgs.find((m) => m.t === 'turn')!;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const m0 = indexOf(localDate(ctx.now())).messages.find((m) => m.job === turn?.job);
  check('首页按钮开的 activity:嘴不先说(第一次开口就是照念)、脑照 activity 带(消息记 via 与 activity)、实时轮', okTurn && String(c.responses[0]?.instructions).startsWith('把这几句话原样说给孩子听') && m0?.activity?.name === '检查作业' && m0?.via?.button === 'check' && m0?.live === true, JSON.stringify({ r: c.responses[0], activity: m0?.activity, via: m0?.via, live: m0?.live }));

  // 脑这一轮末句是问句,念完了孩子再开口(答问):嘴也不先说
  fake.kidText = '你先问我吧?';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: { thread: turn.thread } }));
  const lastQ = await until(() => k.msgs.some((m) => m.t === 'read' && String(m.text).endsWith('你先问我吧?')), 15000);
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  await sleep(300);
  const r = c.responses.length;
  fake.kidText = '有一个男孩';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: { thread: turn.thread } }));
  await until(() => c.responses.length > r);
  check('上一句念的是问句:孩子答了,嘴也不先说(第一次开口就是照念)', lastQ && String(c.responses[r]?.instructions).startsWith('把这几句话原样说给孩子听'), JSON.stringify(c.responses.slice(r)));

  // 小课堂上放课里一段([[看 0:19–0:30]] 落在小课堂页上;以前的 [[play]]):念完那句先停,read 带 play;孩子端回 staged 才接着念后面的
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  await sleep(300);
  const np = k.msgs.length;
  k.ws.send(JSON.stringify({ t: 'send', body: { text: '放课', via: { button: 'lecture/2026-09-18-po13-jian-8' }, lecture: { bundle: '2026-09-18-po13-jian-8', watchedMs: 46_000, finished: true, pauses: 0 } } }));
  const okPlay = await until(() => k.msgs.slice(np).some((m) => m.t === 'read' && m.play === true), 15000);
  const playRead = k.msgs.slice(np).find((m) => m.t === 'read' && m.play === true);
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  await sleep(600);
  const before = k.msgs.slice(np).filter((m) => m.t === 'read' && m.job === playRead?.job).map((m) => m.line);
  k.ws.send(JSON.stringify({ t: 'staged' }));
  const okRest = await until(() => k.msgs.slice(np).filter((m) => m.t === 'read' && m.job === playRead?.job).length === 3, 10000);
  const after = k.msgs.slice(np).filter((m) => m.t === 'read' && m.job === playRead?.job).map((m) => m.line);
  check('[[看 0:19–0:30]] 在小课堂上:念完那句(read 带 play)就停,脑写完了也不往下念;孩子端回 staged 才接着念后面的', okPlay && playRead?.line === 0 && playRead?.text === '我们回到那里再看一遍。' && before.join() === '0' && okRest && after.join() === '0,1,2', JSON.stringify({ before, after, playRead }));
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 不垫话:脑想得久(讲稿一句还没有)嘴也不出声;第一句就是讲稿,照常念完;事件里没有接住 ----
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const c = fake.conns.at(-1)!;
  fake.kidText = '工具慢,板书讲讲三角形';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => has(k, (m) => m.t === 'turn'), 10000);
  const turn = k.msgs.find((m) => m.t === 'turn')!;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const lines: string[] = (indexOf(localDate(ctx.now())).messages.find((m) => m.job === turn.job)?.section?.lines ?? []).map((l: Msg) => String(l.text));
  const okRead = await until(() => k.msgs.filter((m) => m.t === 'read' && m.job === turn.job).length === lines.length, 10000);
  const evFile = join(wsRoot, 'conversations', 'chinese-tutor', `${localDate(ctx.now())}.${turn.job}.events.jsonl`);
  await until(() => (readFileSync(evFile, 'utf8').match(/"lane":"mouth","kind":"read"/g) ?? []).length >= 1, 2000);
  const ev = readFileSync(evFile, 'utf8');
  check('不垫话:脑想得久嘴也不出声,嘴说的每次都是照念讲稿;孩子端没有接住的字;事件里没有 catch / fill', okRead && lines.length >= 2 && c.responses.length >= 1 && c.responses.every((r) => String(r?.instructions).startsWith('把这几句话原样说给孩子听')) && !has(k, (m) => m.t === 'tutor' && m.of === 'catch') && !ev.includes('"kind":"catch"') && !ev.includes('"kind":"fill"'), JSON.stringify(c.responses.map((r) => String(r?.instructions).slice(0, 20))));
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 嘴卡住(2026-10-31 真百炼:照念那段回了 created 就再没动静,孩子只听到第一句):换一条连接,那段放回排头再念 ----
  liveDeps.stallMs = 400;
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const n0 = fake.conns.length;
  const c = fake.conns[n0 - 1];
  fake.kidText = '老师板书怎么写';
  fake.stuck = 1;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => has(k, (m) => m.t === 'turn'), 10000);
  const turn = k.msgs.find((m) => m.t === 'turn')!;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const lines: string[] = (indexOf(localDate(ctx.now())).messages.find((m) => m.job === turn.job)?.section?.lines ?? []).map((l: Msg) => String(l.text));
  const okAll = await until(() => k.msgs.filter((m) => m.t === 'read' && m.job === turn.job).length === lines.length, 10000);
  const reads = k.msgs.filter((m) => m.t === 'read' && m.job === turn.job).map((m) => m.line);
  const said = fake.conns.slice(n0).flatMap((x) => x.responses.map((r) => quoted(r?.instructions))).join('');
  check('嘴卡住:那段一个字没出 → 旧连接关掉、换一条;从卡住的那句接着念,每句亮一次,念的拼起来就是讲稿;孩子端没收到 end / down', okAll && lines.length >= 2 && c.closed && fake.conns.length > n0 && reads.join() === lines.map((_l, i) => i).join() && said === lines.join('') && !k.msgs.some((m) => m.t === 'end' || m.t === 'down'), JSON.stringify({ reads, lines, said, conns: fake.conns.length - n0, oldClosed: c.closed }));
  delete liveDeps.stallMs;
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // 松手后等转写的几秒也在用音频缓冲。心跳的静音和 clear 不该插进来,断线就补这句。
  liveDeps.heartbeatMs = 80;
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  delete liveDeps.heartbeatMs;
  const c = fake.conns.at(-1)!;
  fake.kidText = '断线后补上';
  fake.mute = 1;
  k.ws.send(JSON.stringify({ t: 'hold', holdId: 33 }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => c.commits === 1);
  const audio = c.audio, clears = c.clears;
  await sleep(300);
  check('等转写时不推心跳、不清缓冲', c.audio === audio && c.clears === clears);
  c.sock.close();
  const recovered = await until(() => has(k, (m) => m.t === 'turn'), 10000);
  check('等转写时断线:自动重推一次,没提示重说', recovered && fake.conns.at(-1)?.commits === 1 && has(k, (m) => m.t === 'kid' && m.text === fake.kidText) && !k.msgs.some((m) => m.drop), JSON.stringify(k.msgs));
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 转写卡住(2026-12-06 真百炼:一通里从第 15 分钟起一句要 5–28 秒,孩子等了 58.7 秒):换一条连接,把那一下的声音重推要转写 ----
  liveDeps.heardWaitMs = 400;
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const n0 = fake.conns.length;
  const c = fake.conns[n0 - 1];
  fake.kidText = '转写卡住了也要听到';
  fake.mute = 1;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const okTurn = await until(() => has(k, (m) => m.t === 'turn'), 10000);
  const fresh = fake.conns[n0];
  check('转写卡住:旧连接关掉、换一条,那一下的声音推到新连接上 commit;孩子端收到转写、这一轮照常开;没收到 end / down', okTurn && c.closed && fresh !== undefined && fresh.commits === 1 && fresh.audio === 3200 && has(k, (m) => m.t === 'kid' && m.text === '转写卡住了也要听到') && !k.msgs.some((m) => m.t === 'end' || m.t === 'down'), JSON.stringify({ okTurn, oldClosed: c.closed, conns: fake.conns.length - n0, commits: fresh?.commits, audio: fresh?.audio, kid: k.msgs.filter((m) => m.t === 'kid') }));
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  // 重推了还卡:不再推,提示重试,不开新的一轮
  const n1 = fake.conns.length;
  const nk = k.msgs.length;
  fake.mute = 2;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const okEmpty = await until(() => k.msgs.slice(nk).some((m) => m.t === 'kid' && m.drop === 'retry'), 5000);
  await sleep(600);
  check('重推了还卡:只提示重试,不说没听清,不开新的一轮;电话不挂', okEmpty && fake.conns.length === n1 + 1 && fake.conns[n1].commits === 1 && !k.msgs.slice(nk).some((m) => m.drop === 'unclear' || m.t === 'turn' || m.t === 'end' || m.t === 'down') && k.closed === null, JSON.stringify({ okEmpty, conns: fake.conns.length - n1, msgs: k.msgs.slice(nk).map((m) => m.t) }));
  fake.mute = 0;
  delete liveDeps.heardWaitMs;
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 脑还没写出第一句就被打断:这一轮的讲稿全丢;孩子那句排着,脑写完再交;下一轮上下文包带 cut: 0(孩子一句没听到)----
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const today = localDate(ctx.now());
  fake.kidText = '工具慢,板书讲讲三角形';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => has(k, (m) => m.t === 'turn'), 10000);
  const jobA = k.msgs.find((m) => m.t === 'turn')!.job as string;
  const nA = k.msgs.length;
  fake.kidText = '我不会';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const okB = await until(() => k.msgs.slice(nA).some((m) => m.t === 'turn'), 15000);
  const jobB = k.msgs.slice(nA).find((m) => m.t === 'turn')?.job as string;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const promptB = jobB ? (JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${jobB}.run.json`), 'utf8')) as { prompt: string }).prompt : '';
  check('第一句之前被打断:那一轮一句都不念;孩子那句等脑写完再交;下一轮上下文包带 cut: 0', okB && !k.msgs.some((m) => m.t === 'read' && m.job === jobA) && promptB.includes('  live:\n    cut: 0\n'), promptB.slice(0, 300));
  // 这一轮念完了再按:孩子都听到了,不带 cut
  const linesB = (indexOf(today).messages.find((m) => m.job === jobB)?.section?.lines ?? []).length;
  await until(() => k.msgs.filter((m) => m.t === 'read' && m.job === jobB).length === linesB, 10000);
  await until(() => !k.msgs.length || k.bins >= fake.conns.at(-1)!.responses.length, 3000);
  await sleep(1200);
  const nC = k.msgs.length;
  fake.kidText = '懂了';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => k.msgs.slice(nC).some((m) => m.t === 'turn'), 15000);
  const jobC = k.msgs.slice(nC).find((m) => m.t === 'turn')?.job as string;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const promptC = jobC ? (JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${jobC}.run.json`), 'utf8')) as { prompt: string }).prompt : '';
  check('上一轮念完了再按:不带 cut', Boolean(jobC) && !promptC.includes('cut:'), promptC.slice(0, 300));
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 老师在想时按(11-30《雪孩子》:他松手早了、马上再按,被「老师在想」挡回去):那一轮先压着;按住没说出话照常念,轻点(hush)丢掉;
  //      松手后马上又按住说、前一句还没交给脑:两句并成一条 ----
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const today = localDate(ctx.now());
  const say = (text: string | null): void => {
    if (text !== null) fake.kidText = text;
    k.ws.send(JSON.stringify({ t: 'hold' }));
    if (text !== null) k.ws.send(loud());
    k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  };
  const turnAfter = async (n: number): Promise<string> => ((await until(() => k.msgs.slice(n).some((m) => m.t === 'turn'), 10000)) ? (k.msgs.slice(n).find((m) => m.t === 'turn')!.job as string) : '');
  const settled = (): Promise<boolean> => until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const promptOf = (job: string): string => (job ? (JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${job}.run.json`), 'utf8')) as { prompt: string }).prompt : '');
  const readsOf = (job: string): number => k.msgs.filter((m) => m.t === 'read' && m.job === job).length;

  let n = k.msgs.length;
  say('想很久 一');
  const jobA = await turnAfter(n);
  n = k.msgs.length;
  say(null);
  say('');
  const okKeep = await until(() => k.msgs.slice(n).filter((m) => m.t === 'kid' && m.keep === true).length === 2, 5000);
  const okRead = await until(() => readsOf(jobA) > 0, 10000);
  check('老师在想时按住、没说出话(没声音、转写是空的)→ 孩子端收到 keep(不当没按),那一轮照常念、不开新的', okKeep && okRead && !k.msgs.slice(n).some((m) => m.t === 'turn' || (m.t === 'kid' && m.text === '' && !m.keep)), JSON.stringify(k.msgs.slice(n).filter((m) => m.t !== 'tutor' && m.t !== 'state')));
  await settled();
  const linesA = (indexOf(today).messages.find((m) => m.job === jobA)?.section?.lines ?? []).length;
  await until(() => readsOf(jobA) === linesA, 10000);
  await sleep(1200);

  n = k.msgs.length;
  say('想很久 二');
  const jobB = await turnAfter(n);
  k.ws.send(JSON.stringify({ t: 'hush' }));
  await settled();
  await sleep(600);
  n = k.msgs.length;
  say('好的');
  const jobC = await turnAfter(n);
  await settled();
  check('老师在想时轻点签(hush)→ 那一轮写完也一句不念;下一轮上下文包带 cut: 0', Boolean(jobB) && readsOf(jobB) === 0 && promptOf(jobC).includes('  live:\n    cut: 0\n'), promptOf(jobC).slice(0, 300));
  const linesC = (indexOf(today).messages.find((m) => m.job === jobC)?.section?.lines ?? []).length;
  await until(() => readsOf(jobC) === linesC, 10000);
  await sleep(1200);

  n = k.msgs.length;
  fake.kidTexts = ['', '雪孩子最后到', '天上去了', ''];
  for (let i = 0; i < 4; i++) say('');
  const jobD = await turnAfter(n);
  await settled();
  await sleep(300);
  const msgD = indexOf(today).messages.find((m) => m.job === jobD);
  const kids = k.msgs.slice(n).filter((m) => m.t === 'kid');
  check('连按时前后两下为空,中间有字:不提示重说,不清掉等待', kids.length === 4 && kids[0].keep && kids[3].keep && !kids.some((m) => m.drop), JSON.stringify(kids));
  check('松手后马上又按住说、前一句还没交给脑 → 两句并成一条交给老师(只开一轮)', msgD?.text === '雪孩子最后到\n天上去了' && k.msgs.slice(n).filter((m) => m.t === 'turn').length === 1, JSON.stringify({ text: msgD?.text, turns: k.msgs.slice(n).filter((m) => m.t === 'turn').length }));
  fake.kidTexts = [];

  // 前一句的结果在下一次按下和松手之间才回来,下一次松手转写为空,不能把刚交给老师的那句丢掉。
  n = k.msgs.length;
  const c = fake.conns.at(-1)!;
  const commits = c.commits;
  fake.mute = 1;
  say('');
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  await until(() => c.commits > commits && k.msgs.slice(n).filter((m) => m.t === 'state' && m.holding).length >= 2);
  c.sock.sendText(JSON.stringify({ type: 'conversation.item.input_audio_transcription.completed', transcript: '还有个问题' }));
  const jobE = await turnAfter(n);
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const resumed = await until(() => readsOf(jobE) > 0, 10000);
  check('前一句在后一句按着时认出字、后一句为空:照常回答,不提示重说', resumed && k.msgs.slice(n).some((m) => m.t === 'kid' && m.keep) && !k.msgs.slice(n).some((m) => m.drop), JSON.stringify(k.msgs.slice(n).filter((m) => m.t === 'kid')));
  await settled();
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 实时的讲稿不截(replyMaxChars 60 只管板书):超过 60 字的一句原样交给嘴、原样上字幕 ----
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const long = '我们一个一个来,登在白日依山尽前面那首诗的标题里,登鹳雀楼,读登,声母是d,韵母是eng,题目已经给了d,你补上eng就行了';
  fake.kidText = long;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const okLong = await until(() => k.msgs.some((m) => m.t === 'read' && String(m.text).endsWith('你补上eng就行了')), 15000);
  check('实时的讲稿不截:超过 60 字的一句原样交给嘴、原样上字幕(没有「…」)', okLong && Array.from(long).length > 60 && !k.msgs.some((m) => m.t === 'read' && String(m.text).endsWith('…')), JSON.stringify(k.msgs.filter((m) => m.t === 'read').map((m) => m.text)));
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 给老师看(submit):嘴不当场说「对啦」,也不说「我看看」;第一句就是脑的 ----
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const c = fake.conns.at(-1)!;
  fake.kidText = '老师板书再来一遍';
  // 接着「聊」那个话题(上一段最后开的是一节铺着小课堂的课)
  const chat = indexOf(localDate(ctx.now())).messages.find((m) => m.activity?.name === '聊')?.thread;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: { thread: chat } }));
  await until(() => has(k, (m) => m.t === 'turn'), 10000);
  const job = k.msgs.find((m) => m.t === 'turn')!.job as string;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  await sleep(400);
  const r = c.responses.length;
  k.ws.send(JSON.stringify({ t: 'send', body: { text: '', action: 'submit' } }));
  void job;
  await until(() => c.responses.length > r, 10000);
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const first = String(c.responses[r]?.instructions);
  check('给老师看:嘴不先说(没有「对啦」「我看看」),第一句就是照念脑的讲稿', first.startsWith('把这几句话原样说给孩子听'), first.slice(0, 80));
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
}

{
  // ---- 换连接(P3.3):嘴最近一次回答的输入过了线,安静时换一条新的;孩子端不知道,下一轮在新连接上 ----
  liveDeps.swapTokens = 800; // 假百炼每次回答报输入 865
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const n0 = fake.conns.length;
  const c = fake.conns[n0 - 1];
  fake.kidText = '老师你好';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  await until(() => has(k, (m) => m.t === 'turn'), 10000);
  const swapped = await until(() => fake.conns.length > n0 && c.closed, 15000);
  const nk = k.msgs.length;
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  await sleep(500);
  const cur = fake.conns.at(-1)!;
  const cm = cur.commits;
  fake.kidText = '再说一句';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const okNext = await until(() => cur.commits === cm + 1 && cur.responses.length >= 1, 8000);
  check('换连接:一轮讲完、安静了换上新的,旧的关掉;孩子端没收到 end / down;下一轮落在新连接上', swapped && okNext && !k.msgs.some((m) => m.t === 'end' || m.t === 'down') && k.closed === null, JSON.stringify({ conns: fake.conns.length - n0, oldClosed: c.closed, commits: cur.commits - cm, after: k.msgs.slice(nk).map((m) => m.t).join(',') }));
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
  liveDeps.swapTokens = undefined;
}

{
  // ---- 嘴断了(百炼 300 秒没输入就关):心跳;断了电话不挂,下次按下现连、按着说的照序补;现连不上走板书 ----
  liveDeps.heartbeatMs = 100;
  const k = await connect('chinese-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const c = fake.conns.at(-1)!;
  const a0 = c.audio, cl0 = c.clears;
  await sleep(450);
  check('心跳:孩子没按着时一次推 1 秒静音(32000 字节)接着 clear;不 commit、不要回答', c.audio - a0 >= 2 * 32000 && (c.audio - a0) % 32000 === 0 && c.clears - cl0 >= 2 && c.commits === 0 && c.responses.length === 0, JSON.stringify({ audio: c.audio - a0, clears: c.clears - cl0 }));
  k.ws.send(JSON.stringify({ t: 'hold' }));
  await sleep(50);
  const a1 = c.audio;
  await sleep(350);
  check('按着时不跳', c.audio === a1, JSON.stringify({ more: c.audio - a1 }));
  k.ws.send(JSON.stringify({ t: 'hush' }));

  // 百炼报 idle 超时(会话其实没了,连接还开着):当场关;电话还通着,孩子端不知道
  const n = k.msgs.length, nc = fake.conns.length;
  c.sock.sendText(JSON.stringify({ type: 'error', error: { code: 'response_idle_timeout', message: 'Your session was closed because no response was generated for 300 seconds.' } }));
  const okClosed = await until(() => c.closed);
  await sleep(200);
  check('idle 超时:嘴的会话当场关;孩子端没收到 end / down,电话还通着,也不马上重连', okClosed && !k.msgs.slice(n).some((m) => m.t === 'end' || m.t === 'down') && k.closed === null && fake.conns.length === nc, JSON.stringify(k.msgs.slice(n)));

  // 下次按下:现连一条新会话,连上之前按着说的照序补过去,松手照常一轮
  fake.kidText = '再讲一个字';
  k.ws.send(JSON.stringify({ t: 'hold' }));
  for (let i = 0; i < 3; i++) k.ws.send(loud());
  k.ws.send(JSON.stringify({ t: 'release', body: {} }));
  const okNew = await until(() => fake.conns.length === nc + 1 && fake.conns[nc].commits === 1 && fake.conns[nc].responses.length >= 1);
  const c2 = fake.conns[nc];
  const okTurn = await until(() => k.msgs.slice(n).some((m) => m.t === 'turn'), 10000);
  check('断了以后按下:现连,按着说的三块都补过去、commit,转写交给脑开一轮(嘴第一次开口是照念)', okNew && (c2.audio - 3 * 3200) % 32000 === 0 && c2.audio >= 3 * 3200 && String(c2.responses[0]?.instructions).startsWith('把这几句话原样说给孩子听') && okTurn && !k.msgs.slice(n).some((m) => m.t === 'end'), JSON.stringify({ conns: fake.conns.length - nc, audio: c2?.audio, commits: c2?.commits, r: c2?.responses[0] }));
  await until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  await sleep(500);

  // 又断了,现连两次都连不上:告诉孩子端走板书,挂掉
  const nf = k.msgs.length;
  c2.sock.sendText(JSON.stringify({ type: 'error', error: { code: 'user_idle_timeout', message: 'Your session was closed because no user input was received for 300 seconds.' } }));
  await until(() => c2.closed);
  fake.failUpdate = true;
  k.ws.send(JSON.stringify({ t: 'hold' }));
  const okFb = await until(() => has({ msgs: k.msgs.slice(nf) }, (m) => m.t === 'down') && k.closed !== null);
  fake.failUpdate = false;
  check('现连两次都连不上:孩子端收到 down,电话挂掉', okFb && fake.conns.length === nc + 3, JSON.stringify({ msgs: k.msgs.slice(nf), conns: fake.conns.length - nc }));

  // 孩子走开久了(最后一次动静过了 keepAliveMs)就不跳,让百炼关
  liveDeps.keepAliveMs = 250;
  const k4 = await connect('chinese-tutor');
  await until(() => has(k4, (m) => m.t === 'ready'));
  const c4 = fake.conns.at(-1)!;
  await sleep(500);
  const a4 = c4.audio;
  await sleep(500);
  check('最后一次动静过了 keepAliveMs 就停跳', a4 > 0 && c4.audio === a4, JSON.stringify({ before: a4, after: c4.audio }));
  k4.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k4.closed !== null);
  liveDeps.heartbeatMs = undefined;
  liveDeps.keepAliveMs = undefined;
}

{
  // ---- 一直听:VAD 判开口 / 说完,应用判收下 / 放过 ----
  const quiet = (): Uint8Array => new Uint8Array(3200);
  const say = (k: { ws: WebSocket }, n = 3): void => { for (let i = 0; i < n; i++) k.ws.send(loud()); k.ws.send(quiet()); };
  const idle = () => until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  await idle();
  const nc = fake.conns.length;
  const k = await connect('chinese-tutor', '?listen=open');
  await until(() => has(k, (m) => m.t === 'ready'));
  const c = fake.conns[nc];
  const td = c.session?.turn_detection;
  check('一直听:嘴的会话开 VAD(server_vad、silence 1600),服务端不自己回、不自己掐', td?.type === 'server_vad' && td.silence_duration_ms === 1600 && td.create_response === false && td.interrupt_response === false, JSON.stringify(td));

  // 开口 → 说完 → 转写收下:同按下 + 松手(交给脑),孩子端先后收到 vad 开 / 关、kid
  fake.kidTexts = ['老师三明治怎么写'];
  k.ws.send(JSON.stringify({ t: 'ctx', body: { device: 'tablet-landscape' } }));
  const n0 = k.msgs.length;
  say(k);
  const okTurn = await until(() => k.msgs.slice(n0).some((m) => m.t === 'turn'), 10000);
  const after = k.msgs.slice(n0).map((m) => m.t);
  check('一直听:不用按,开口(vad 开)→ 说完(vad 关)→ 收下(kid)→ 脑开一轮(新话题,用孩子端报的上下文;嘴不先说)', okTurn && after.indexOf('vad') < after.indexOf('kid') && has({ msgs: k.msgs.slice(n0) }, (m) => m.t === 'kid' && m.text === '老师三明治怎么写') && c.responses.every((r) => String(r?.instructions).startsWith('把这几句话原样说给孩子听')) && c.commits === 0, JSON.stringify({ after, err: k.msgs.slice(n0).find((m) => m.t === "err") }));
  const turnA = k.msgs.slice(n0).find((m) => m.t === 'turn')!;
  await idle();
  const today = localDate(ctx.now());
  const msgA = indexOf(today).messages.find((m) => m.job === turnA.job)!;
  check('一直听:那一轮的消息就是孩子说的那句、记 live', msgA?.text === '老师三明治怎么写' && msgA.live === true, JSON.stringify(msgA).slice(0, 200));
  await until(() => !k.msgs.length || k.bins >= c.responses.length, 3000);
  await sleep(300);

  // 咳嗽(转写是空的)、只有「嗯」、VAD 不收:放过,嘴不出声、不开新一轮、孩子端不报错
  const r0 = c.responses.length;
  const n1 = k.msgs.length;
  fake.kidTexts = ['', '嗯。'];
  say(k);
  say(k);
  fake.vadReject = 1;
  say(k);
  await until(() => k.msgs.slice(n1).filter((m) => m.t === 'skip').length >= 3);
  await sleep(200);
  // 假百炼的 vadReject 是推之前就设的,哪一段被拒看到达顺序;只比有哪三种
  const skips = k.msgs.slice(n1).filter((m) => m.t === 'skip').map((m) => m.why).sort().join();
  check('一直听:空的、语气词、VAD 不收都放过(skip 带原因),嘴不出声、没有新一轮、没有 err', skips === 'empty,filler,rejected' && c.responses.length === r0 && !k.msgs.slice(n1).some((m) => m.t === 'turn' || m.t === 'err' || m.t === 'kid'), JSON.stringify(k.msgs.slice(n1)));

  // 停一下接着说:还没交给脑时又开口,两句并成一条交给脑
  fake.kidTexts = ['他们在跳绳', '还有踢毽子'];
  k.ws.send(JSON.stringify({ t: 'ctx', body: { thread: turnA.thread } }));
  const n2 = k.msgs.length;
  say(k);
  say(k);
  const okMerge = await until(() => k.msgs.slice(n2).some((m) => m.t === 'turn'), 10000);
  await idle();
  const turnB = k.msgs.slice(n2).find((m) => m.t === 'turn')!;
  const msgB = indexOf(today).messages.find((m) => m.job === turnB?.job);
  check('一直听:停一下接着说的两句并成一条交给脑(嘴没先说)', okMerge && k.msgs.slice(n2).filter((m) => m.t === 'turn').length === 1 && msgB?.text === '他们在跳绳,还有踢毽子' && c.responses.slice(r0).every((r) => String(r?.instructions).startsWith('把这几句话原样说给孩子听')), JSON.stringify({ text: msgB?.text, turns: k.msgs.slice(n2).filter((m) => m.t === 'turn').length }));
  await sleep(300);

  // 全双工:嘴在说时孩子开口 → 先压低(duck);是回声 → 恢复(unduck)不掐;是孩子的话 → 掐(flush)、开新一轮
  fake.audioMs = 3000;
  fake.kidTexts = ['还有呢'];
  const n3 = k.msgs.length;
  say(k);
  await until(() => k.msgs.slice(n3).some((m) => m.t === 'turn'), 10000);
  const turnC = k.msgs.slice(n3).find((m) => m.t === 'turn')!;
  await until(() => k.msgs.slice(n3).some((m) => m.t === 'read' && m.job === turnC.job), 15000);
  const firstRead = k.msgs.slice(n3).find((m) => m.t === 'read' && m.job === turnC.job)!;
  fake.kidTexts = [String(firstRead.text)];
  const n4 = k.msgs.length;
  say(k);
  await until(() => k.msgs.slice(n4).some((m) => m.t === 'skip'));
  const echo = k.msgs.slice(n4);
  check('全双工:嘴在说时开口先压低;转写是嘴自己的话(回声)→ 放过、恢复,不掐', echo.some((m) => m.t === 'duck') && echo.some((m) => m.t === 'skip' && m.why === 'echo') && echo.some((m) => m.t === 'unduck') && !echo.some((m) => m.t === 'flush'), JSON.stringify(echo.map((m) => m.t)));
  fake.kidTexts = ['我懂了'];
  const n5 = k.msgs.length;
  say(k);
  const okCut = await until(() => k.msgs.slice(n5).some((m) => m.t === 'turn'), 10000);
  const cut = k.msgs.slice(n5);
  check('全双工:嘴在说时孩子插嘴 → 压低 → 收下 → 掐(flush)、开新一轮', okCut && cut.some((m) => m.t === 'duck') && cut.findIndex((m) => m.t === 'flush') < cut.findIndex((m) => m.t === 'turn') && cut.some((m) => m.t === 'flush'), JSON.stringify(cut.map((m) => m.t)));
  await idle();
  fake.audioMs = 100;
  await sleep(500);

  // 关麦:说到一半孩子端停推(gate off),那一句作废(clear)
  const clears = c.clears;
  const n6 = k.msgs.length;
  k.ws.send(loud());
  await until(() => k.msgs.slice(n6).some((m) => m.t === 'vad' && m.on === true));
  k.ws.send(JSON.stringify({ t: 'gate', on: false }));
  const okGate = await until(() => k.msgs.slice(n6).some((m) => m.t === 'vad' && m.on === false));
  check('关麦:说到一半停推,那一句作废(clear、vad 关)、不开新一轮', okGate && c.clears > clears && !k.msgs.slice(n6).some((m) => m.t === 'turn'), JSON.stringify(k.msgs.slice(n6)));
  k.ws.send(JSON.stringify({ t: 'gate', on: true }));
  k.ws.send(quiet());

  // 放过的句子攒着没回答:离上次回答 idleSwapMs 就在安静时换连接(防 response_idle_timeout)
  liveDeps.idleSwapMs = 300;
  liveDeps.heartbeatMs = 100;
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
  const k2 = await connect('chinese-tutor', '?listen=open');
  await until(() => has(k2, (m) => m.t === 'ready'));
  const nc2 = fake.conns.length;
  fake.kidTexts = [''];
  say(k2);
  // 连接到了不等于配好了:session 要等 session.update 才有,只等连接数的话偶尔查得太早
  const okIdle = await until(() => fake.conns.length === nc2 + 1 && fake.conns[nc2].session !== null, 3000);
  check('一直听:放过的句子攒着没回答,到点安静时换连接(新的还是 VAD)', okIdle && fake.conns[nc2]?.session?.turn_detection?.type === 'server_vad', JSON.stringify({ conns: fake.conns.length - nc2 }));
  liveDeps.idleSwapMs = undefined;
  liveDeps.heartbeatMs = undefined;
  k2.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k2.closed !== null);

  // 按住说进来,孩子端切到一直听:换一条开 VAD 的连接,告诉孩子端 listen
  const k3 = await connect('chinese-tutor');
  await until(() => has(k3, (m) => m.t === 'ready'));
  const nc3 = fake.conns.length;
  check('按住说进来:嘴的会话手动轮次', fake.conns[nc3 - 1].session?.turn_detection === null);
  k3.ws.send(JSON.stringify({ t: 'listen', open: true }));
  const okSwitch = await until(() => has(k3, (m) => m.t === 'listen' && m.open === true) && fake.conns.length === nc3 + 1);
  check('切到一直听:安静时换一条开 VAD 的连接,孩子端收到 listen', okSwitch && fake.conns[nc3].session?.turn_detection?.type === 'server_vad' && fake.conns[nc3 - 1].closed, JSON.stringify({ conns: fake.conns.length - nc3 }));
  k3.ws.send(JSON.stringify({ t: 'listen', open: false }));
  const okBack = await until(() => has(k3, (m) => m.t === 'listen' && m.open === false) && fake.conns.length === nc3 + 2);
  check('切回按住说:再换回手动轮次', okBack && fake.conns[nc3 + 1].session?.turn_detection === null);
  k3.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k3.closed !== null);
}

{
  // ---- 请孩子说:[[请 说 词]] 念完等孩子说(口语课的热身是这样写的)----
  const quiet = (): Uint8Array => new Uint8Array(3200);
  const say = (k: { ws: WebSocket }, n = 3): void => { for (let i = 0; i < n; i++) k.ws.send(loud()); k.ws.send(quiet()); };
  const idle = () => until(() => ctx.runner.running('chinese-tutor') === null, 15000);
  const promptOf = (job: string): string => (JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${localDate(ctx.now())}.${job}.run.json`), 'utf8')) as { prompt: string }).prompt;
  const said = (c: { responses: ({ instructions?: string } | null)[] }): string[] => c.responses.map((r) => quoted(r?.instructions));
  const turns = (k: { msgs: Msg[] }): Msg[] => k.msgs.filter((m) => m.t === 'turn');
  await idle();

  // A:没开口等够了接着下一拍,连着两拍没开口停下交脑(app: quiet);对老师说的打断、交脑
  liveDeps.echoWaitMs = 500;
  const na = fake.conns.length;
  const a = await connect('chinese-tutor', '?listen=open');
  await until(() => has(a, (m) => m.t === 'ready'));
  const ca = fake.conns[na];
  a.ws.send(JSON.stringify({ t: 'send', body: { text: '热身', device: 'tablet-landscape' } }));
  const okQuiet = await until(() => turns(a).length >= 2, 15000);
  const t1 = turns(a)[0], t2 = turns(a)[1];
  check('请他说:第一拍并段念到 [[请 说]] 那句;没开口等够了接着念第二拍', said(ca).some((x) => x.endsWith('我先来:duck!')) && said(ca).some((x) => x === '小声一点:duck…'), JSON.stringify(said(ca)));
  await idle();
  const pq = t2 ? promptOf(t2.job) : '';
  const mq = t2 ? indexOf(localDate(ctx.now())).messages.find((m) => m.job === t2.job) : null;
  check('请他说:连着两拍没开口 → 停下,应用起一轮交脑(app: quiet,两拍没开口,接在同一话题),你先说那句没念', okQuiet && t2.thread === t1.thread && pq.includes('    app: quiet\n') && pq.includes('    echo:\n      - "跟 duck:没开口"\n      - "跟 duck:没开口"\n') && mq?.text === '(没出声)' && !said(ca).some((x) => x.includes('你先说')), JSON.stringify({ said: said(ca), pq: pq.slice(0, 600) }));
  await until(() => a.bins >= ca.responses.length, 3000);
  await sleep(300);
  // 又一回:第一拍时孩子说的是对老师说的 → 打断(交脑,这一拍记「没跟,对你说」)
  a.ws.send(JSON.stringify({ t: 'send', body: { text: '再热身', device: 'tablet-landscape' } }));
  await until(() => said(ca).filter((x) => x.endsWith('我先来:duck!')).length >= 2, 15000);
  await sleep(150);
  fake.kidTexts = ['那我们直接聊吧'];
  a.ws.send(JSON.stringify({ t: 'ctx', body: { device: 'tablet-landscape' } }));
  const nt = turns(a).length;
  say(a);
  const okTalk = await until(() => turns(a).length >= nt + 1, 15000);
  const tt = turns(a)[nt];
  await idle();
  const pt = tt ? promptOf(tt.job) : '';
  check('请他说:孩子说的不像说那一句 → 收下(kid)、交脑,带「没跟,对你说」', okTalk && has(a, (m) => m.t === 'kid' && m.text === '那我们直接聊吧') && pt.includes('      - "跟 duck:没跟,对你说「那我们直接聊吧」"\n') && pt.trimEnd().endsWith('那我们直接聊吧'), pt.slice(0, 700));
  a.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => a.closed !== null);

  // B:跟了两拍、你先说一拍 → 后面那句接着念,不起新的一轮;他再开口那一轮带着这几拍
  liveDeps.echoWaitMs = 5000;
  await idle();
  const nb = fake.conns.length;
  const b = await connect('chinese-tutor', '?listen=open');
  await until(() => has(b, (m) => m.t === 'ready'));
  const cb = fake.conns[nb];
  b.ws.send(JSON.stringify({ t: 'send', body: { text: '热身', device: 'tablet-landscape' } }));
  await until(() => said(cb).some((x) => x.endsWith('我先来:duck!')), 15000);
  await until(() => b.bins >= cb.responses.length, 3000);
  await sleep(200);
  const n1 = turns(b).length;
  b.ws.send(JSON.stringify({ t: 'ctx', body: { device: 'tablet-landscape' } }));
  fake.kidTexts = ['duck'];
  say(b);
  const ok2 = await until(() => said(cb).includes('小声一点:duck…'), 5000);
  check('请他说:孩子说了(像说那一句)→ 开闸念下一拍,不交脑、不报 kid', ok2 && turns(b).length === n1 && !has(b, (m) => m.t === 'kid' && m.text === 'duck'), JSON.stringify(said(cb)));
  await until(() => b.bins >= cb.responses.length, 3000);
  await sleep(200);
  fake.kidTexts = ['Duck!'];
  say(b);
  await until(() => said(cb).some((x) => x.includes('你先说')), 5000);
  await until(() => b.bins >= cb.responses.length, 3000);
  await sleep(200);
  fake.kidTexts = ['鸭子'];
  say(b);
  const okEnd = await until(() => said(cb).some((x) => x.includes('热身好啦')), 8000);
  check('你先说答中文(三个字以内)也算说了;后面那句接着念,不起新的一轮', okEnd && turns(b).length === n1, JSON.stringify(said(cb)));
  await until(() => b.bins >= cb.responses.length, 3000);
  await sleep(200);
  fake.kidTexts = ['Under the bus'];
  say(b);
  const okNext = await until(() => turns(b).length > n1, 8000);
  await idle();
  const pcb = okNext ? promptOf(turns(b)[n1].job) : '';
  check('他再开口那一轮带着请他说的那几拍:跟了两拍、你先说答了中文', pcb.includes('      - "跟 duck:说了「duck」,开口') && pcb.includes('      - "跟 duck:说了「Duck!」') && pcb.includes('      - "自己说 duck:说了「鸭子」(转写里没有 duck),带中文') && pcb.trimEnd().endsWith('Under the bus'), pcb.slice(0, 900));
  b.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => b.closed !== null);
  await sleep(300);
  const liveDir = join(wsRoot, 'conversations', 'chinese-tutor', `${localDate(ctx.now())}.live`);
  const reels = readdirSync(liveDir).filter((f) => f.endsWith('.reel.json')).map((f) => readFileSync(join(liveDir, f), 'utf8'));
  check('录像里有请他说的每一拍({t:"echo"},只记不发)', reels.some((r) => r.includes('"t":"echo"') && r.includes('"outcome":"said"')) && !has(b, (m) => m.t === 'echo'));

  // C:请他说的那句是这一轮的最后一句 → 他说了就交给老师(没有下一拍可念)
  liveDeps.echoWaitMs = 5000;
  await idle();
  const nC = fake.conns.length;
  const c = await connect('chinese-tutor', '?listen=open');
  await until(() => has(c, (m) => m.t === 'ready'));
  const cc = fake.conns[nC];
  c.ws.send(JSON.stringify({ t: 'send', body: { text: '最后请说', device: 'tablet-landscape' } }));
  await until(() => said(cc).some((x) => x.includes('鸭子英文怎么说')), 15000);
  await idle();
  await until(() => c.bins >= cc.responses.length, 3000);
  await sleep(200);
  const nC1 = turns(c).length;
  c.ws.send(JSON.stringify({ t: 'ctx', body: { device: 'tablet-landscape' } }));
  fake.kidTexts = ['duck'];
  say(c);
  const okLast = await until(() => turns(c).length > nC1, 8000);
  await idle();
  const pl = okLast ? promptOf(turns(c)[nC1].job) : '';
  check('请他说的是最后一句:他说了交给老师(带这一拍,话就是他说的)', okLast && pl.includes('      - "自己说 duck:说了「duck」') && pl.trimEnd().endsWith('duck'), pl.slice(0, 900) + JSON.stringify([said(cc), c.msgs.map((m) => m.t)]));
  c.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => c.closed !== null);

  // D:嘴先答(activity 头上 reply: mouth):最后那句请他说的,他答了嘴先接——没说中提示一下、接着等(不交脑);说中了嘴接一句、交脑;
  // 孩子眼前那块图跟着他那段声音交给嘴;嘴替脑接的那几句下一轮带给脑(live.mouth)
  await idle();
  writeFileSync(join(wsRoot, 'agents', 'chinese-tutor', 'activities', '嘴先答.md'), ['---', 'name: 嘴先答', 'description: 测试用', 'reply: mouth', '---', '', '## 老师怎么带', '', '你是老师。', '', '第一句: 问。', '', '收: 停。', ''].join('\n'));
  await (await ctx.runner.send('chinese-tutor', { from: 'kid', text: '开始', newThread: true, activity: { name: '嘴先答', params: {} }, live: {} })).done;
  const nD = fake.conns.length;
  const dk = await connect('chinese-tutor', '?listen=open');
  await until(() => has(dk, (m) => m.t === 'ready'));
  const cd = fake.conns[nD];
  const instr = (): string[] => cd.responses.map((r) => r?.instructions ?? '');
  dk.ws.send(JSON.stringify({ t: 'send', body: { text: '最后请说', device: 'tablet-landscape' } }));
  await until(() => said(cd).some((x) => x.includes('鸭子英文怎么说')), 15000);
  await idle();
  await until(() => dk.bins >= cd.responses.length, 3000);
  await sleep(200);
  // 窗停下来舞台交的图(嘴先答时跟着孩子那段声音交给嘴)
  const tinyJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0, 10, 0, 10, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]);
  dk.ws.send(JSON.stringify({ t: 'board', body: { k: 'shot', thread: 'x', base: '作业', box: [0, 0, 1000, 600], image: `data:image/jpeg;base64,${tinyJpeg.toString('base64')}` } }));
  await sleep(200);
  const nD1 = turns(dk).length;
  dk.ws.send(JSON.stringify({ t: 'ctx', body: { device: 'tablet-landscape' } }));
  fake.kidTexts = ['dog'];
  say(dk);
  const okMiss = await until(() => instr().some((x) => x.includes('他还没说出来')), 8000);
  await sleep(300);
  check('嘴先答:没说中 → 嘴在范围里提示(那句问话、要他说的、他说的都在指令里),不交脑;图跟着那段声音给了嘴', okMiss && turns(dk).length === nD1 && instr().some((x) => x.includes('他还没说出来') && x.includes('「鸭子英文怎么说?」') && x.includes('「duck」') && x.includes('「dog」') && x.includes('那张图')) && cd.images === 1, JSON.stringify({ instr: instr(), turns: turns(dk).length - nD1, images: cd.images }));
  await until(() => dk.bins >= cd.responses.length, 3000);
  await sleep(300);
  fake.kidTexts = ['duck'];
  say(dk);
  const okHit = await until(() => turns(dk).length > nD1, 8000);
  await idle();
  const pd = okHit ? promptOf(turns(dk)[nD1].job) : '';
  check('嘴先答:说中了 → 嘴先接一句(当接住),交脑;脑那一轮带着嘴接过的几句(live.mouth)和那句接住', okHit && instr().some((x) => x.includes('他说出来了')) && pd.includes('    mouth:\n      - "孩子:dog"\n      - "嘴:') && pd.includes('    caught: ') && pd.trimEnd().endsWith('duck') && cd.images === 1, pd.slice(0, 900));
  // 连着没说中:两次嘴提示,第三次交脑(嘴不再先说)
  await until(() => dk.bins >= cd.responses.length, 3000);
  await sleep(200);
  dk.ws.send(JSON.stringify({ t: 'send', body: { text: '最后请说', device: 'tablet-landscape' } }));
  await until(() => said(cd).filter((x) => x.includes('鸭子英文怎么说')).length >= 2, 15000);
  await idle();
  const nD2 = turns(dk).length;
  for (const w of ['cat', 'dog', 'pig']) {
    await until(() => dk.bins >= cd.responses.length, 3000);
    await sleep(300);
    fake.kidTexts = [w];
    const r0 = cd.responses.length;
    say(dk);
    await until(() => cd.responses.length > r0 || turns(dk).length > nD2, 8000);
  }
  const okUp = await until(() => turns(dk).length > nD2, 8000);
  await idle();
  const pu = okUp ? promptOf(turns(dk)[nD2].job) : '';
  check('嘴先答:连着两次没说中嘴提示,第三次交脑(带三次的话和嘴的两次提示)', okUp && instr().filter((x) => x.includes('他还没说出来')).length === 3 && pu.includes('      - "孩子:cat"') && pu.includes('      - "孩子:pig"') && (pu.match(/- "嘴:/g) ?? []).length === 2 && pu.trimEnd().endsWith('pig'), pu.slice(0, 900));
  dk.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => dk.closed !== null);
  liveDeps.echoWaitMs = undefined;
}

{
  // 有脸的老师都走实时:没挑音色的用出厂的;不是有脸的老师拒升级
  const n0 = fake.conns.length;
  const k1 = await connect('math-tutor');
  const okMath = await until(() => has(k1, (m) => m.t === 'ready'));
  k1.ws.close();
  check('没挑音色的出厂老师照样连得上,嘴用出厂的音色(数学 Andre)', !k1.refused && okMath && fake.conns[n0]?.session?.voice === 'Andre', JSON.stringify(fake.conns[n0]?.session));
  check('不是有脸的老师:升级被拒', (await connect('nobody')).refused && (await connect('nobody-tutor')).refused);
  // 嘴连不上(配会话就报错):告诉孩子端 down(孩子端回到「正在叫老师」再连),然后关
  fake.failUpdate = true;
  const k2 = await connect('chinese-tutor');
  const okFb = await until(() => has(k2, (m) => m.t === 'down') && k2.closed !== null);
  fake.failUpdate = false;
  check('嘴连不上:孩子端收到 down(带原因),连接关掉', okFb && String(k2.msgs.find((m) => m.t === 'down')?.why).includes('Voice not supported'), JSON.stringify(k2.msgs));
}

{
  // 家长端「样子与声音」里说话的声音:列 56 个、现在用的;试听真连一次(这里是假百炼)照念学科那句,存着第二次不再连;不认的音色 400;挑 / 清掉走 PATCH /api/config 的 live
  const http = (path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${port}${path}`, init);
  const look = (await (await http('/api/parent/tutors/math-tutor/look')).json()) as { mouth: { current: string; options: { voice: string; shipped: boolean }[] } };
  check('说话的声音:列 56 个,数学老师现在用出厂的', look.mouth.options.length === 56 && look.mouth.options.some((x) => x.voice === 'Liora Mira') && look.mouth.current === 'Andre' && look.mouth.options.find((x) => x.shipped)?.voice === 'Andre', JSON.stringify({ n: look.mouth.options.length, current: look.mouth.current }));
  process.env.COTUTOR_LIVE_ENDPOINT = fake.endpoint;
  const n0 = fake.conns.length;
  const pvUrl = `/api/parent/tutors/math-tutor/look/preview?kind=mouth&voice=${encodeURIComponent('Theo Calm')}`;
  const p1 = await http(pvUrl);
  const wav = Buffer.from(await p1.arrayBuffer());
  const n1 = fake.conns.length;
  const p2 = await http(pvUrl);
  const bad = await http('/api/parent/tutors/math-tutor/look/preview?kind=mouth&voice=Bella');
  delete process.env.COTUTOR_LIVE_ENDPOINT;
  const said = fake.conns[n0]?.responses[0]?.instructions ?? '';
  check('试听:真连一次照念这一句(音色带上)、回 wav;同一句同一音色第二次不再连;不认的音色 400', p1.status === 200 && p1.headers.get('content-type') === 'audio/wav' && wav.subarray(0, 4).toString() === 'RIFF' && n1 === n0 + 1 && fake.conns[n0].session?.voice === 'Theo Calm' && said.endsWith('「你好呀,今天想算点什么?」') && p2.status === 200 && fake.conns.length === n1 && bad.status === 400, JSON.stringify({ s1: p1.status, s2: p2.status, bad: bad.status, conns: [n0, n1, fake.conns.length], voice: fake.conns[n0]?.session?.voice, said }));
  const patch = (body: unknown) => http('/api/config', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const r1 = await patch({ live: { voices: { 'math-tutor': 'Maia' } } });
  const c1 = (await (await http('/api/config')).json()) as { live: { voices: Record<string, string> } };
  const r2 = await patch({ live: { voices: { 'math-tutor': null } } });
  const c2 = (await (await http('/api/config')).json()) as { live: { voices: Record<string, string> } };
  const r3 = await patch({ live: { voices: { 'not-a-tutor': 'Tina' } } });
  check('挑 / 清掉:PATCH 能改 live(给数学老师挑、清掉回出厂的);不是有脸老师的键不写', r1.status === 200 && c1.live.voices['math-tutor'] === 'Maia' && c1.live.voices['chinese-tutor'] === 'Serena' && r2.status === 200 && !('math-tutor' in c2.live.voices) && r3.status >= 400, JSON.stringify({ r: [r1.status, r2.status, r3.status], c1: c1.live, c2: c2.live }));
}

{
  // ---- 录像切段(2026-11-06):两轮之间安静、这一段没动静够久了就收下落盘,电话不挂;一段一轮、各有各的 wav;家长端的录像跨两段照样拼 ----
  liveDeps.heartbeatMs = 100;
  liveDeps.idleCutMs = 1500;
  const liveDir = join(wsRoot, 'conversations', 'math-tutor', `${localDate(ctx.now())}.live`);
  const reelsNow = (): string[] => (existsSync(liveDir) ? readdirSync(liveDir).filter((f) => f.endsWith('.reel.json')).sort() : []);
  const before = reelsNow();
  const k = await connect('math-tutor');
  await until(() => has(k, (m) => m.t === 'ready'));
  const turn = async (text: string, body: Record<string, unknown>): Promise<Msg | undefined> => {
    const n = k.msgs.length;
    fake.kidText = text;
    k.ws.send(JSON.stringify({ t: 'hold' }));
    for (let i = 0; i < 3; i++) k.ws.send(loud());
    k.ws.send(JSON.stringify({ t: 'release', body }));
    await until(() => k.msgs.slice(n).some((m) => m.t === 'turn'), 10000);
    await until(() => ctx.runner.running('math-tutor') === null, 15000);
    const t = k.msgs.slice(n).find((m) => m.t === 'turn');
    // 讲稿念起来了(脑写完了嘴不一定念到)
    await until(() => k.msgs.slice(n).some((m) => m.t === 'read' && m.job === t?.job), 10000);
    await sleep(300);
    return t;
  };
  const t1 = await turn('三加四等于几', {});
  const okCut = await until(() => reelsNow().length === before.length + 1, 10000);
  check('切段:一轮讲完、安静够久了,这一段落盘;电话不挂,孩子端不知道', okCut && k.closed === null && !has(k, (m) => m.t === 'end'), JSON.stringify({ reels: reelsNow(), closed: k.closed }));
  const t2 = await turn('那五加五呢', {});
  k.ws.send(JSON.stringify({ t: 'bye' }));
  await until(() => k.closed !== null);
  await sleep(300);
  const mine = reelsNow().filter((f) => !before.includes(f));
  const rs = mine.map((f) => JSON.parse(readFileSync(join(liveDir, f), 'utf8')) as { startedAt: string; ms: number; msgs: Msg[] });
  const jobsOf = (r: { msgs: Msg[] }): string[] => r.msgs.filter((m) => m[1] === 'o' && m[2].t === 'turn').map((m) => m[2].job as string);
  const wavOf = (f: string): string => f.replace(/\.reel\.json$/, '.wav');
  check('切段:两段各一轮、各有各的 wav;第二段在第一段收尾之后开始', Boolean(t1 && t2) && mine.length === 2 && JSON.stringify(rs.map(jobsOf)) === JSON.stringify([[t1?.job], [t2?.job]]) && mine.every((f) => existsSync(join(liveDir, wavOf(f)))) && Date.parse(rs[1].startedAt) >= Date.parse(rs[0].startedAt) + rs[0].ms, JSON.stringify({ mine, jobs: rs.map(jobsOf), at: rs.map((r) => [r.startedAt, r.ms]) }));
  const res = await fetch(`http://127.0.0.1:${port}/api/conversations/math-tutor/today/threads/${encodeURIComponent(String(t1?.thread))}/reel`);
  const pr = (await res.json()) as { reel?: { says: { job: string; audio: string }[]; clips: { job: string; audio: string }[] } };
  const audioOf = (job: unknown): string[] => [...(pr.reel?.says ?? []), ...(pr.reel?.clips ?? [])].filter((x) => x.job === job).map((x) => x.audio);
  const a1 = audioOf(t1?.job), a2 = audioOf(t2?.job);
  check('家长端的录像跨两段:两轮各照自己那一段放(声音是各自那段的 wav)', res.status === 200 && a1.length > 0 && a2.length > 0 && a1.every((a) => a.endsWith(wavOf(mine[0] ?? ''))) && a2.every((a) => a.endsWith(wavOf(mine[1] ?? ''))), JSON.stringify({ status: res.status, a1, a2 }));
  liveDeps.heartbeatMs = undefined;
  liveDeps.idleCutMs = undefined;
}

server.close();
await teacher.close();
fake.close();
done();
