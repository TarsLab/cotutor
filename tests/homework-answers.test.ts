/**
 * 作业本「直接给答案」从拍照到手动切回普通检查。用假老师验证按本批张号落笔，故意在同一句里夹带请说和记忆，
 * 确认不会让孩子被动跟读，也不把示范写成孩子的表现。认图和模型都不连外网。
 */
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { check, done } from './_check.ts';
import { kidSend } from './_kid-send.ts';
import { writeKeys } from './_keys.ts';
import { startFakeChat } from './_fake-bailian-chat.ts';
import { FAKE_RUNTIMES } from './_fake-teacher.ts';
import { actParts, readMark } from '../src/board/acts.ts';
import { parseBoard } from '../src/board/parse.ts';
import { fitSection, sectionActs } from '../src/board/lesson-fit.ts';
import { homeworkPaper, lessonPage, lessonStrip, lessonSection } from '../src/board/lesson.ts';
import { lessonSlateBits } from '../src/runtime/context/board-pack.ts';
import { stripLayout } from '../src/board/strip.ts';
import { BoardSectionSchema, LessonSchema } from '../src/schema/index.ts';

check('答需要张号、题号和答案，支持保留英文空格', ['答 0 2 开心', '答 1 2', '答 2'].every(s => readMark(s).kind === 'bad') &&
  readMark('答 1 D4 It is a cat.').kind === 'act');
