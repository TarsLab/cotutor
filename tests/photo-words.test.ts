/**
 * 照片板的「点字」服务端那一半:孩子在写了「认字收到什么」的 activity 里发照片 → 后台认出字词与框、流式落在照片旁边 → 孩子端轮询 /api/kid/photo-words。
 * 看图的请求是假的(一行一段 JSON 吐回来),老师是假老师。不花钱、不联网。板上怎么点在 tests/chalk-kit.test.ts。
 */
import { existsSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import jpeg from 'jpeg-js';
import { join } from 'node:path';
import { check, done } from './_check.ts';
import { kidSend } from './_kid-send.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-photo-words-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { startWords, readWords, kidWords, wordsFile } = await import('../src/scenes/photo-words/store.ts');
const { recognizeWith, photoPromptFrom, FORMAT, FORMAT_BOXED, FORMAT_EN, FORMAT_EN_BOXED, LineReader } = await import('../src/scenes/photo-words/recognize.ts');
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
type Look = import('../src/scenes/look.ts').Look;

const JPG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex');
const LINES = [
  '{"lesson": "我是什么"}',
  '{"text": "变", "kind": "char", "pick": true, "box": [237, 233, 281, 267], "sure": true, "say": "变,变化的变"}',
  '{"text": "海洋", "kind": "word", "pick": true, "box": [203, 836, 300, 857], "sure": true, "say": "海洋,蓝色的海洋"}',
  '{"text": "晒", "kind": "read", "pick": false, "box": [323, 102, 360, 125], "sure": true, "say": "晒,晒太阳"}',
  '{"text": "没框", "kind": "word", "pick": true, "sure": true, "say": "没框"}',
  '{"full": "我会变。太阳一晒, 我就变成汽。升", "box": [216, 202, 912, 228]}',
  '{"full": "没给框的一行"}',
];
/** 假的看图:记下收到的提示词,一行一行吐;gate 给了就等它放行(看流式落盘) */
const asked: string[] = [];
const fakeLook = (gate?: Promise<void>): Look => async (o) => {
  asked.push(o.prompt);
  o.onDelta?.(`${LINES[0]}\n${LINES[1]}\n`);
  if (gate) await gate;
  o.onDelta?.(`${LINES.slice(2).join('\n')}\n`);
  return { ok: true, text: LINES.join('\n'), ms: 5 };
};

// ---- 存取:流式落盘、认过不再认、没认成记下、丢了的重认 ----
{
  const photo = join(home, 'a.jpg');
  writeFileSync(photo, JPG);
  check('没认过:读不到;给孩子端的是 none、没有项', (await readWords(photo)) === null && JSON.stringify(kidWords(null)) === '{"state":"none","items":[],"lines":[]}');
  let open!: () => void;
  const gate = new Promise<void>((r) => (open = r));
  const look = fakeLook(gate);
  const bg = await startWords(photo, (image, onProgress) => recognizeWith(look, image, onProgress, { text: `挑词\n\n${FORMAT}`, model: 'm' }));
  for (let i = 0; i < 100 && (await readWords(photo))?.items.length !== 1; i++) await new Promise((r) => setTimeout(r, 10));
  const mid = await readWords(photo);
  check('认到一半:文件里是 running,已经认出的那一项在(孩子端的框一个一个出来)', mid?.state === 'running' && mid.items.length === 1 && mid.items[0].text === '变' && mid.lesson === '我是什么', JSON.stringify(mid));
  check('正在认的不再起一遍', (await startWords(photo, async () => { throw new Error('不该再认'); })) === null);
  open();
  await bg?.done;
  const end = await readWords(photo);
  check('认完:done,四项、课名、全文都在,记了模型', end?.state === 'done' && end.items.length === 4 && end.full.length === 2 && end.model === 'm' && existsSync(wordsFile(photo)), JSON.stringify(end));
  check('全文带框的行另记一份:字照原样带标点、去掉空格;没给框的行不记', JSON.stringify(end?.lines) === '[{"text":"我会变。太阳一晒,我就变成汽。升","box":[216,202,912,228]}]', JSON.stringify(end?.lines));
  check('要行框的格式:只多了「full 带 box」那一条,别的和听写用的一样;不要行框时就是原来那份', FORMAT_BOXED !== FORMAT && FORMAT_BOXED.includes('"full": "冬天来啦!一场大雪过后", "box": [左, 上, 右, 下]') && FORMAT_BOXED.split('\n').slice(0, 10).join() === FORMAT.split('\n').slice(0, 10).join() && photoPromptFrom('挑词\n{{格式}}') === `挑词\n${FORMAT}` && photoPromptFrom('挑词\n{{格式}}', 'zh', { boxed: true }) === `挑词\n${FORMAT_BOXED}` && !photoPromptFrom('x\n{{格式}}', 'en', { boxed: true }).includes('左, 上, 右, 下], "pinyin"'));
  const kid = kidWords(end);
  check('给孩子端的还有正文的行(点正文里任意一个字用)', kid.lines.length === 1 && kid.lines[0].text.startsWith('我会变。') && JSON.stringify(kidWords(null).lines) === '[]');
  check('给孩子端的只有带框的项:字、框、默认选不选;念法、哪一栏不发', kid.state === 'done' && kid.items.length === 3 && JSON.stringify(kid.items[1]) === '{"text":"海洋","box":[203,836,300,857],"pick":true}' && kid.items[2].pick === false, JSON.stringify(kid));
  check('认过的不再认', (await startWords(photo, async () => { throw new Error('不该再认'); })) === null);
  const old = join(home, 'old-sections.jpg');
  writeFileSync(old, JPG);
  const box = [10, 10, 90, 90] as [number, number, number, number];
  const legacy = { ...end!, sectionQuestions: undefined, questions: [{ no: '4', box }], lines: ['C Listen and circle.', 'D Read, check, and write.'].map(text => ({ text, box })) };
  writeFileSync(wordsFile(old), JSON.stringify(legacy));
  await (await startWords(old, async () => { throw new Error('暂时离线'); }))?.done;
  check('旧分栏照片补认失败仍有原词框和题框', JSON.stringify(await readWords(old)) === JSON.stringify(legacy));
  await (await startWords(old, async () => ({ ...legacy, ok: true, model: 'm', ms: 1 })))?.done;
  check('补认只返回裸题号时保留旧记录，下次还能补认栏目', JSON.stringify(await readWords(old)) === JSON.stringify(legacy));
  const [repair, same] = await Promise.all([
    startWords(old, async () => ({ ...legacy, ok: true, model: 'm', ms: 1, questions: ['C','D'].map(section => ({ section, no: '4', box })) })),
    startWords(old, async () => { throw new Error('不应另起一次识图'); }, { waitForActive: true }),
  ]);
  check('两个话题同时问题时，共用这次补认结果', !!repair && same?.done === repair.done);
  await repair?.done;
  const repaired = await readWords(old);
  check('旧分栏照片下次读题补框一次，原点读词框保留', repaired?.questions?.map(q => q.section).join() === 'C,D' && JSON.stringify(repaired.items) === JSON.stringify(legacy.items)
    && !await startWords(old, async () => { throw new Error('重复补认'); }));

  const bad = join(home, 'b.jpg');
  writeFileSync(bad, JPG);
  await (await startWords(bad, (image, onProgress) => recognizeWith(async () => ({ ok: false, error: 'http_500', ms: 1 }), image, onProgress, { text: 'x', model: 'm' })))?.done;
  check('没认成:failed 带原因,不抛;孩子端拿到 failed、没有项', (await readWords(bad))?.state === 'failed' && (await readWords(bad))?.error === 'http_500' && kidWords(await readWords(bad)).state === 'failed');
  await (await startWords(join(home, 'c.jpg'), async () => { throw new Error('boom'); }))?.done;
  check('照片不在:不认、不落文件', !existsSync(wordsFile(join(home, 'c.jpg'))));

  // 服务中途重起:running 的那份过了时限就重认
  const stale = join(home, 'd.jpg');
  writeFileSync(stale, JPG);
  writeFileSync(wordsFile(stale), JSON.stringify({ at: new Date(Date.now() - 10 * 60_000).toISOString(), state: 'running', items: [], lesson: null, full: [] }));
  await (await startWords(stale, (image, onProgress) => recognizeWith(fakeLook(), image, onProgress, { text: 'x', model: 'm' })))?.done;
  check('丢了的那份(running 十分钟了)重认一遍', (await readWords(stale))?.state === 'done');
}

// ---- 英文:单词与带框的行(英语老师的照片板,点课文里任意一个单词) ----
{
  check('英文要行框的格式:只多了「full 带 box」那一条', FORMAT_EN_BOXED !== FORMAT_EN && FORMAT_EN_BOXED.includes('"box": [左, 上, 右, 下]};不要页码') && photoPromptFrom('x\n{{格式}}', 'en', { boxed: true }) === `x\n${FORMAT_EN_BOXED}`);
  const r = new LineReader(() => {}, 'en');
  r.push('{"lesson": "Unit 3 Colours"}\n{"text": "yellow", "kind": "word", "pick": true, "box": [600, 836, 700, 857], "say": "yellow, a yellow bus"}\n{"full": "What colour  is it?", "box": [100, 500, 740, 540]}\n');
  r.end();
  const parts = new LineReader(() => {}, 'en');
  parts.push('{"part": "Let’s  talk", "box": [40, 60, 960, 420]}\n{"part": "Let’s talk", "box": [40, 60, 960, 420]}\n{"part": "", "box": [0, 0, 9, 9]}\n{"part": "Let\'s learn", "box": [40, 430, 960, 700]}\n');
  parts.end();
  check('英语课本页的栏目:一块一行,栏目名照抄(空白并成一个),一样的只留一个,没名字的不要;英文照片板的格式里要了栏目',
    JSON.stringify(parts.parts) === JSON.stringify([{ name: 'Let’s talk', box: [40, 60, 960, 420] }, { name: "Let's learn", box: [40, 430, 960, 700] }]) && FORMAT_EN_BOXED.includes('"part": "Let\'s talk"') && !FORMAT_BOXED.includes('"part"') &&
    JSON.stringify(kidWords({ at: '', state: 'done', items: [], lesson: null, full: [], parts: parts.parts }).parts) === JSON.stringify(parts.parts) && !('parts' in kidWords({ at: '', state: 'done', items: [], lesson: null, full: [] })));
  const q = new LineReader(() => {}, 'zh');
  q.push('{"full": "1. 18 ÷ 3 =", "box": [50, 100, 500, 130]}\n{"question": "1", "box": [40, 90, 960, 300]}\n{"question": "第2题", "box": [40, 310, 960, 600]}\n{"question": "1", "box": [0, 0, 10, 10]}\n{"question": "x", "box": [0, 0, 10, 10]}\n');
  q.end();
  check('分题:每道题一行,题号只留数字;同一题号只留第一个,没题号的不要;照片板的格式里要了题', JSON.stringify(q.questions) === '[{"no":"1","box":[40,90,960,300]},{"no":"2","box":[40,310,960,600]}]' && FORMAT_BOXED.includes('"question": "3"') && FORMAT_EN_BOXED.includes('"question": "3"') && !FORMAT.includes('"question"'), JSON.stringify(q.questions));
  const sections = new LineReader();
  for (const question of [{ question: 'C4' }, { section: 'D', question: '4' }, { question: 'Ｄ部分第４题' }]) {
    sections.push(JSON.stringify({ ...question, box: [10, 20, 900, 80] }) + '\n');
  }
  sections.end();
  check('跨栏同号都留下，同一栏重复框只留一次', sections.questions.map(q => q.section + q.no).join() === 'C4,D4' && FORMAT_EN_BOXED.includes('"section": "D"'));
  check('英文的行照原样留着空格(按词点要它)', r.items[0]?.text === 'yellow' && r.lines[0]?.text === 'What colour is it?' && r.full[0] === 'What colour is it', JSON.stringify([r.lines, r.full]));
}

// 作业本正文按出现位置给框，词条仍只收一次。错行、错序、缺框时不把后面的框错配给前面的词。
{
  const sample = { full: '3. It’s   a cat, a blue-green cat.', box: [40, 50, 955, 125],
    words: [[120, 52, 209, 92], [220, 56, 235, 95], [250, 51, 315, 93], [500, 70, 515, 116], [530, 74, 800, 119], [830, 80, 943, 124]] };
  const reader = new LineReader(undefined, 'en');
  const json = JSON.stringify(sample);
  reader.push(json.slice(0, -8));
  reader.push(json.slice(-8) + '\n');
  const line = reader.snapshot().lines?.[0];
  check('英文作业带撇号、连字符的词合在一起，小词和重复词各有自己的横纵位置',
    line?.words?.map(w => w.text).join() === 'It’s,a,cat,a,blue-green,cat' && JSON.stringify(line.words.map(w => w.box)) === JSON.stringify(sample.words));
  const malformed = [undefined, [sample.words[0]], [...sample.words, sample.words[0]], [...sample.words].reverse(),
    [[100, 200, 180, 250], ...sample.words.slice(1)], [[201, 55, 170, 88], ...sample.words.slice(1)],
    [[100, 2, 180, 175], ...sample.words.slice(1)], [[120, 52, 231, 92], ...sample.words.slice(1)]];
  for (const words of malformed) {
    reader.push(JSON.stringify({ ...sample, words }) + '\n');
  }
  check('没有词框或对不上的行仍有行框', reader.lines.length === malformed.length + 1 && reader.lines.slice(1).every(l => !l.words && l.text === line?.text && l.box.join() === sample.box.join()));
  const zh = new LineReader();
  zh.push(json + '\n');
  check('听写、语数照片及英语课本沿用原格式', !zh.lines[0].words &&
    photoPromptFrom('{{格式}}', 'zh', { boxed: true, wordBoxes: true }) === FORMAT_BOXED &&
    photoPromptFrom('{{格式}}', 'en', { wordBoxes: true }) === FORMAT_EN && !FORMAT_EN_BOXED.includes('"words"'));
}

// ---- 看拼音写词语按格认:拼音照抄、写的照他写的;只给老师和找框,孩子端不要 ----
{
  const r = new LineReader();
  r.push([
    '{"cell": "Shī  qù", "wrote": "( 是去 )", "box": [100, 250, 280, 290]}',
    '{"cell": "zhǔ yào", "wrote": "", "box": [500, 250, 700, 290]}',
    '{"cell": "zhǔ yào", "wrote": "主要", "box": [500, 250, 700, 290]}',
    '{"cell": "12", "wrote": "十二", "box": [0, 0, 10, 10]}',
    '{"cell": "bì yǎn", "wrote": "闭眼"}',
  ].join('\n') + '\n');
  r.end();
  check('一格一行:拼音小写、空白并成一个;写的去掉括号和空白,空着就是 "";同一格只留第一个,不是拼音、没框的不要',
    JSON.stringify(r.cells) === '[{"py":"shī qù","wrote":"是去","box":[100,250,280,290]},{"py":"zhǔ yào","wrote":"","box":[500,250,700,290]}]', JSON.stringify(r.cells));
  check('照片板的格式里要了格,写明照他写的、不替他补;听写和英文的不要', FORMAT_BOXED.includes('{"cell": "zhǔ yào", "wrote": "主西"') && FORMAT_BOXED.includes('不要照拼音写出该填的词') && FORMAT_BOXED.includes('写错的照错的写,空着的括号、格子就空着') && !FORMAT.includes('"cell"') && !FORMAT_EN_BOXED.includes('"cell"'));
  check('只有格也算认出来了', (await recognizeWith(async (o) => { o.onDelta?.('{"cell": "lùn wén", "wrote": "", "box": [10, 10, 90, 40]}\n'); return { ok: true, text: '', ms: 1 }; }, { data: JPG, mime: 'image/jpeg' })).ok);
  check('孩子端拿不到格(拼音和他写的只给老师)', !('cells' in kidWords({ at: '', state: 'done', items: [], lesson: null, full: [], cells: r.cells })));
}

// ---- 全流程:检查作业里发照片 → 后台认 → 孩子端问得到;别的话题不认 ----
{
  const teacher = await startFakeTeacher();
  const { root } = await initWorkspace({ slug: 'words', name: '小字', dir: join(home, 'ws-words') });
  const cfgFile = join(root, 'cotutor.json');
  const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as { runtimes: unknown; tutors: Record<string, { runtime?: string }> };
  cfg.runtimes = { ...FAKE_RUNTIMES };
  for (const t of Object.values(cfg.tutors)) delete t.runtime;
  writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
  const now = new Date(2026, 10, 13, 19, 5);
  asked.length = 0;
  let look = fakeLook();
  const ctx = createContext(loadWorkspace(root), { now: () => now, look: o => look(o), env: { HOME: home, COTUTOR_BRAIN_ENDPOINT: teacher.baseURL } });
  const wait = async (tutor: string): Promise<void> => { for (let i = 0; i < 200 && ctx.runner.running(tutor); i++) await new Promise((r) => setTimeout(r, 25)); };
  const upload = async (tutor: string): Promise<string> => ((await route('POST', `/api/kid/conversations/${tutor}/photos`, ctx, { image: `data:image/jpeg;base64,${JPG.toString('base64')}` })).json as { path: string }).path;
  const words = async (path: string): Promise<{ status: number; json: import('../src/scenes/photo-words/store.ts').KidWords }> => route('GET', `/api/kid/photo-words?p=${encodeURIComponent(path)}`, ctx) as never;

  // 检查作业进门，再发照片
  const h = (await route('GET', '/api/kid/home', ctx)).json as { home: string | null };
  const first = await route('POST', '/api/kid/enter?tutor=chinese-tutor', ctx, { via: { home: h.home, button: 'check' } });
  await wait('chinese-tutor');
  const p1 = await upload('chinese-tutor');
  check('还没发给老师的照片:问得到,还没认(none)', (await words(p1)).status === 200 && (await words(p1)).json.state === 'none');
  const sent = await kidSend(ctx, 'chinese-tutor', { text: '', photos: [p1], thread: (first.json as { thread: string }).thread });
  await wait('chinese-tutor');
  await ctx.runner.flush();
  const got = await words(p1);
  check('检查作业里发的照片:后台认了,孩子端拿到带框的三项', sent.status === 202 && got.json.state === 'done' && got.json.items?.map((x) => x.text).join() === '变,海洋,晒' && got.json.lines?.length === 1, JSON.stringify({ first: first.json, sent: sent.json, got: got.json }));
  check('认的要求是检查作业 activity「认字收到什么」那段填好格式', asked.length === 1 && asked[0].includes('孩子会在照片上点它们') && asked[0].includes('一行一段 JSON') && asked[0].includes('"box": [左, 上, 右, 下]};不要拼音') && !asked[0].includes('{{格式}}'), asked[0]?.slice(0, 80));
  check('认出的落在照片旁边', existsSync(wordsFile(join(root, p1))));

  // 没有认字工具的 activity 也能收照片，后台不用认字。
  const p2 = await upload('math-tutor');
  const { writeChat, chatStart } = await import('./_chat.ts');
  writeChat(root, ['math-tutor']);
  await chatStart(ctx, 'math-tutor', { text: '看看这道题', photos: [p2] });
  await wait('math-tutor');
  await ctx.runner.flush();
  check('没有「认字收到什么」的话题里发照片:不认(不花这个钱)', asked.length === 1 && (await words(p2)).json.state === 'none');

  check('不是 captures/ 里的文件、越界的路径:404', (await words('cotutor.json')).status === 404 && (await words('../x.jpg')).status === 404 && (await words('captures/没有.jpg')).status === 404);

  // 英语作业本从交照片到孩子端取框走一次看图。词文来自行内原字，额外字段不交给孩子。
  const en = 'english-tutor';
  const calls: string[] = [];
  look = async o => {
    calls.push(o.prompt);
    const text = [
      { question: '1', section: 'D', box: [40, 50, 940, 170] },
      { full: '1. fan  can  fan', box: [60, 90, 860, 140], words: [[120, 90, 200, 125], [340, 93, 420, 130], [770, 104, 860, 140]], answer: '隐藏答案' },
      { text: 'fan', kind: 'read', box: [120, 90, 200, 125], say: '只给老师的念法' },
    ].map(x => JSON.stringify(x)).join('\n');
    o.onDelta?.(text);
    return { ok: true, text, ms: 5 };
  };
  const exercise = await upload(en);
  await kidSend(ctx, en, { text: '', via: { button: 'check' }, photos: [exercise] });
  await wait(en); await ctx.runner.flush();
  const saved = await readWords(join(root, exercise)), sentWords = (await words(exercise)).json;
  check('英语作业先收题框，同行重复词都落盘并传到舞台，题框和念法留在服务端',
    calls.length === 1 && calls[0].includes('"words"') && calls[0].indexOf('"question"') < calls[0].indexOf('"words"') &&
    saved?.questions?.[0].section === 'D' && JSON.stringify(saved.lines) === JSON.stringify(sentWords.lines) &&
    sentWords.lines[0]?.words?.map(w => w.box[0]).join() === '120,340,770' && !/答案|念法|questions/.test(JSON.stringify(sentWords)), JSON.stringify(sentWords));
  await kidSend(ctx, en, { text: '', via: { button: 'textbook' }, photos: [await upload(en)] });
  await wait(en); await ctx.runner.flush();
  check('英语书仍只要栏目和行框', calls.length === 2 && calls[1].endsWith(FORMAT_EN_BOXED));

  // 从真实交图入口送入上下两块不同颜色的照片。窗图用另一张，解码局部后核对它取自哪块原纸。
  const pixels = Buffer.alloc(100 * 150 * 4, 255);
  for (let y = 70; y < 150; y++) for (let x = 0; x < 100; x++) {
    const i = (y * 100 + x) * 4; pixels[i] = 16; pixels[i + 1] = 32;
  }
  const image = jpeg.encode({ width: 100, height: 150, data: pixels }, 92).data;
  const math = 'math-tutor';
  const photo = ((await route('POST', '/api/kid/conversations/math-tutor/photos', ctx, { image: 'data:image/jpeg;base64,' + image.toString('base64') })).json as { path: string }).path;
  const questions = [{ question: '1', box: [40, 100, 960, 420] }, { question: '2', box: [60, 520, 940, 850] }];
  let attempts = 0;
  look = async o => {
    const rows = attempts++ ? [{ full: '58+1=', box: [90, 140, 350, 180] }, { full: '写作68', box: [160, 650, 330, 720] }] : [{ full: '每日一练', box: [80, 10, 940, 50] }];
    const text = [...rows, ...questions].map(row => JSON.stringify(row)).join('\n');
    o.onDelta?.(text + '\n');
    return { ok: true, text, ms: 1 };
  };
  const entered = await kidSend(ctx, math, { text: '', via: { button: 'check' }, photos: [photo] });
  await wait(math); await ctx.runner.flush();
  const thread = String(entered.json.thread), date = String(entered.json.date);
  const run = (job: unknown): { prompt: string; boards?: string[] } => JSON.parse(readFileSync(join(root, 'conversations', math, `${date}.${job}.run.json`), 'utf8'));
  check('数学作业刚收到照片时不提示旧图', !run(entered.json.job).prompt.includes('本轮没有新照片'));
  await ctx.runner.boardEvent(math, date, { thread, base: '作业', k: 'shot', box: [0, 1000, 1000, 1340], image: 'data:image/jpeg;base64,' + JPG.toString('base64') });
  const answer = await kidSend(ctx, math, { thread, text: '第一张第二题，我写的数看清了吗？' });
  await wait(math);
  const sentRun = run(answer.json.job), boards = sentRun.boards ?? [];
  const detail = boards[1] ? jpeg.decode(readFileSync(join(root, boards[1]))) : null;
  check('数学作业补认、裁图和窗图到齐，仍说明纸面只到拍照时为止', attempts === 2 && sentRun.prompt.includes('写作68') && sentRun.prompt.includes('第1张第2题的原照片局部')
    && sentRun.prompt.includes('本轮没有新照片') && sentRun.prompt.includes('看不到拍照后在纸上做的修改')
    && boards.length === 2 && boards[0].endsWith('.shot.jpg') && detail?.width === 90 && detail.height < 60 && detail.data[2] > 235 && detail.data[0] < 40, JSON.stringify(boards));
  const again = await kidSend(ctx, math, { thread, text: '好' });
  await wait(math);
  const later = run(again.json.job);
  check('普通接话时不再附原图局部，补过的页文字也只交一次', !later.boards?.length && !later.prompt.includes('写作68') && attempts === 2);
  const finished = await kidSend(ctx, math, { thread, text: '第一张第二题我在纸上写完了。' });
  await wait(math);
  const oral = run(finished.json.job);
  check('口头报写完，即使能定位题目，也不拿旧裁图验收', oral.prompt.includes('本轮没有新照片') && !oral.boards?.length && !oral.prompt.includes('原照片局部'));
  await ctx.runner.boardEvent(math, date, { thread, base: '作业', k: 'stroke', pts: [[300, 1100], [330, 1120]] });
  await ctx.runner.boardEvent(math, date, { thread, base: '作业', k: 'shot', box: [0, 1000, 1000, 1340], image: 'data:image/jpeg;base64,' + JPG.toString('base64') });
  const submitted = await kidSend(ctx, math, { thread, text: '', action: 'submit' });
  await wait(math);
  const screen = run(submitted.json.job);
  check('在屏幕上落笔后按给老师看，仍附本轮窗图和新笔迹说明', screen.boards?.[0]?.endsWith('.shot.jpg') === true && screen.prompt.includes('屏幕上的笔迹') && screen.prompt.includes('在页上写画了 1 笔'));
  const { readIndex } = await import('../src/runtime/journal/store.ts');
  await (await ctx.runner.bookkeep(math, date, [thread], { tidy: false })).done;
  const booked = (await readIndex(ctx.ws, math, date)).messages.find(m => m.bookkeep?.thread === thread);
  check('未打分的数学作业记账也提醒分清口答和纸面，不从旧图推断习惯', Boolean(booked?.text.includes('分清口答和纸面') && booked.text.includes('旧照片看不到后来的修改')));
  await teacher.close();
}

done();
