/** 进门从今天的索引和板日志找回同一册。用临时家、假老师和可调的时钟走进门、回话和家长设置。 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';

const home = mkdtempSync(join(tmpdir(), 'cotutor-resume-'));
process.env.HOME = home;
const fake = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = fake.baseURL;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { parentHomeRoute } = await import('../src/app/http/parent-home.ts');
const { readIndex, writeIndex, readRunFile } = await import('../src/runtime/journal/store.ts');
const { appendBoard } = await import('../src/runtime/journal/board-log.ts');
const { root } = await initWorkspace({ slug: 'test', dir: join(home, 'ws') });
const file = join(root, 'cotutor.json');
const cfg = JSON.parse(readFileSync(file, 'utf8'));
cfg.runtimes = FAKE_RUNTIMES;
for (const tutor of Object.keys(cfg.tutors)) delete cfg.tutors[tutor].runtime;
writeFileSync(file, JSON.stringify(cfg));
let now = new Date(2026, 10, 28, 10);
const ctx = createContext(loadWorkspace(root), { now: () => now });
const tutor = 'english-tutor';
const enter = (name: string, params: Record<string, string> = {}) => ctx.runner.enter(tutor, { from: 'kid', text: name, activity: { name, params } });
const say = async (thread: string, photos?: string[]) => {
  const run = await ctx.runner.send(tutor, { from: 'kid', text: '这一题怎么做', thread, photos });
  await run.done;
  return (await readRunFile(ctx.ws, tutor, run.date, run.job))!.prompt;
};
try {
  check('旧配置默认两小时', ctx.ws.config.kid.resumeHours === 2);
  const settings = '/api/parent/settings';
  const update = (hours: number) => parentHomeRoute('PATCH', settings, ctx, { kid: { resumeHours: hours } });
  check('家长能设小数,拒绝零', (await update(0))?.status === 400 && (await update(0.1))?.status === 200 && ctx.ws.config.kid.resumeHours === 0.1);
  const one = await enter('检查作业', { 甲: '1', 乙: '2' });
  await say(one.thread);
  const other = await enter('检查作业', { 甲: '1' });
  check('换参数新开', other.thread !== one.thread);
  await say(other.thread);
  now.setMinutes(12);
  await appendBoard(ctx.ws, tutor, one.date, one.thread, { at: now.toISOString(), k: 'ink', base: '作业' });
  now.setMinutes(15);
  const back = await enter('检查作业', { 乙: '2', 甲: '1' });
  check('板上写过、换过册、参数乱序仍续上', back.resumed && back.thread === one.thread);
  check('回来只告诉脑一次', (await say(back.thread)).includes('孩子离开了 3 分钟，刚回来') && !(await say(back.thread)).includes('刚回来'));
  now.setMinutes(22);
  check('超过家长设的空闲新开', (await enter('检查作业', { 甲: '1', 乙: '2' })).thread !== one.thread);
  const lecture = await enter('小课堂');
  await say(lecture.thread);
  check('小课堂每次新开', (await enter('小课堂')).thread !== lecture.thread);
  const book = await enter('课本');
  const upload = async () => {
    const image = 'data:image/jpeg;base64,' + Buffer.from('ffd8ffc00011080300024003012200021101031101ffd9', 'hex').toString('base64');
    const r = await route('POST', '/api/kid/conversations/' + tutor + '/photos', ctx, { image });
    return (r.json as { path: string }).path;
  };
  const originals: string[] = [];
  for (let i = 0; i < 5; i++) originals.push(await upload());
  await say(book.thread, originals);
  const points = [[100, 350], [130, 410]];
  await ctx.runner.boardEvent(tutor, book.date, { thread: book.thread, base: '作业', k: 'stroke', pts: points });
  await ctx.runner.boardEvent(tutor, book.date, { thread: book.thread, base: '作业', k: 'view', box: [30, 300, 900, 890] });
  const lesson = async (refresh = false) => {
    const url = '/api/kid/lesson?' + new URLSearchParams({ tutor, date: book.date, thread: book.thread });
    return ((await route('GET', url + (refresh ? '&resume=1' : ''), ctx)).json as { lesson: import('../src/schema/index.ts').Lesson }).lesson;
  };
  const pages = (l: Awaited<ReturnType<typeof lesson>>) => l.pages.flatMap(p => p.kind === 'photo' ? p.photos.map(ph => ph.src) : []);
  const saved = await lesson();
  const oral = await enter('口语课');
  const sixth = await upload();
  await say(oral.thread, [sixth]);
  check('回看原话题仍是当时的五张', pages(await lesson()).join() === originals.join());
  const oralBack = await enter('口语课');
  check('共用英语书，各自续回自己的话题', oralBack.resumed && oralBack.thread === oral.thread && oral.thread !== book.thread && (await enter('课本')).thread === book.thread);
  const resumed = await lesson();
  check('续课补入第六张，原阅读位置、老师的记号和孩子的笔都保留', pages(resumed).join() === [...originals, sixth].join()
    && JSON.stringify(saved.view) === JSON.stringify(resumed.view) && JSON.stringify(saved.look) === JSON.stringify(resumed.look)
    && JSON.stringify(resumed.pages[0].kid.ink.at(-1)) === JSON.stringify(points) && JSON.stringify(saved.pages[0].teacher) === JSON.stringify(resumed.pages[0].teacher));
  const seventh = await upload();
  await say(oral.thread, [seventh]);
  const refreshed = await Promise.all([lesson(true), lesson(true)]);
  check('两台设备刷新也能补页，重复恢复不会多铺一次', refreshed.every(l => pages(l).join() === [...originals, sixth, seventh].join()));
  const idx = await readIndex(ctx.ws, tutor, oral.date);
  const changed = { ...idx, sessions: { ...idx.sessions, [oral.thread]: { ...idx.sessions[oral.thread], runtime: '以前的运行时' } } };
  await writeIndex(ctx.ws, changed);
  check('换过运行时新开', !(await enter('口语课')).resumed);
  await writeIndex(ctx.ws, { ...idx, booked: { [oral.thread]: '记过' } });
  check('记过账新开', (await enter('口语课')).thread !== oral.thread);
  now = new Date(2026, 10, 28, 23, 59);
  const late = await enter('检查作业');
  await say(late.thread);
  now = new Date(2026, 10, 29, 0, 1);
  const early = await enter('检查作业');
  check('隔两分钟跨了日期也新开', !early.resumed && early.date !== late.date);
} finally {
  await ctx.runner.flush();
  await fake.close();
  rmSync(home, { recursive: true, force: true });
}
done();
