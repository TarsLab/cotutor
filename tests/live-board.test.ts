/**
 * 一节课(铺着孩子拍的照片)在实时那条线上(假百炼 _fake-realtime.ts + 假老师 + 假看图,不花钱):
 * 孩子端报 {t:'board', body:{k:'pick'…}} → 记进板的日志、不起脑;安静时嘴照念这个字的念法(认字时写好的),孩子按着时不念;
 * 点了字不叫老师(他在自己读),他开口那一轮的上下文包带上点了什么。
 * 孩子先说:点了砖只进门(/api/kid/enter,不起一轮),没开口就走的删掉,开口那条接在进门的话题上。
 * 课本的目录上点了一课(boardEvent 回 open):替他起一轮,消息带 open。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';
import { startFakeRealtime } from './_fake-realtime.ts';
import { writeKeys } from './_keys.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-live-board-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
writeKeys(home, { payg: 'sk-t' });
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, createHandler } = await import('../src/app/http/app.ts');
const { makeLiveUpgrade } = await import('../src/app/ws/route.ts');
const { readCue } = await import('../src/realtime/cues.ts');
const { localDate } = await import('../src/shared/time.ts');
const { readBoard } = await import('../src/runtime/journal/board-log.ts');
type Look = import('../src/scenes/look.ts').Look;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => boolean, ms = 6000): Promise<boolean> => { const t = Date.now() + ms; while (!f() && Date.now() < t) await sleep(10); return f(); };

const LINES = [
  '{"lesson": "我是什么"}',
  '{"text": "变", "kind": "char", "pick": true, "box": [237, 233, 281, 267], "sure": true, "say": "变,变化的变"}',
  '{"text": "晒", "kind": "read", "pick": false, "box": [323, 102, 360, 125], "sure": true, "say": "晒,晒太阳"}',
  '{"full": "我会变。太阳一晒,我就变成汽。", "box": [216, 202, 912, 228]}',
];
const look: Look = async (o) => { o.onDelta?.(`${LINES.join('\n')}\n`); return { ok: true, text: LINES.join('\n'), ms: 5 }; };

const fake = await startFakeRealtime();
const wsRoot = join(home, 'ws');
await initWorkspace({ slug: 'ray', name: 'Ray', dir: wsRoot });
const cfgFile = join(wsRoot, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, any>;
cfg.runtimes = { ...FAKE_RUNTIMES };
for (const t of Object.values(cfg.tutors as Record<string, { runtime?: string }>)) delete t.runtime;
cfg.live = { voices: { 'chinese-tutor': 'Serena' } };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
const epoch = Date.now();
let start = new Date(2026, 10, 16, 12);
const ctx = createContext(loadWorkspace(wsRoot), { look, now: () => new Date(start.getTime() + Date.now() - epoch) });
await ctx.reload();
const liveUpgrade = makeLiveUpgrade({ endpoint: fake.endpoint, pen: { blankMs: 700, stripMs: 1500, retryMs: 200 } });
const server = createServer(createHandler(ctx));
server.on('upgrade', (req, socket, head) => { void liveUpgrade(req, socket, head, ctx).then((took) => { if (!took) socket.destroy(); }); });
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const port = (server.address() as { port: number }).port;
const api = async (method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> => {
  const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
type Msg = Record<string, any>;
const T = 'chinese-tutor';
const today = localDate(ctx.now());
const convDir = join(wsRoot, 'conversations', T);
const ws0 = loadWorkspace(wsRoot);

const sock = new WebSocket(`ws://127.0.0.1:${port}/api/live/${T}/ws`);
sock.binaryType = 'arraybuffer';
const msgs: Msg[] = [];
sock.onmessage = (e) => { if (typeof e.data === 'string') msgs.push(JSON.parse(e.data)); };
await new Promise<void>((resolve) => { sock.onopen = () => resolve(); });
await until(() => msgs.some((m) => m.t === 'ready'));
const c = fake.conns[0];
const settle = async (): Promise<void> => { await sleep(100); await until(() => ctx.runner.running(T) === null, 15000); await ctx.runner.flush(); await sleep(800); };

// 检查作业带着照片进来:照片铺上照片页,页的 id 是「作业」
// 一张最小的 jpeg(文件头 + SOF0 的宽高):照片页照它排
const JPG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x05, 0xdc, 0x07, 0xd0, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]).toString('base64');
const shot = (await api('POST', `/api/kid/conversations/${T}/photos`, { image: JPG })).json.path as string;
const home0 = (await api('GET', '/api/kid/home')).json as { home: string | null };
sock.send(JSON.stringify({ t: 'send', body: { text: '', via: { home: home0.home, button: 'check' }, photos: [shot] } }));
await until(() => msgs.some((m) => m.t === 'turn'), 10000);
const thread = msgs.find((m) => m.t === 'turn')!.thread as string;
const PAGE = '作业';
await settle();

// ---- 点字:嘴照念念法,不起脑 ----
{
  const r = c.responses.length;
  const turns = msgs.filter((m) => m.t === 'turn').length;
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pick', thread, text: '变', base: PAGE } }));
  const said = await until(() => c.responses.length > r);
  check('点字:嘴照念认字时写好的念法(原样念)', said && c.responses[r]?.instructions === readCue(['变,变化的变']), c.responses[r]?.instructions);
  await sleep(200);
  check('点字不起脑', msgs.filter((m) => m.t === 'turn').length === turns && ctx.runner.running(T) === null);
  const log = await readBoard(ws0, T, today, thread);
  check('记进板的日志', log.some((e) => e.k === 'pick' && e.text === '变' && e.base === PAGE), JSON.stringify(log));
}

// ---- 揭开拼音:记下,嘴不念 ----
{
  await sleep(300);
  const r = c.responses.length;
  sock.send(JSON.stringify({ t: 'board', body: { k: 'reveal', thread, text: '晒', base: PAGE } }));
  await sleep(400);
  check('揭开拼音:记进日志,嘴不念(他在自己认)', c.responses.length === r && (await readBoard(ws0, T, today, thread)).some((e) => e.k === 'reveal' && e.text === '晒'));
}

// ---- 不对的不理;孩子按着时不念 ----
{
  await sleep(600);
  const r = c.responses.length;
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pick', thread: '0000-1', text: '变', base: PAGE } }));
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pick', thread, text: '123', base: PAGE } }));
  await sleep(300);
  check('不是一节课的话题、不是汉字:不念、不记', c.responses.length === r && (await readBoard(ws0, T, today, thread)).filter((e) => e.k === 'pick').length === 1);
  sock.send(JSON.stringify({ t: 'hold' }));
  await sleep(50);
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pick', thread, text: '晒', base: PAGE } }));
  await sleep(300);
  check('孩子按着说话时点字:记下,嘴不念', c.responses.length === r && (await readBoard(ws0, T, today, thread)).filter((e) => e.k === 'pick').length === 2);
  sock.send(JSON.stringify({ t: 'hush' }));
  await sleep(200);
}

// ---- 点完了不说话:不叫老师(他在自己读);他开口那一轮带上点了什么 ----
{
  const turns = msgs.filter((m) => m.t === 'turn').length;
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pick', thread, text: '晒', base: PAGE } }));
  await sleep(1500);
  check('点完字一直不说话:不叫老师', msgs.filter((m) => m.t === 'turn').length === turns);
  sock.send(JSON.stringify({ t: 'send', body: { text: '这个字怎么写', thread } }));
  const started = await until(() => msgs.filter((m) => m.t === 'turn').length > turns, 6000);
  const turn = msgs.filter((m) => m.t === 'turn').slice(-1)[0];
  await settle();
  const prompt = (JSON.parse(readFileSync(join(convDir, `${today}.${turn.job}.run.json`), 'utf8')) as { prompt: string }).prompt;
  check('他开口那一轮:board: 里有他点了什么,不是应用起的', started && prompt.includes('点开看了笔顺:变、晒(2 次)') && prompt.includes('最近点的') && !prompt.includes('    app:'), prompt.slice(prompt.indexOf('  board:'), prompt.indexOf('  board:') + 400).replace(/\n/g, ' | '));
}

// ---- 没请用笔,他自己画的:收下,不替他交 ----
{
  await settle();
  const turns = msgs.filter((m) => m.t === 'turn').length;
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pen', thread, base: PAGE } }));
  sock.send(JSON.stringify({ t: 'board', body: { k: 'stroke', thread, base: PAGE, pts: [[100, 100], [140, 120]] } }));
  await sleep(1500);
  check('没请用笔时自己画的:过了 blankMs 也不替他交', msgs.filter((m) => m.t === 'turn').length === turns);
  check('那一笔照样落进日志', (await readBoard(ws0, T, today, thread)).some((e) => e.k === 'ink'));
  // 老师请他圈
  sock.send(JSON.stringify({ t: 'send', body: { text: '讲题', thread } }));
  await until(() => msgs.filter((m) => m.t === 'turn').length > turns, 6000);
}

// ---- 收笔:请着用笔时落笔、抬笔,停一会儿没再写,替他交给老师;嘴先说「我看看你写的」 ----
{
  await settle();
  const turns = msgs.filter((m) => m.t === 'turn').length;
  const r = c.responses.length;
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pen', thread, base: PAGE } }));
  sock.send(JSON.stringify({ t: 'board', body: { k: 'stroke', thread, base: PAGE, pts: [[300, 480], [340, 470]] } }));
  // 又落了一笔:计时重来
  await sleep(400);
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pen', thread, base: PAGE } }));
  await sleep(500);
  check('笔还在页上:到点不交', msgs.filter((m) => m.t === 'turn').length === turns);
  sock.send(JSON.stringify({ t: 'board', body: { k: 'stroke', thread, base: PAGE, pts: [[350, 480], [390, 470]] } }));
  const sent = await until(() => msgs.filter((m) => m.t === 'turn').length > turns, 6000);
  const turn = msgs.filter((m) => m.t === 'turn').slice(-1)[0];
  check('抬笔停了 blankMs:替他交给老师一轮,接在这个话题;嘴先说「我看看你写的」', sent && turn.thread === thread && c.responses.slice(r).some((x) => (x?.instructions ?? '').includes('我看看你写的')), JSON.stringify(c.responses.slice(r).map((x) => x?.instructions)));
  await settle();
  const prompt = (JSON.parse(readFileSync(join(convDir, `${today}.${turn.job}.run.json`), 'utf8')) as { prompt: string }).prompt;
  check('那一轮:live.app: pen,孩子做的里有写画了 2 笔', prompt.includes('    app: pen') && prompt.includes('在页上写画了 2 笔'), prompt.slice(prompt.indexOf('  board:'), prompt.indexOf('  board:') + 400).replace(/\n/g, ' | '));
  // 写完了自己开口:不再替他交
  const n2 = msgs.filter((m) => m.t === 'turn').length;
  sock.send(JSON.stringify({ t: 'board', body: { k: 'stroke', thread, base: PAGE, pts: [[300, 600], [340, 610]] } }));
  sock.send(JSON.stringify({ t: 'send', body: { text: '我写好了', thread } }));
  await until(() => msgs.filter((m) => m.t === 'turn').length > n2, 6000);
  await sleep(1200);
  check('写完自己说了(开了一轮):不再替他交', msgs.filter((m) => m.t === 'turn').length === n2 + 1);
}

// ---- 朗读模式(孩子端顶栏「朗读」):老师请着圈,落笔也不替他交;出了模式照常收 ----
{
  await settle();
  const t0 = msgs.filter((m) => m.t === 'turn').length;
  sock.send(JSON.stringify({ t: 'send', body: { text: '讲题', thread } }));
  await until(() => msgs.filter((m) => m.t === 'turn').length > t0, 6000);
  await settle();
  const n = msgs.filter((m) => m.t === 'turn').length;
  sock.send(JSON.stringify({ t: 'mode', reading: true }));
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pen', thread, base: PAGE } }));
  sock.send(JSON.stringify({ t: 'board', body: { k: 'stroke', thread, base: PAGE, pts: [[300, 640], [340, 650]] } }));
  await sleep(1500);
  check('朗读模式里落笔:过了 blankMs 也不替他交', msgs.filter((m) => m.t === 'turn').length === n);
  sock.send(JSON.stringify({ t: 'mode', reading: false }));
  sock.send(JSON.stringify({ t: 'board', body: { k: 'pen', thread, base: PAGE } }));
  sock.send(JSON.stringify({ t: 'board', body: { k: 'stroke', thread, base: PAGE, pts: [[300, 700], [340, 710]] } }));
  check('出了朗读模式:照常收笔', await until(() => msgs.filter((m) => m.t === 'turn').length > n, 6000));
}

// ---- 孩子先说:点了砖只进门(记一条、铺好页、不叫老师);点回首页没开口的删掉;开口那条才是第一轮,接在进门的话题上 ----
{
  await settle();
  type Ix = { messages: { job: string; thread?: string; text: string; enter?: true; base?: string; via?: { button: string } }[] };
  const ix = (): Ix => JSON.parse(readFileSync(join(convDir, `${today}.json`), 'utf8')) as Ix;
  const turns = msgs.filter((m) => m.t === 'turn').length;
  start = new Date(2026, 10, 16, 15);
  const door = await api('POST', `/api/kid/enter?tutor=${T}`, { via: { home: home0.home, button: 'check' }, device: 'tablet-landscape' });
  const t2 = String(door.json?.thread ?? '');
  await sleep(800);
  const m2 = ix().messages.find((m) => m.job === t2);
  check('进门:回话题 id,索引里记一条进门(带 base),不起一轮', door.status === 200 && m2?.enter === true && m2.thread === t2 && m2.base === 'homework' && msgs.filter((m) => m.t === 'turn').length === turns, JSON.stringify([door, m2]));
  const lesson2 = (await api('GET', `/api/kid/lesson?tutor=${T}&date=${today}&thread=${t2}`)).json?.lesson as { at?: string } | null;
  check('进门就铺好页(作业本)', lesson2?.at === '作业', JSON.stringify(lesson2));
  const idle = await api('POST', '/api/kid/conversations/' + T + '/play', { thread: t2, date: today, batch: 'visit-0123456789abcdef-000001', records: [{ k: 'visible', on: true, at: start.getTime() }] });
  check('只进门的访问没有录像，客户端也不能为它写批次', idle.status === 410 && (await api('GET', '/api/conversations/' + T + '/' + today + '/threads/' + t2 + '/reel')).status === 404 && !existsSync(join(convDir, today + '.' + t2 + '.play')));
  const left = await api('POST', `/api/kid/leave?tutor=${T}`, { thread: t2 });
  check('没开口就点回首页:这个话题删掉(不存)', left.json?.gone === true && !ix().messages.some((m) => m.thread === t2 || m.job === t2), JSON.stringify(left));
  const t3 = String((await api('POST', `/api/kid/enter?tutor=${T}`, { via: { home: home0.home, button: 'check' } })).json?.thread ?? '');
  sock.send(JSON.stringify({ t: 'send', body: { text: '老师我想复习', thread: t3 } }));
  const started = await until(() => msgs.filter((m) => m.t === 'turn').length > turns, 8000);
  const turn = msgs.filter((m) => m.t === 'turn').slice(-1)[0];
  await settle();
  const prompt = (JSON.parse(readFileSync(join(convDir, `${today}.${turn.job}.run.json`), 'utf8')) as { prompt: string }).prompt;
  check('开口那条是第一轮:接在首页那块砖进的话题上,上下文包带着它的 activity', started && turn.thread === t3 && turn.job !== t3 && ix().messages.find(m => m.job === t3)?.via?.button === 'check' && prompt.includes('  activity:\n    name: "检查作业"'), prompt.slice(0, 300));
  check('开过口的不删', (await api('POST', `/api/kid/leave?tutor=${T}`, { thread: t3 })).json?.gone === false && ix().messages.some((m) => m.job === t3));
  start = new Date(2026, 10, 16, 18);
  const t4 = String((await api('POST', `/api/kid/enter?tutor=${T}`, { via: { home: home0.home, button: 'check' } })).json?.thread ?? '');
  const t5 = String((await api('POST', `/api/kid/enter?tutor=${T}`, { via: { home: home0.home, button: 'check' } })).json?.thread ?? '');
  const quiet = ix().messages.filter((m) => m.enter && !ix().messages.some((x) => x.thread === m.thread && !x.enter));
  check('下次进门:上回只进了门、页面没来得及说的扫掉(只剩这一个进门)', Boolean(t4) && quiet.length === 1 && quiet[0].job === t5, JSON.stringify([t4, t5, quiet]));
  check('进门要从 activity 按钮:没带 via、按钮不对 400', (await api('POST', `/api/kid/enter?tutor=${T}`, {})).status === 400 && (await api('POST', `/api/kid/enter?tutor=${T}`, { via: { home: home0.home, button: 99 } })).status === 400);
}

{
  const { mathIndexOf, MW } = await import('./_math-book.ts');
  const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
  const index = mathIndexOf(), pdf = Buffer.from('%PDF 圈选测试');
  const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
  mkdirSync(ws0.paths.textbooks, { recursive: true });
  mkdirSync(join(wsRoot, '.cotutor', 'textbooks'), { recursive: true });
  writeFileSync(join(ws0.paths.textbooks, index.file), pdf);
  writeFileSync(join(wsRoot, '.cotutor', 'textbooks', sha + '.json'), JSON.stringify({ ...index, sha }));
  await rememberBook(ws0, index.file, '5的乘法口诀', ctx.now());
  const tutor = 'math-tutor';
  const entry = await api('POST', `/api/kid/enter?tutor=${tutor}`, { via: { home: home0.home, button: 'textbook' } });
  const thread = String(entry.json.thread);
  const pencil = new WebSocket(`ws://127.0.0.1:${port}/api/live/${tutor}/ws`);
  const turns: Msg[] = [];
  pencil.onmessage = (e) => { if (typeof e.data === 'string') turns.push(JSON.parse(e.data)); };
  await until(() => turns.some((m) => m.t === 'ready'));
  const mouth = fake.conns.at(-1)!;
  const pts = Array.from({ length: 33 }, (_, i) => [(201 + 31 * Math.cos(i * Math.PI / 16)) * 1000 / MW, (279 + 15 * Math.sin(i * Math.PI / 16)) * 1000 / MW]);
  const send = (t: string, body?: unknown): void => pencil.send(JSON.stringify({ t, body }));
  for (const [i, how] of ['轻点', '只交普通笔', '按住按钮说', '按住签说'].entries()) {
    const count = turns.filter((m) => m.t === 'turn').length, first = mouth.responses.length;
    if (i !== 1) send('board', { k: 'stroke', base: index.file + '#5的乘法口诀', thread, pts, ring: true, ringId: String(i).padStart(32, '0'), outline: { boxes: [[343, 520, 430, 550]] } });
    const body = { thread, action: 'submit' };
    if (i < 2) send('send', { ...body, text: '' });
    else { send('hold'); pencil.send(new Uint8Array(6400)); send('release', { ...body, give: i === 2 }); }
    const started = await until(() => turns.filter((m) => m.t === 'turn').length > count);
    await until(() => !ctx.runner.running(tutor));
    await ctx.runner.flush();
    const cue = mouth.responses.slice(first).filter((m) => m?.instructions?.includes('我看看你圈的'));
    const turn = turns.filter((m) => m.t === 'turn').at(-1);
    const prompt = started ? JSON.parse(readFileSync(join(wsRoot, 'conversations', tutor, `${today}.${turn!.job}.run.json`), 'utf8')).prompt as string : '';
    check(how + ':圈随当轮交,只有按按钮交圈时嘴先接', started && (turn?.rings?.ids?.length ?? 0) === (i === 1 ? 0 : 1) && cue.length === (i === 0 || i === 2 ? 1 : 0) && prompt.includes('在「例 2」里圈了「5×1=5」') === (i !== 1), JSON.stringify([entry.status, turn, how, cue.length, prompt.slice(-230)]));
  }
  send('bye');
}
sock.send(JSON.stringify({ t: 'bye' }));
await sleep(200);
server.close();
await fake.close();
await teacher.close();
done();
