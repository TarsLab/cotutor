/**
 * 小课堂全流程(假 CLI,不花钱):课包按学科出现，家长可以收起或指定老师 →
 * 孩子端首页的小课堂按钮带课名与课长 → 没看完不能开口(400)→ 看完开口:新话题、一节铺着小课堂的课(2026-11-17 阶段 5:小课堂是页集里的一页)——
 * board: 的底是小课堂、<page> 是每句起点与原话、孩子做的写看的情况;消息记 lecture → 孩子端那一条带小课堂、家长端多看到看的情况。
 * 画:第一条带两处(一处两笔带截图、一处是 2026-10-19 以前的一笔 path)→ 截图随这一轮附给老师(同新拍的照片)、孩子做的一处一行
 * (时刻、那时在讲哪句、截图第几张图、画的地方盖着什么)、消息记画(SVG 时刻、几笔、那段话)、孩子端不带那段话、家长端带;
 * 问过以后再看一遍又画了 → 同一话题下一条带上(again);不是这份课包开头的话题、没带画、没带话题都 400。
 * 视频来源(第 4 步):lectures/<id>/ 的按钮(课长从 mp4)、坏的 lecture.md 不列出;画带截图(先传进 captures/)→ 底是视频的小课堂、
 * 截图附给老师、那一处说「截图附在这一轮(第 1 张图)」;消息的 photos 不记截图;截图不在 captures/ 400。
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, done } from './_check.ts';
import { kidSend } from './_kid-send.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';
import { PRACTICE_BOOK, PRACTICE_VIDEO, writePracticeLecture, writePracticeWorkbook } from './_lecture-workbook.ts';
import { clockLabel, type LectureClock } from '../src/board/lecture.ts';
import type { Lesson } from '../src/schema/index.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-lecture-flow-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { readIndex, readRunFile } = await import('../src/runtime/journal/store.ts');
const { kidHome } = await import('../src/app/http/app.ts');
const BUNDLE = '2026-09-18-po13-jian-8';
const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
const cfgFile = join(root, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, unknown>;
cfg.runtimes = { ...FAKE_RUNTIMES };
for (const t of Object.values((cfg as { tutors: Record<string, { runtime?: string }> }).tutors)) delete t.runtime; // 测试都走假老师
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
cpSync(fileURLToPath(new URL(`./fixtures/bundles/${BUNDLE}/`, import.meta.url)), join(root, 'bundles', BUNDLE), { recursive: true });

const now = new Date(2026, 9, 6, 19, 0);
const ctx = createContext(loadWorkspace(root), { now: () => now });
const wait = async (): Promise<void> => { for (let i = 0; i < 200 && ctx.runner.running('math-tutor'); i++) await new Promise((r) => setTimeout(r, 25)); };
const send = (body: unknown) => kidSend(ctx, 'math-tutor', body);

try {
  const kh = await kidHome(ctx, now);
  const btn = kh.pages.find(p => p.tutor === 'math-tutor')?.buttons.find(b => b.kind === 'lecture');
  check('课包按学科自动出现，标题与时长来自材料', btn?.bundle === BUNDLE && btn.title === '13 − 8 破十法' && (btn.ms ?? 0) > 40000);

  const via = { button: btn!.id };
  const watch = { bundle: BUNDLE, watchedMs: 47_000, finished: true, pauses: 2 };
  check('按小课堂按钮开口:没带看的情况 400;没看完 400;课包对不上 400;不是小课堂按钮却带了 400', (await send({ text: '问', via })).status === 400 && (await send({ text: '问', via, lecture: { ...watch, finished: false } })).status === 400 && (await send({ text: '问', via, lecture: { ...watch, bundle: 'other-one' } })).status === 400 && (await send({ text: '问', via: { button: 'new' }, lecture: watch })).status === 400 && (await send({ text: '问', via, lecture: { bundle: BUNDLE } })).status === 400);
  const setOwner = (owner: string | false) => route('PUT', '/api/parent/home/lecture', ctx, { id: BUNDLE, owner });
  const shownBy = async () => (await kidHome(ctx, now)).pages.filter(p => p.buttons.some(b => b.id === via.button)).map(p => p.tutor).join();
  await setOwner(false);
  check('收起小课堂后旧入口不能开新话题', await shownBy() === '' && (await send({ text: '问', via, lecture: watch })).status === 400);
  await setOwner('chinese-tutor');
  check('指定老师后只在该老师的首页显示', await shownBy() === 'chinese-tutor' && (await send({ text: '问', via, lecture: watch })).status === 400);
  await setOwner('math-tutor');
  const ring = (cx: number, cy: number, rx: number, ry: number, from = 0, to = 19): [number, number][] => Array.from({ length: to - from + 1 }, (_, i) => [Math.round(cx + rx * Math.cos(((from + i) / 20) * 2 * Math.PI)), Math.round(cy + ry * Math.sin(((from + i) / 20) * 2 * Math.PI))] as [number, number]);
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const up = await route('POST', '/api/kid/conversations/math-tutor/photos', ctx, { image: PNG });
  const shotPath = (up.json as { path: string }).path;
  // 一处两笔(各画半圈)带截图;一处是 2026-10-19 以前一笔一处的 path,没截图
  const marks = [{ atMs: 26_000, strokes: [ring(334, 120, 45, 50, 0, 10), ring(334, 120, 45, 50, 10, 20)], image: shotPath }, { atMs: 46_000, path: ring(600, 214, 40, 20) }];
  const many = { atMs: 1, strokes: Array.from({ length: 5 }, () => ring(334, 120, 45, 50).concat(...Array.from({ length: 14 }, () => ring(334, 120, 45, 50)))) };
  check('画的形状不对 400:一笔只有一个点、坐标不是数、多过 6 处、一处点太多', (await send({ text: '问', via, lecture: { ...watch, marks: [{ atMs: 1, strokes: [[[1, 1]]] }] } })).status === 400 && (await send({ text: '问', via, lecture: { ...watch, marks: [{ atMs: 1, strokes: [[[1, 'x'], [2, 2]]] }] } })).status === 400 && (await send({ text: '问', via, lecture: { ...watch, marks: Array.from({ length: 7 }, () => marks[1]) } })).status === 400 && (await send({ text: '问', via, lecture: { ...watch, marks: [many] } })).status === 400);
  const log = [{ t: -60_000, pos: 0, play: true }, { t: -40_000, pos: 20_000, play: false }, { t: -30_000, pos: 20_000, play: true }, { t: -4_000, pos: 46_600, play: false }];
  check('看的过程形状不对 400:t 在发出去之后、pos 不是数', (await send({ text: '问', via, lecture: { ...watch, log: [{ t: 5, pos: 0, play: true }] } })).status === 400 && (await send({ text: '问', via, lecture: { ...watch, log: [{ t: -5, pos: 'x', play: true }] } })).status === 400);
  const r = await send({ text: '为什么要拆开那一捆', via, lecture: { ...watch, marks: marks.map((k, i) => ({ ...k, t: -50_000 + i * 1000 })), log } });
  await wait();
  const { job, thread, date } = r.json as { job: string; thread: string; date: string };
  const idx = await readIndex(ctx.ws, 'math-tutor', date);
  const m = idx.messages.find((x) => x.job === job);
  check('看完开口:202、新话题、字是孩子说的、记 via 与 lecture(课名从课包来)', r.status === 202 && thread === job && m?.text === '为什么要拆开那一捆' && m.via?.label === '13 − 8 破十法' && m.lecture?.bundle === BUNDLE && m.lecture.title === '13 − 8 破十法' && m.lecture.pauses === 2 && m.lecture.finished, JSON.stringify(m));
  const run = await readRunFile(ctx.ws, 'math-tutor', date, job);
  const prompt = run?.prompt ?? '';
  check('一节铺着小课堂的课:board: 的底是这堂课(课包、课长、怎么放一段);孩子做的写看的情况;没有 lecture: 段了', prompt.includes('    底: "小课堂《13 − 8 破十法》(课包,0:46;放课里一段写 [[看 0:19–0:30]])"') && prompt.includes('      - "看完了小课堂,停过 2 次,停住画了 2 处"') && !prompt.includes('  home:') && !prompt.includes('  lecture:') && prompt.includes('---\n为什么要拆开那一捆') && m?.base === 'lecture', prompt.slice(0, 1600));
  const page = prompt.slice(prompt.indexOf('<page id="小课堂"'), prompt.indexOf('</page>', prompt.indexOf('<page id="小课堂"')));
  const lines = page.split('\n').filter((l) => /^\d+:\d\d /.test(l));
  check('页的文字层:<page> 一句一行(起点与原话),六句', page.includes('name="小课堂《13 − 8 破十法》"') && lines.length === 6 && lines[0].startsWith('0:00 先看 13 减 8。'), JSON.stringify(lines));
  check('孩子做的:画的一处一行(时刻、那时在讲哪句、截图是这一轮附的第几张图、画的地方盖着什么)', prompt.includes('      - "画的:0:26 画的,那时在讲『那就拆开这一捆') && prompt.includes(';截图附在这一轮(第 1 张图);画的地方盖着:第 1 步画的 3 条线(旁边写着『3』)"') && /\n {6}- "画的:0:46 画的,[^\n]*;没有截图;画的地方盖着:[^\n]*文字『5』/.test(prompt), prompt.slice(prompt.indexOf('  board:'), prompt.indexOf('  board:') + 1400));
  const imgs = (q: string): number => { const body = teacher.requests.find((b) => JSON.stringify(b.messages.at(-1)?.content ?? '').includes(q)); return (JSON.stringify(body?.messages.at(-1)?.content ?? '').match(/"type":"image_url"/g) ?? []).length; };
  check('课包的画带截图:随这一轮附给老师(同新拍的照片),上下文包不再列 photos:;消息的 photos 不记截图', imgs('为什么要拆开那一捆') === 1 && !prompt.includes('  photos:') && !m?.photos, String(imgs('为什么要拆开那一捆')));
  check('消息记看的过程(录像用)与画下去的那一刻', JSON.stringify(m?.lecture?.log) === JSON.stringify(log) && m?.lecture?.marks?.[0].t === -50_000, JSON.stringify(m?.lecture?.log));
  check('消息记画:时刻、SVG 停在哪、几笔(旧的 path 读成一笔)、截图、那段话', m?.lecture?.marks?.length === 2 && m.lecture.marks[0].atMs === 26_000 && m.lecture.marks[0].svgMs > 1000 && m.lecture.marks[0].strokes.length === 2 && m.lecture.marks[0].strokes[0].length === 11 && m.lecture.marks[0].image === shotPath && m.lecture.marks[1].strokes.length === 1 && m.lecture.marks[1].strokes[0].length === 20 && (m.lecture.marks[0].text ?? '').startsWith('0:26 画的'), JSON.stringify(m?.lecture?.marks?.[0]).slice(0, 300));
  const kd = (await route('GET', '/api/kid/conversations/math-tutor/today', ctx)).json as { messages: { job: string; lecture?: { bundle: string; title: string } }[] };
  const pb = (await route('GET', '/api/conversations/math-tutor/today/board', ctx)).json as { messages: { job: string; lecture?: unknown; lectureWatch?: { watchedMs: number; pauses: number } }[] };
  const kl = kd.messages.find((x) => x.job === job)?.lecture as { bundle: string; title: string; marks?: { atMs: number; svgMs: number; strokes: unknown[]; image?: string; text?: string }[] } | undefined;
  const pl = pb.messages.find((x) => x.job === job) as { lecture?: { marks?: { text?: string }[] } } | undefined;
  check('孩子端那一条带小课堂(课包、课名、画:时刻 / SVG 时刻 / 几笔 / 截图),不带看的情况、不带那段话', kl?.bundle === BUNDLE && kl.title === '13 − 8 破十法' && kl.marks?.length === 2 && kl.marks[0].svgMs > 0 && kl.marks[0].strokes.length === 2 && kl.marks[0].image === shotPath && kl.marks.every((k) => !('text' in k)) && !('lectureWatch' in (kd.messages.find((x) => x.job === job) ?? {})), JSON.stringify(kl).slice(0, 300));
  check('家长端多看到看了多久、停过几次,画带那段话', pb.messages.find((x) => x.job === job)?.lectureWatch?.pauses === 2 && (pl?.lecture?.marks?.[0]?.text ?? '').includes('第 1 步画的 3 条线'));
  const r2 = await send({ text: '还有呢', thread });
  await wait();
  const run2 = await readRunFile(ctx.ws, 'math-tutor', date, (r2.json as { job: string }).job);
  check('同一话题再问:页上还是小课堂,孩子做的不再说看了多久;课里的每句给过了不再给', r2.status === 202 && (run2?.prompt ?? '').includes('    底: "小课堂《13 − 8 破十法》') && !(run2?.prompt ?? '').includes('看完了小课堂') && !(run2?.prompt ?? '').includes('<page id="小课堂"'));

  // 问过以后再看一遍又画了:同一话题下一条带上新画的
  const again = { bundle: BUNDLE, watchedMs: 30_000, finished: false, pauses: 1, marks: [{ atMs: 40_000, strokes: [ring(600, 160, 40, 18)] }] };
  check('再看一遍的画:没带话题 400、话题不是这份课包开头的 400、没画也没看的过程 400、课包对不上 400', (await send({ text: '这里', lecture: again })).status === 400 && (await send({ text: '这里', thread: '0800-9', lecture: again })).status === 400 && (await send({ text: '这里', thread, lecture: { ...again, marks: [] } })).status === 400 && (await send({ text: '这里', thread, lecture: { ...again, bundle: '2026-01-01-other' } })).status === 400);
  const r3 = await send({ text: '这里为什么是 2', thread, lecture: again });
  await wait();
  const j3 = (r3.json as { job: string; thread: string }).job;
  const m3 = (await readIndex(ctx.ws, 'math-tutor', date)).messages.find((x) => x.job === j3);
  const p3 = (await readRunFile(ctx.ws, 'math-tutor', date, j3))?.prompt ?? '';
  check('再看一遍的画:同一话题、记 again 与新画的、孩子做的说又看了一遍、画的一处', r3.status === 202 && (r3.json as { thread: string }).thread === thread && m3?.lecture?.again === true && m3.lecture.marks?.length === 1 && p3.includes('      - "又看了一遍小课堂,看到 0:30,停过 1 次,停住画了 1 处"') && p3.includes('      - "画的:0:40 画的,'), p3.slice(p3.indexOf('  board:'), p3.indexOf('  board:') + 900));

  const r5 = await send({ text: '我又看了一遍', thread, lecture: { bundle: BUNDLE, watchedMs: 46_600, finished: true, pauses: 0, log: [{ t: -50_000, pos: 0, play: true }, { t: -3_000, pos: 46_600, play: false }] } });
  await wait();
  const m5 = (await readIndex(ctx.ws, 'math-tutor', date)).messages.find((x) => x.job === (r5.json as { job: string }).job);
  check('问过以后又看了一遍、没画:下一条也带上(again,只有看的过程),录像里有这一段', r5.status === 202 && m5?.lecture?.again === true && !m5.lecture.marks && m5.lecture.log?.length === 2);

  // ---- 视频来源 ----
  const VID = '2026-10-06-pingjunfen';
  cpSync(fileURLToPath(new URL(`./fixtures/lectures/${VID}/`, import.meta.url)), join(root, 'lectures', VID), { recursive: true });
  mkdirSync(join(root, 'lectures', '2026-01-02-bad'), { recursive: true });
  writeFileSync(join(root, 'lectures', '2026-01-02-bad', 'lecture.md'), '0:05 没有标题\n');
  const kh2 = await kidHome(ctx, now);
  const vbtn = kh2.pages.find(p => p.tutor === 'math-tutor')?.buttons.find(b => b.kind === 'lecture' && b.bundle === VID);
  check('视频有时长，坏视频不出现', vbtn?.kind === 'lecture' && vbtn.ms === 18000 && vbtn.video === true && !JSON.stringify(kh2).includes('2026-01-02-bad'));
  const lj = (await route('GET', `/api/kid/lectures/${VID}/lecture.json`, ctx)).json as { total: number; segments: { start: number; line: string }[] };
  const mp4 = await route('GET', `/api/kid/lectures/${VID}/video.mp4`, ctx);
  check('舞台要的:lecture.json(课长、一句一段)与 video.mp4;课包的 id 在这里 404', lj.total === 18_000 && lj.segments.length === 3 && lj.segments[1].start === 5000 && mp4.status === 200 && (mp4 as { file?: string }).file?.endsWith('video.mp4') === true && (await route('GET', `/api/kid/lectures/${BUNDLE}/lecture.json`, ctx)).status === 404);
  const vvia = { button: vbtn!.id };
  const vmark = { atMs: 12_600, strokes: [ring(160, 90, 48, 32)], image: shotPath };
  check('视频的画:截图不在 captures/ 400', (await send({ text: '问', via: vvia, lecture: { bundle: VID, watchedMs: 18_000, finished: true, pauses: 1, marks: [{ ...vmark, image: 'captures/nope.jpg' }] } })).status === 400);
  const r4 = await send({ text: '为什么要轮着分', via: vvia, lecture: { bundle: VID, watchedMs: 18_000, finished: true, pauses: 1, marks: [vmark] } });
  await wait();
  const j4 = (r4.json as { job: string }).job;
  const m4 = (await readIndex(ctx.ws, 'math-tutor', date)).messages.find((x) => x.job === j4);
  const p4 = (await readRunFile(ctx.ws, 'math-tutor', date, j4))?.prompt ?? '';
  check('视频的画:底是视频的小课堂、截图附给老师、画的那一处说那时在讲哪句与截图是第几张图', r4.status === 202 && p4.includes('    底: "小课堂《平均分:一个一个轮着分》(视频,0:18;') && imgs('为什么要轮着分') === 1 && p4.includes('      - "画的:0:12 画的,那时在讲『分完了,每人 4 块,一样多。这就是平均分。』;截图附在这一轮(第 1 张图)"'), p4.slice(0, 1500));
  check('消息记 lecture.video 与画的截图;消息的 photos 不记截图', m4?.lecture?.video === true && m4.lecture.marks?.[0].image === shotPath && !m4.photos, JSON.stringify(m4?.lecture));
  const kd4 = (await route('GET', '/api/kid/conversations/math-tutor/today', ctx)).json as { messages: { job: string; lecture?: { video?: boolean; marks?: { image?: string; text?: string }[] } }[] };
  const kl4 = kd4.messages.find((x) => x.job === j4)?.lecture;
  check('孩子端那一条带 video 与截图路径(画的卡画这张),不带那段话', kl4?.video === true && kl4.marks?.[0].image === shotPath && !kl4.marks[0].text);

  // 给同一部测试影片配一页练习。只翻页时老师不出声，首轮能同时读到题和刚才的视频。
  const film = PRACTICE_VIDEO, name = PRACTICE_BOOK, filmVia = { button: 'lecture/' + film };
  writePracticeLecture(ctx.ws.dirs.lectures);
  const listed = async () => (await kidHome(ctx, now)).pages.some(p => p.buttons.some(b => b.id === filmVia.button));
  check('视频指定的练习册尚未放好时，不列出入口', !(await listed()));
  writePracticeWorkbook(ctx.ws.paths.workbooks);
  check('练习册放好后出现同一节视频', await listed());
  const clock = (await route('GET', '/api/kid/lectures/' + film + '/lecture.json', ctx)).json as LectureClock;
  check('配上练习册后，影片时长、逐句字幕和起点与原片一致', clock.total === lj.total && clock.segments.length === lj.segments.length &&
    lj.segments.every((line, i) => line.start === clock.segments[i].start && line.line === clock.segments[i].line));
  const sharing = clock.segments[1];
  const clip = clockLabel(sharing.start) + '–' + clockLabel(sharing.start + sharing.len);
  const seen = { bundle: film, watchedMs: clock.total, finished: true, pauses: 0 };
  const enter = (finished: boolean) => route('POST', '/api/kid/enter?tutor=math-tutor', ctx, { via: filmVia, lecture: { ...seen, finished } });
  check('样课没有看完时，不能从视频进练习册', (await enter(false)).status === 400);
  const calls = teacher.requests.length;
  const door = (await enter(true)).json as { thread: string };
  const laid = (await route('GET', `/api/kid/lesson?tutor=math-tutor&date=${date}&thread=${door.thread}`, ctx)).json as { lesson: Lesson };
  check('从视频静默翻到指定练习册，原片留在页集', laid.lesson?.at === '练习册#' + name && laid.lesson.pages.some(p => p.kind === 'lecture' && p.bundle === film) && teacher.requests.length === calls);
  const layer = (await route('GET', '/api/kid/workbook/lines?w=' + encodeURIComponent(name), ctx)).json;
  check('练习册的答案与回看提示只给老师', !JSON.stringify(layer).includes('需要时回看') && !JSON.stringify(layer).includes('"answers"'));
  const practice = await send({ text: '回看第一题', thread: door.thread, lecture: seen });
  await wait();
  const practiceJob = (practice.json as { job: string }).job;
  const practicePrompt = (await readRunFile(ctx.ws, 'math-tutor', date, practiceJob))?.prompt ?? '';
  check('练习册第一问接着同一课，老师同时得到讲稿时间和该题的提示', practice.status === 202 && practicePrompt.includes('<page id="小课堂"') && practicePrompt.includes(sharing.line) && practicePrompt.includes('需要时回看小课堂 ' + clip) && practicePrompt.includes('圈出分给一个小朋友的饼干'), practicePrompt.slice(-1500));
} finally {
  await teacher.close();
  rmSync(home, { recursive: true, force: true });
}
done();