const at = actParts({ name: '答', arg: '1 D4 @440， 400 It is a cat.' });
check('位置按原图宽高的千分比，容许中文逗号', at.name === '答' && at.at?.join() === '440,400' && at.text === 'It is a cat.');
check('错误坐标不当答案显示，缺正文的略过', ['@1100,500', '@-20,500', '@abc', '@x,y'].every(pos => {
  const part = actParts({ name: '答', arg: '1 3 ' + pos + ' 大树' });
  return part.name === '答' && part.at === null && part.text === '大树';
}) && readMark('答 1 3 @30,50').kind === 'bad');
const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-answers-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
writeKeys(home, { payg: 'sk-test' });
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { readLesson } = await import('../src/runtime/journal/lesson-store.ts');
const { Turns } = await import('../src/runtime/live/turns.ts');
const { readIndex, writeCapture } = await import('../src/runtime/journal/store.ts');
const now = new Date(2026, 10, 16, 19, 5);
const date = '2026-11-16';
let directReply = '';
const teacher = await startFakeChat({ reply(body) {
  const input = JSON.stringify([...body.messages].reverse().find(m => m.role === 'user')?.content);
  return input.includes('本轮直接给答案。') ? { text: directReply }
    : { text: '你先试试看。[[答 1 3 999]][[请 说]]' };
} });
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
try {
  const { root } = await initWorkspace({ slug: 'answers', name: '小鹿', dir: join(home, 'ws') });
  const cfgFile = join(root, 'cotutor.json');
  const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
  cfg.runtimes = FAKE_RUNTIMES;
  for (const t of Object.values(cfg.tutors) as { runtime?: string }[]) delete t.runtime;
  writeFileSync(cfgFile, JSON.stringify(cfg));
  const ws = loadWorkspace(root);
  const ctx = createContext(ws, { now: () => now, look: async () => ({ ok: true, ms: 1, text: '{"lesson":null}' }) });
  const jpeg = readFileSync(new URL('../grades/grade-2/agents/math-tutor/activities/例子图/牛奶.jpg', import.meta.url));
  const photo = () => writeCapture(ws, now, jpeg, 'jpg');
  for (const tutor of ['chinese-tutor', 'math-tutor', 'english-tutor']) {
    const { thread } = (await route('POST', '/api/kid/enter?tutor=' + tutor, ctx, { via: { button: 'check' } })).json as { thread: string };
    const initial = await readLesson(ws, tutor, date, thread);
    const page = lessonPage(initial);
    check(tutor + ' 进门能选直接给答案', page?.kind === 'photo' && page.directAnswers && !initial.jobs.length);
    const send = async (photos: string[], answers: boolean) => {
      const r = await kidSend(ctx, tutor, { photos, thread, text: '', ...(answers ? { action: 'answers' } : {}) });
      for (let i = 0; i < 200 && ctx.runner.running(tutor); i++) await delay(25);
      await ctx.runner.flush();
      const m = (await readIndex(ws, tutor, date)).messages.find(x => x.job === r.json.job);
      check(tutor + ' 无需开口交照片', r.status === 202 && m?.result === 'ok', JSON.stringify(r));
      return m!;
    };
    await send([await photo()], false);
    directReply = '我写给你看。[[答 1 2-1 开心]][[答 2 D4 It is a cat.]][[请 说 yes]]\n## 记忆\n- 孩子已经会做了。';
    const photos = [await photo(), await photo()];
    const m = await send(photos, true);
    const lesson = await readLesson(ws, tutor, date, thread);
    const strip = lessonStrip(lesson), row = strip?.items[0];
    check(tutor + ' 上一张旧图不计入本批，答案按册中张号标注，重新读课仍然完整',
      strip?.key === '第3张' && row?.kind === 'answers' && row.rows.length === 2 &&
      row.rows[0].label === '第2张 · 2-1' && row.rows[0].text === '开心' && row.rows[1].text === 'It is a cat.' && !lesson.hanzi,
      JSON.stringify([strip, m.warnings]));
    check(tutor + ' 不跟读、不记掌握，动作和答案不进字幕', !m.remembered && !m.memoryProposals &&
      m.kidText === '我写给你看。' && !m.section?.lines[0].echo && m.section && sectionActs(m.section).length === 1);
    const raw = '写好了。' + Array.from({ length: 15 }, (_, i) => '[[答 1 ' + (i + 1) + ' ' + (i + 10) + ']]').join('') +
      '[[答 1 16 ' + '春天的花开了。'.repeat(6) + ']][[答 3 1 不在本批]]';
    const src = { book: null, answerPhotos: photos };
    const partial = fitSection(parseBoard(raw + '\n', { partial: true }).section, lesson, src);
    const fit = fitSection(parseBoard(raw).section, lesson, src);
    const after = lessonSection(lesson, BoardSectionSchema.parse(fit.section), '1906-5');
    const slots = stripLayout(lessonStrip(LessonSchema.parse(after))!).slots;
    check('流式不提前落笔，不存在的张号不串到别的照片', !sectionActs(partial.section).length && fit.why.length === 1);
    check('整页超过八项不丢，长答案在右列续行', slots.filter(x => x.column === 'label').length === 16 &&
      slots.filter(x => x.column === 'answer').length > 16 && slots[1].item.kind === 'write' && slots[1].item.text === '10');
    const normal = await send([await photo()], false);
    check(tutor + ' 手动切回普通检查，误写的答不落笔', normal.section && sectionActs(normal.section).map(a => a.k).join() === '请' &&
      !lessonStrip(await readLesson(ws, tutor, date, thread)));
    directReply = '我写好了。[[答 1 1 @132,175 3]][[答 2 2 @402,175 4]][[答 2 3 @402,175 这里放不下这么长的句子。]]';
    const batch = [await photo(), await photo()];
    await send(batch, true);
    const mixed = LessonSchema.parse(await readLesson(ws, tutor, date, thread));
    const p = lessonPage(mixed), leftover = lessonStrip(mixed)?.items[0];
    if (p?.kind !== 'photo') throw new Error('没有作业照片');
    const boxes = homeworkPaper(p.photos, date, p.origin, p.cardRuns).boxes;
    check(tutor + ' 两张照片都写进各自的括号，保留原件和孩子的笔迹层', p.teacher.answers?.length === 2 && !p.kid.ink.length &&
      p.teacher.answers.every((a, i) => a.text === String(i + 3) && a.label === '第' + (5 + i) + '张 · ' + (i + 1) &&
        Math.abs((a.box[1] + a.box[3]) / 2 - boxes[4 + i][1] - 100) < 3 && readFileSync(join(root, batch[i])).equals(jpeg)),
      JSON.stringify(p.teacher.answers));
    check(tutor + ' 只有放不下的答案在纸条上，追问时区分老师示范', leftover?.kind === 'answers' && leftover.rows.length === 1 &&
      leftover.rows[0].label === '第6张 · 3' && lessonSlateBits(mixed).drawn?.includes('照片上老师给的答案 第6张 · 2 4'));
    directReply = '写在括号里了。[[答 1 1 @132,175 3]][[答 1 2 @402,175 4]]';
    const written = await send([await photo()], true);
    const all = await readLesson(ws, tutor, date, thread);
    check(tutor + ' 全部放得下时不弹白纸条，不清掉前面照片上的答案', !lessonStrip(all) && all.look?.label === '第7张' &&
      lessonPage(all)?.teacher.answers?.length === 4 && written.section && BoardSectionSchema.safeParse(written.section).success);
    if (tutor === 'math-tutor') {
      const received: unknown[] = [];
      const turns = new Turns({ runner: ctx.runner, now: () => now, tutor, live: body => { received.push(body.action ?? body.text); return {}; },
        send() {}, started() {}, lines() {}, failed() {}, settled() {}, timer(t) { t.unref(); }, ended: () => false });
      const image = await photo();
      await turns.submit({ text: '上一道', thread });
      await turns.submit({ text: '', thread, action: 'answers', photos: [image] });
      await turns.submit({ text: '这题怎么想', thread });
      for (let i = 0; i < 300 && (received.length < 3 || ctx.runner.running(tutor)); i++) await delay(25);
      await ctx.runner.flush();
      check('老师忙时排队的照片不会被紧接着的追问合并掉', received.join() === '上一道,answers,这题怎么想');
    }
  }
  // 有些话题进门就带了第一句，之后从首页续进同一本作业。
  const tutor = 'chinese-tutor';
  const start = await ctx.runner.send(tutor, { from: 'kid', text: '看一下作业', activity: { name: '检查作业', params: {} }, newThread: true, live: {} });
  await start.done;
  const r = await kidSend(ctx, tutor, { text: '', thread: start.thread, action: 'answers', photos: [await photo()] });
  for (let i = 0; i < 200 && ctx.runner.running(tutor); i++) await delay(25);
  await ctx.runner.flush();
  const sent = (await readIndex(ws, tutor, date)).messages.find(m => m.job === r.json.job);
  check('从孩子第一句话开始的检查作业也能续拍交答案', r.status === 202 && sent?.result === 'ok' && sent.action === 'answers' && sent.thread === start.thread, JSON.stringify(r));
} finally {
  await teacher.close();
  rmSync(home, { recursive: true, force: true });
}
done();
