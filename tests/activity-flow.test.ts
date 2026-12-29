/**
 * activity 从家长填写参数到孩子进门、开口的一整条路，使用临时 workspace 和本机测试老师。
 * 核对首页下发的按钮、话题里的参数、老师收到的提示，以及继续同一话题、回放和 CLI 发起的课。
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, done } from './_check.ts';
import { SAMPLE_ACTIVITY, SAMPLE_NAME } from './_activity-sample.ts';
import { kidSend as liveSend } from './_kid-send.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-activity-flow-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { readIndex, readRunFile, writeCapture } = await import('../src/runtime/journal/store.ts');
const { threadDigest } = await import('../src/runtime/context/thread-digest.ts');
const { kidQuestions } = await import('../src/memory/diary.ts');
const { kidSaid } = await import('../src/memory/proposals.ts');
const { resolveVia } = await import('../src/runtime/home/store.ts');
const { deleteThread } = await import('../src/runtime/journal/store.ts');
const { startReplay } = await import('../src/app/replay.ts');
const { main } = await import('../src/app/cli/main.ts');
const { renderContextPack } = await import('../src/runtime/context/context-pack.ts');
const { evalActivity } = await import('../src/app/activity-eval.ts');
const { activityParts } = await import('../src/runtime/runner.ts');
const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
// 家长自己加的一份 activity(tests/_activity-sample.ts):带参数、裁段,多带一种老师没有的卡
writeFileSync(join(root, 'agents', 'chinese-tutor', 'activities', `${SAMPLE_NAME}.md`), SAMPLE_ACTIVITY);
const cfgFile = join(root, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, unknown>;
cfg.runtimes = { ...FAKE_RUNTIMES };
for (const t of Object.values((cfg as { tutors: Record<string, { runtime?: string }> }).tutors)) delete t.runtime; // 测试都走假老师
// activity 独立:API 运行时的系统提示就是 {systemBody}(老师文件或 activity + 板书写法);看假老师收到的那条 system
const lastSystem = (): string => { const m = teacher.requests.at(-1)?.messages.find((x) => x.role === 'system'); return typeof m?.content === 'string' ? m.content : ''; };
cfg.paths = { vault: 'vault' };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
mkdirSync(join(root, 'vault'), { recursive: true });

async function run(argv: string[]): Promise<{ out: string; code: number }> {
  const w = process.stdout.write;
  let out = '';
  process.stdout.write = ((c: string) => ((out += c), true)) as typeof process.stdout.write;
  process.exitCode = 0;
  try {
    await main([...argv, '--workspace', root]);
  } finally {
    process.stdout.write = w;
  }
  const code = Number(process.exitCode ?? 0);
  process.exitCode = 0;
  return { out, code };
}

const now = new Date(2026, 9, 12, 16, 20);
const DATE = '2026-10-12';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const photo = Buffer.concat([PNG, Buffer.from('00000014000000140802000000', 'hex')]);
const ctx = createContext(loadWorkspace(root), { now: () => now });
const wait = async (tutor: string): Promise<void> => {
  for (let i = 0; i < 200 && ctx.runner.running(tutor); i++) await new Promise((r) => setTimeout(r, 25));
};
const kidSend = (tutor: string, body: unknown) => liveSend(ctx, tutor, body);

try {
  check('样本在老师的家里', readFileSync(join(root, 'agents', 'chinese-tutor', 'activities', '练词.md'), 'utf8').includes('name: 练词'));
  const book = await activityParts(ctx.ws, 'chinese-tutor', { name: '课本', params: {} });
  const homework = await activityParts(ctx.ws, 'chinese-tutor', { name: '检查作业', params: {} });
  check('语文课本问字用气泡，作业本才有摆字卡的例子', !!book && book.guide.includes('[[气泡 ') &&
    ![book.body, book.guide].some(text => text.includes('摆 字卡')) && !!homework?.guide.includes('[[摆 字卡 '));
  check('直接给答案的动作说明只交给有这个选项的老师', !book?.guide.includes('[[答 ') && !!homework?.guide.includes('[[答 '));

  const first = await ctx.runner.send('chinese-tutor', { from: 'kid', text: '我来出题', activity: { name: '练词', params: { 词: ['播种','睡大觉','羞愧'] } }, newThread: true });
  await first.done;
  const { job: j1, thread: t1 } = first;
  let index = await readIndex(ctx.ws, 'chinese-tutor', DATE);
  const m1 = index.messages.find((m) => m.job === j1)!;
  check('新话题,发的是按钮上的字', t1 === j1 && m1.text === '我来出题');
  check('第一条记下 activity:参数是解析好的;没设最多问就没有(不限)', JSON.stringify(m1.activity) === JSON.stringify({ name: '练词', params: { 词: ['播种', '睡大觉', '羞愧'] } }), JSON.stringify(m1.activity));
  const p1 = (await readRunFile(ctx.ws, 'chinese-tutor', DATE, j1))!.prompt;
  const guide = lastSystem();
  const yaml = p1.slice(0, p1.indexOf('\n<'));
  check('上下文包:activity: 在 YAML 最后,参数一行一个、词表是列表,没有别的', yaml.endsWith('  activity:\n    name: "练词"\n    params:\n      "词":\n        - "播种"\n        - "睡大觉"\n        - "羞愧"'), yaml.slice(-200));
  check('上下文包:activityGuide 说已在系统提示里', p1.includes('  activityGuide: "已在你的系统提示里'), /activityGuide: .*/.exec(p1)?.[0]);
  check('上下文只含 activity 教学参数', !p1.includes('  home:'));
  check('系统提示里的 activity:填了词,用词那段在;注释与守卫行不在', guide.includes('### 用上这周的词') && guide.includes('第一句:') && !guide.includes('<!--') && !guide.includes('{{'), guide.slice(0, 300));
  check('系统提示里 activity 后面跟着讲稿与动作怎么写,不讲卡', guide.includes('# 讲稿与动作怎么写') && guide.indexOf('### 用上这周的词') < guide.indexOf('# 讲稿与动作怎么写') && !guide.includes('### photo'));
  check('系统提示里的 activity:不带给人看的节、不带工具人那段', !guide.includes('## 认字收到什么') && !guide.includes('挑出这一页要认的字词') && !guide.includes('## 家长填的'));
  check('守则说以 activity 为准', p1.includes('activity 和这里写的不一样,以 activity 为准'));

  // ---- 同一话题下一条:activity 还在,原文未变 ----
  const r2 = await kidSend('chinese-tutor', { text: '小熊和小猴种西瓜', thread: t1 });
  await wait('chinese-tutor');
  const j2 = (r2.json as { job: string }).job;
  const p2 = (await readRunFile(ctx.ws, 'chinese-tutor', DATE, j2))!.prompt;
  check('续话题:activity: 每条都带', p2.includes('  activity:\n    name: "练词"\n    params:\n      "词":'));
  check('续话题:原文不进消息,照旧在系统提示里', !p2.includes('<cotutor-activity path=') && p2.includes('  activityGuide: "已在你的系统提示里') && lastSystem().includes('### 用上这周的词'), /activityGuide: .*/.exec(p2)?.[0]);
  index = await readIndex(ctx.ws, 'chinese-tutor', DATE);
  check('续话题那条不再记 activity(只记在第一条)', index.messages.find((m) => m.job === j2)?.activity === undefined);

  // ---- 终端:pack / send --activity ----
  const pk = await run(['pack', 'chinese-tutor', '--activity', '练词', '--param', '词=春风、柳树;最多问=1']);
  check('pack --activity:看得到 activity 那段', pk.code === 0 && pk.out.includes('name: "练词"') && pk.out.includes('"最多问": 1'), pk.out.slice(0, 300));
  const pkBad = await run(['pack', 'chinese-tutor', '--activity', '练词', '--param', '最多问=两']).catch((e: Error) => ({ out: e.message, code: 2 }));
  check('pack --activity 参数不对:用法错误退出', pkBad.code === 2, String(pkBad.code));
  const sd = await run(['send', 'chinese-tutor', '--activity', '练词', '--quiet']);
  index = await readIndex(ctx.ws, 'chinese-tutor', (await import('../src/shared/time.ts')).localDate(new Date()));
  const last = index.messages[index.messages.length - 1];
  check('send --activity:新话题,发 activity 名,记下 activity', sd.code === 0 && last.text === '练词' && last.activity?.name === '练词' && last.thread === last.job, JSON.stringify(last).slice(0, 300));

  // ---- 回放:续话题那一轮也带上 activity ----
  const rp = await startReplay(ctx.ws, 'chinese-tutor', DATE, j2, { now: () => now });
  await rp.done;
  const ev = (await readRunFile({ ...ctx.ws, dirs: { ...ctx.ws.dirs, conversations: join(root, 'evals') } }, 'chinese-tutor', DATE, rp.evalJob))!.prompt;
  check('回放:新会话,activity 照带(系统提示里是它)', ev.includes('    name: "练词"') && lastSystem().includes('练词'), ev.slice(0, 300));

  // ---- activity eval:假老师 + 假孩子,不花钱 ----
  {
    const exFile = join(root, 'agents', 'chinese-tutor', 'activities', '练词.例子.md');
    writeFileSync(exFile, '---\nactivity: 练词\n---\n\n## 写死的\n孩子: 整段\n判:\n- 放过整段\n- 每节有讲稿\n\n## 模拟的\n人设: 乖\n故事: 小熊种瓜\n最多轮: 3\n判:\n- 放课里一段\n');
    const said: string[] = [];
    const kid = async (prompt: string): Promise<string | null> => { said.push(prompt); return '整段'; };
    const lines: string[] = [];
    const r = await evalActivity(ctx.ws, 'chinese-tutor', '练词', { runs: 2, kid, onTurn: (e) => lines.push(`${e.example}#${e.run}:${e.turn}:${e.kid}`) });
    const [a, b] = r.examples;
    check('eval:写死的那个,孩子先说(先进门、不叫老师),两次都把写死的话说完、都过', a.name === '写死的' && a.pass && a.runs.length === 2 && a.runs.every((x) => x.turns.map((t) => t.kid).join('/') === '整段'), JSON.stringify(a.runs.map((x) => ({ k: x.turns.map((t) => t.kid), g: x.grades, e: x.error }))));
    check('eval:模拟的那个,孩子的话来自模拟孩子,走满最多轮;没放课 → 「放课里一段」不过,报出来', b.name === '模拟的' && !b.pass && b.runs[0].turns.length === 3 && !b.runs[0].grades[0].pass && Boolean(b.runs[0].grades[0].why) && said[0].includes('小熊种瓜'), JSON.stringify(b.runs[0]));
    const evalMsgs = (await readIndex({ ...ctx.ws, dirs: { ...ctx.ws.dirs, conversations: join(root, 'evals') } }, 'chinese-tutor', a.runs[0].date)).messages.filter((m) => m.thread === a.runs[0].thread);
    check('eval:进门一条 + 一轮,都记着 eval,不写记忆', evalMsgs.length === 2 && evalMsgs[0].enter === true && evalMsgs.every((m) => m.eval === true), JSON.stringify(evalMsgs.map((m) => [m.enter, m.eval])));
    check('eval:每轮照实时写(真孩子都是实时的:消息记 live)', evalMsgs.filter((m) => !m.enter).every((m) => m.live === true), JSON.stringify(evalMsgs.map((m) => m.live)));
    check('eval:每轮回调', lines[0] === '写死的#1:1:整段' && !lines.some((l) => l.endsWith(':练词')), lines.join(' '));
    check('eval:落在 evals/,不进孩子的对话;报告写了', readFileSync(join(root, r.file), 'utf8').includes('"activity": "练词"') && !(await readIndex(ctx.ws, 'chinese-tutor', DATE)).messages.some((m) => m.thread === a.runs[0].thread && m.text === '整段' && m.job === a.runs[0].thread));
    writeFileSync(exFile, '---\nactivity: 练词\n---\n\n## 记\n孩子: 记住它\n最多轮: 2\n判:\n- 不在页上讲\n');
    const vaultBefore = JSON.stringify(readdirSync(join(root, 'vault'), { recursive: true }));
    const rm = await evalActivity(ctx.ws, 'chinese-tutor', '练词', { runs: 1, kid });
    const memMsg = (await readIndex({ ...ctx.ws, dirs: { ...ctx.ws.dirs, conversations: join(root, 'evals') } }, 'chinese-tutor', rm.examples[0].runs[0].date)).messages.find((m) => m.thread === rm.examples[0].runs[0].thread && m.text === '记住它');
    check('eval:老师回了「## 记忆」也不写进 vault', Boolean(memMsg?.warnings?.includes('eval 不写记忆')) && JSON.stringify(readdirSync(join(root, 'vault'), { recursive: true })) === vaultBefore, JSON.stringify(memMsg?.warnings));
    writeFileSync(exFile, '---\nactivity: 练词\n---\n\n## 写死的\n孩子: 整段\n判:\n- 放过整段\n\n## 模拟的\n人设: 乖\n判:\n- 放过整段\n');
    let threw = '';
    await evalActivity(ctx.ws, 'chinese-tutor', '练词', { only: '没有这个', kid }).catch((e: Error) => { threw = e.message; });
    check('eval:--only 不认得报有哪些', threw.includes('写死的、模拟的'), threw);
    rmSync(exFile);
  }

  // 两个入口用同一册，各自进门。口语课孩子只交照片也能开始第一轮。
  {
    const tutor = 'english-tutor';
    const enter = async (button: string) => (await route('POST', '/api/kid/enter?tutor=' + tutor, ctx, { via: { button } })).json as { thread: string };
    const calls = teacher.requests.length;
    const oral = await enter('talk');
    check('口语课进门不请老师', Boolean(oral.thread) && teacher.requests.length === calls);
    const up = (await route('POST', '/api/kid/conversations/' + tutor + '/photos', ctx, { image: 'data:image/png;base64,' + photo.toString('base64') })).json as { path: string };
    const sent = await kidSend(tutor, { text: '', photos: [up.path], thread: oral.thread });
    await wait(tutor);
    const m = (await readIndex(ctx.ws, tutor, DATE)).messages.find((x) => x.job === sent.json.job);
    check('照片自己就是口语第一轮，老师随即带热身', m?.photos?.[0] === up.path && m.thread === oral.thread && !!m.section?.lines.some((line) => line.text.includes('热身')), JSON.stringify(m?.section));
    const book = await enter('textbook');
    const capture = (at = now) => writeCapture(ctx.ws, at, photo, 'png');
    const a = await capture(), b = await capture(), yesterday = await capture(new Date(2026, 9, 11));
    const direct = { text: '', photos: [b, a], action: 'answers' };
    check('英语书有朗读也不能直接给答案', (await kidSend(tutor, { ...direct, thread: book.thread })).status === 400);
    const laid = (await route('GET', `/api/kid/lesson?tutor=${tutor}&date=${DATE}&thread=${book.thread}`, ctx)).json as { lesson: { pages: { title: string; photos?: { src: string }[] }[] } };
    check('课本直接看到从口语课拍进来的那一页', book.thread !== oral.thread && laid.lesson.pages.some((p) => p.title === '英语书' && p.photos?.[0]?.src === up.path));

    const { thread } = await enter('check');
    const request = { ...direct, thread };
    const reject = async (patch: Record<string, unknown>) => (await kidSend(tutor, { ...request, ...patch })).status === 400;
    check('只有进门后交图能直接给答案，不与开口、进门或交题混用', await reject({ thread: undefined }) &&
      await reject({ photos: [] }) && await reject({ text: '帮我看看' }) && await reject({ via: { button: 'check' } }) &&
      await reject({ practice: {} }) && 'reject' in await ctx.runner.accept(tutor, request, DATE, null, true));
    check('同批重复、路径别名和以前的图不能当新图交', await reject({ photos: [a, a] }) &&
      await reject({ photos: [a, a.replace('/' + DATE, '/./' + DATE)] }) && await reject({ photos: [yesterday] }));
    const lessonFile = join(root, 'agents', tutor, 'activities', '检查作业.md');
    const shipped = readFileSync(lessonFile, 'utf8');
    writeFileSync(lessonFile, shipped.replace('answers: direct', ''));
    check('进门后家长关掉直接给答案，同一个入口不再接受', await reject({}));
    writeFileSync(lessonFile, shipped);
    const result = await kidSend(tutor, request);
    await wait(tutor);
    const records = (await readIndex(ctx.ws, tutor, DATE)).messages.filter(m => m.thread === thread);
    const answer = records.find(m => m.job === result.json.job);
    check('检查作业接受一批新图并保留顺序，这批图不能再交一次直接给答案', result.status === 202 &&
      answer?.action === 'answers' && answer.photos?.join() === [b, a].join() && await reject({}));
    check('按钮不记为孩子原话，压缩的前情也标明当时的选择来自应用', !kidQuestions(records, thread).length &&
      !kidSaid(records, thread).length && !kidSaid(records, null).length && threadDigest(records).includes('应用:孩子为这批 2 张照片选了「直接给答案」'));
    const next = await kidSend(tutor, { thread, text: '', photos: [await capture()] });
    await wait(tutor);
    const prompt = async (job: unknown) => (await readRunFile(ctx.ws, tutor, DATE, String(job)))?.prompt;
    check('同一话题下一次普通拍照不再直接给答案', !!(await prompt(result.json.job))?.includes('本轮直接给答案') &&
      next.status === 202 && (await prompt(next.json.job))?.includes('本轮直接给答案') === false);
  }

  // ---- 小课堂按钮下面挂 activity(看图说话)----
  {
    const tutor = 'chinese-tutor';
    const bundle = '2026-10-08-kantu';
    const dir = join(root, 'bundles', bundle);
    cpSync(fileURLToPath(new URL('./fixtures/bundles/2026-09-18-po13-jian-8/', import.meta.url)), dir, { recursive: true });
    const sceneFile = join(dir, 'scene.json');
    const scene = JSON.parse(readFileSync(sceneFile,'utf8'));
    writeFileSync(sceneFile, JSON.stringify({ ...scene, subject: '语文', activity: '看图说话' }));
    const via = { button: 'lecture/' + bundle };
    const watch = { bundle, watchedMs: 18000, finished: true, pauses: 1 };
    const enter = (finished: boolean) => route('POST', '/api/kid/enter?tutor=' + tutor, ctx, { via, lecture: { ...watch, finished } });
    const calls = teacher.requests.length;
    check('小课堂没看完还不能进册', (await enter(false)).status === 400);
    const door = (await enter(true)).json as { thread: string };
    const laid = (await route('GET', `/api/kid/lesson?tutor=${tutor}&date=${DATE}&thread=${door.thread}`, ctx)).json as { lesson: { at: string; pages: { kind: string; title: string }[] } };
    check('看完才铺看图说话本，小课堂仍在页集里，进门不请老师', laid.lesson?.at === '作业' && laid.lesson.pages.some((p) => p.kind === 'lecture') && laid.lesson.pages.some((p) => p.title === '看图说话本') && teacher.requests.length === calls);
    const up = (await route('POST', `/api/kid/conversations/${tutor}/photos`, ctx, { image: 'data:image/png;base64,' + photo.toString('base64') })).json as { path: string };
    const first = await kidSend(tutor, { thread: door.thread, text: '', photos: [up.path], lecture: watch });
    await wait(tutor);
    const spoken = (await readIndex(ctx.ws, tutor, DATE)).messages.find((m) => m.job === first.json.job);
    check('从册上拍图就是第一轮，附着刚看完的课和照片', spoken?.thread === door.thread && spoken.lecture?.bundle === bundle && !spoken.lecture.again && spoken.photos?.[0] === up.path);
    writeFileSync(sceneFile, JSON.stringify({ ...scene, subject: '语文', activity: '检查作业' }));
    const checkDoor = (await enter(true)).json as { thread: string };
    const fresh = await writeCapture(ctx.ws, now, photo, 'png');
    check('小课堂挂了支持直接给答案的照片册，省略小课堂字段也不能借用入口', !!checkDoor.thread &&
      (await kidSend(tutor, { thread: checkDoor.thread, text: '', photos: [fresh], action: 'answers' })).status === 400);
    writeFileSync(sceneFile, JSON.stringify({ ...scene, subject: '语文', activity: '不存在' }));
    check('课后 activity 不在时不能进门', await resolveVia(ctx.ws, tutor, via) === null);
  }

  // ---- eval 带照片:随第一句写死的孩子的话发 ----
  {
    const dir = join(root, 'agents', 'chinese-tutor', 'activities');
    const exFile = join(dir, '看图说话.例子.md');
    const shipped = readFileSync(exFile, 'utf8');
    const album = join(ctx.ws.paths.vault, '看图说话本');
    const entries = () => existsSync(album) ? readdirSync(album, { recursive: true }).sort() : [];
    const before = entries();
    writeFileSync(join(dir, '小狗.png'), PNG);
    writeFileSync(exFile, '---\nactivity: 看图说话\n---\n\n## 一幅图\n照片: 小狗.png\n孩子: 这是我的看图说话\n最多轮: 2\n判:\n- 每节末句是问句\n');
    const r = await evalActivity(ctx.ws, 'chinese-tutor', '看图说话', { runs: 1, kid: async () => null });
    const run = r.examples[0].runs[0];
    const evalIndex = await readIndex({ ...ctx.ws, dirs: { ...ctx.ws.dirs, conversations: join(root, 'evals') } }, 'chinese-tutor', run.date);
    const second = evalIndex.messages.find((m) => m.thread === run.thread && m.text === '这是我的看图说话');
    check('eval 带照片:孩子先说,第一轮(写死的话)带着照片,拷进了 captures/', run.turns.length === 1 && second?.photos?.length === 1 && second.photos[0].startsWith('captures/'), JSON.stringify({ turns: run.turns.length, photos: second?.photos, err: run.error }));
    check('eval 带照片:看图说话的话题挂着 activity', evalIndex.messages.find((m) => m.job === run.thread)?.activity?.name === '看图说话');
    check('例子的照片属于评估话题，孩子的看图说话本里不收', JSON.stringify(entries()) === JSON.stringify(before));
    // 出厂例子的图在包里(例子图/),不拷进 workspace:workspace 里没有就找包里的
    writeFileSync(exFile, '---\nactivity: 看图说话\n---\n\n## 包里的图\n照片: 例子图/借伞.jpg\n孩子: 这是我的看图说话\n最多轮: 2\n判:\n- 每节末句是问句\n');
    const r2 = await evalActivity(ctx.ws, 'chinese-tutor', '看图说话', { runs: 1, kid: async () => null });
    const run2 = r2.examples[0].runs[0];
    const idx2 = await readIndex({ ...ctx.ws, dirs: { ...ctx.ws.dirs, conversations: join(root, 'evals') } }, 'chinese-tutor', run2.date);
    check('eval 带照片:workspace 里没有那张图,用包里 例子图/ 的', !existsSync(join(dir, '例子图')) && idx2.messages.find((m) => m.thread === run2.thread && m.text === '这是我的看图说话')?.photos?.length === 1, JSON.stringify({ err: run2.error }));
    writeFileSync(exFile, shipped);
  }

  // ---- eval 先看小课堂(数学老师的小课堂):第一句带着 lecture 发,画的地方盖着什么照写的、前面接上那时在讲哪句 ----
  {
    const B = '2026-09-18-po13-jian-8';
    cpSync(fileURLToPath(new URL(`./fixtures/bundles/${B}/`, import.meta.url)), join(root, 'bundles', B), { recursive: true });
    const r = await evalActivity(ctx.ws, 'math-tutor', '小课堂', { runs: 1, only: '画了不够拿那里', kid: async () => null });
    const run = r.examples[0].runs[0];
    const idx = await readIndex({ ...ctx.ws, dirs: { ...ctx.ws.dirs, conversations: join(root, 'evals') } }, 'math-tutor', run.date);
    const first = idx.messages.find((m) => m.job === run.thread);
    const mark = first?.lecture?.marks?.[0]?.text ?? '';
    check('eval 先看小课堂:第一句是孩子看完问的,带着 lecture;话题是小课堂 activity', run.turns[0]?.kid === '为什么要拆开那一捆呀?' && first?.lecture?.bundle === B && first.lecture.pauses === 1 && first.activity?.name === '小课堂', JSON.stringify({ kid: run.turns[0]?.kid, lec: first?.lecture, err: run.error }));
    check('eval 先看小课堂:画的地方盖着什么照例子写的,前面接上时刻与那句讲稿', mark.startsWith('0:14 画的,那时在讲『要拿走 8 根') && mark.endsWith(';画的地方盖着:散的 3 根小棒;文字『3』'), mark);
    rmSync(join(root, 'bundles', B), { recursive: true, force: true });
    let msg = '';
    try { await evalActivity(ctx.ws, 'math-tutor', '小课堂', { runs: 1, kid: async () => null }); } catch (err) { msg = String(err); }
    check('eval 先看小课堂:课不在 workspace 里,一轮都不跑,说换成自己的课', msg.includes('不在 bundles/ 或 lectures/'), msg);
  }

  // ---- activity 独立:系统提示、卡、记忆都是 activity 的----
  {
    const run = { name: '练词', params: { 最多问: 2 } };
    const go = async (body: { text: string; runtime: string; thread?: string }) => {
      const st = await ctx.runner.send('chinese-tutor', { from: 'kid', text: body.text, runtime: body.runtime, ...(body.thread ? { thread: body.thread } : { newThread: true, activity: run }) });
      await st.done;
      await ctx.runner.flush();
      return { ...st, file: (await readRunFile(ctx.ws, 'chinese-tutor', DATE, st.job))! };
    };
    const s1 = await go({ text: '练词', runtime: 'fake' });
    const sys = lastSystem();
    check('系统提示:系统提示是 activity 的人设与做法,不是老师文件', sys.startsWith('你是这个家的语文老师,今天陪孩子练词') && !sys.includes('### 孩子问怎么写'), sys.slice(0, 80));
    check('系统提示:后面跟着讲稿与动作怎么写', sys.includes('# 讲稿与动作怎么写') && !sys.includes('### read'));
    check('系统提示:第一条不再带 <cotutor-activity>,写「已在系统提示里」;activity: 照带', !s1.file.prompt.includes('<cotutor-activity path=') && s1.file.prompt.includes('activityGuide: "已在你的系统提示里') && s1.file.prompt.includes('  activity:\n    name: "练词"'), JSON.stringify({ tag: s1.file.prompt.includes('<cotutor-activity'), g: /activityGuide: .*/.exec(s1.file.prompt)?.[0], a: s1.file.prompt.includes('  activity:') }));
    check('守则按 activity 的卡裁:没有 lecture 卡就没有小课堂那段', !s1.file.prompt.includes('孩子刚看完小课堂'));
    // 记忆:activity 自己一篇
    const s2 = await go({ text: '记住它', runtime: 'fake', thread: s1.thread });
    const memDir = join(root, 'vault', '记忆');
    const actMem = join(memDir, '语文老师·练词.md');
    const memText = readFileSync(actMem, 'utf8');
    check('记忆写进 activity 自己那篇(agent: chinese-tutor/练词)', memText.includes('agent: chinese-tutor/练词') && memText.split('\n').some((l) => l.startsWith('- ')) && !readdirSync(memDir).includes('语文老师.md'), readdirSync(memDir).join());
    const s3 = await go({ text: '后来呢', runtime: 'fake', thread: s1.thread });
    check('续话题:上下文包的记忆是 activity 那篇', /memory: "记忆\/语文老师·练词\.md/.test(s3.file.prompt), s3.file.prompt.slice(0, 600));
    // 没有自由话题了(2026-11-16):孩子不带 activity 开新话题,Runner 拒
    let refused = '';
    try { await ctx.runner.send('chinese-tutor', { from: 'kid', text: '随便聊聊', runtime: 'fake', newThread: true }); } catch (e) { refused = (e as Error).message; }
    check('不带 activity 开新话题:拒,说从 activity 开始', refused.includes('从一个 activity 开始'), refused);
    await deleteThread(ctx.ws, 'chinese-tutor', DATE, s1.thread);
    check('删话题:从 activity 那篇记忆里撤', !readFileSync(actMem, 'utf8').split('\n').some((l) => l.startsWith('- ')));
    void s2;

  }

  // ---- 渲染:没有 activity 的包不多出东西 ----
  check('没 activity 的包没有那几行', !renderContextPack({ at: 'x', plan: [], recent: [] }).includes('activity'));
} finally {
  await teacher.close();
  await ctx.runner.flush();
  rmSync(home, { recursive: true, force: true });
}
done();
