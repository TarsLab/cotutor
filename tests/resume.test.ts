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
const { createContext } = await import('../src/app/http/app.ts');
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
const say = async (thread: string) => {
  const run = await ctx.runner.send(tutor, { from: 'kid', text: '这一题怎么做', thread });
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
  for (const name of ['预习', '复习', '小课堂']) {
    const a = await enter(name);
    await say(a.thread);
    check(name + '每次新开', (await enter(name)).thread !== a.thread);
  }
  const oral = await enter('口语课');
  await say(oral.thread);
  const oralBack = await enter('口语课');
  const cue = await ctx.runner.accept(tutor, { thread: oralBack.thread, text: '', opening: true }, oral.date);
  check('口语课续上用回来的提示叫老师', oralBack.resumed && oralBack.thread === oral.thread && 'input' in cue && cue.input.text === '回来了');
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
