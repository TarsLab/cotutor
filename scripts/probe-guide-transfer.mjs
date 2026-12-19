#!/usr/bin/env node
/** 复查数学随书提示。按本轮小问给老师备课，解析正式气泡后，模拟孩子点一次，再独立做新题。
 * --pack <成品> --cases <合成用例> --out <空目录> 默认离线。--replay <老师回答数组> 可离线复放。
 * --live-brain --max-calls <上限> 才请求文字模型。--after-only 复用旧对照时省掉无帮助组。
 * 按 moves 动手、played 播片段、asked 老师追问、afterMoves 孩子再动手的顺序还原，最后才交本轮原话。
 * 动手或追问的讲词有待核读之处时写入 heard.review，只供人工复查。
 * 学生看不到讲法菜单、核对条件或别组的回答。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { fitSection, sectionActs } from '../src/board/lesson-fit.ts';
import { cutStateKey, lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { parseBoard } from '../src/board/parse.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { parseActivity, renderTutorSection } from '../src/runtime/activity.ts';
import { practiceReply, practiceTurn } from '../src/runtime/context/book-practice-reply.ts';
import { bookGuideContext, cutPracticeFocus, cutPracticeNote, guideMenu, guideVisitNote, oralPractice, playbackOffer, practiceContext, practiceOffer, practiceOfferNote, practiceProgress } from '../src/runtime/context/book-explanation.ts';
import { BookCutActionSchema, BookGuidePositionSchema, guideEnd, walkZones } from '../src/schema/index.ts';
import { askStudent } from './_book-student.mjs';

const string = { type: 'string' };
const { values } = parseArgs({ options: { pack: string, cases: string, out: string, replay: string,
  'live-brain': { type: 'boolean' }, 'max-calls': string, 'after-only': { type: 'boolean' } } });
const { pack, cases, out, replay, 'live-brain': live } = values;
assert(pack && cases && out, '需要 --pack、--cases 和 --out');
assert(!(replay && live), '离线复放不能同时请求模型');
const read = path => readFileSync(path, 'utf8');
const text = z.string().trim().min(1);
const actions = z.array(BookCutActionSchema.refine(a => a.op !== 'open', '探针按小问自动开板')).min(1);
const input = z.strictObject({
  source: z.string().regex(/^[0-9a-f]{64}$/),
  trials: z.array(z.strictObject({
    zone: text, hit: text.optional(), original: text, first: text, check: text, asked: text.optional(),
    moves: actions.optional(), afterMoves: actions.optional(),
    played: z.strictObject({
      method: text, clip: z.enum(['peek', 'hint', 'part']), closed: z.boolean(),
      pausedAt: z.int().positive().optional(),
    }).optional(),
    fresh: z.array(z.strictObject({ task: text, check: text })),
  })).min(1),
}).parse(JSON.parse(read(cases)));
const unit = parseZonePack(read(pack));
assert.equal(input.source, unit.content.source.sha256, '教材版本不匹配');
const replies = replay && z.array(text).length(input.trials.length).parse(JSON.parse(read(replay)));
const groups = values['after-only'] ? ['after'] : ['alone', 'after'];
const calls = input.trials.reduce((n, t) => n + 1 + groups.length * t.fresh.length, 0);
const limit = Number(values['max-calls']);
if (live) assert(Number.isSafeInteger(limit) && limit >= calls, '请给出足够的 --max-calls，本批需要 ' + calls + ' 次');
const teacher = renderTutorSection(parseActivity(read(new URL('../grades/grade-2/agents/math-tutor/activities/课本.md', import.meta.url))).activity);
assert(teacher);
const student = '模拟小学二年级孩子的第一答。自己做新题，用一两句说出怎么想的，结果表示什么。觉得条件不够就说还缺什么，拿不准可以说不知道。';

// 用课堂的播放记录和定格校验。pausedAt 从片段内的第一步起数，停在该步中间。
function playback(t, ctx, { page, question, methods, book, pages, revision }) {
  const { method, clip, closed, pausedAt } = t.played;
  const target = ctx.options.find(o => o.target.method === method)?.target;
  assert(target, '此小问没有该讲法 ' + method);
  const end = guideEnd(methods.find(m => m.id === method).steps, target.from, clip);
  assert(end && (!pausedAt || target.from + pausedAt <= end), '播放位置越界');
  const position = BookGuidePositionSchema.parse({ ...target, base: book.id, revision, clip, closed: closed || undefined,
    audio: false, done: !pausedAt, step: pausedAt ? target.from + pausedAt - 1 : end - 1, fraction: pausedAt ? 0.5 : 1 });
  const guide = bookGuideContext(position, book.id, input.source, pages, [page], closed ? question : undefined);
  assert(guide, '无法还原讲解定格');
  return guide;
}

// 新题从未交给老师，也不要求老师先报讲法编号。
function prepare(t) {
  const matches = [];
  for (const page of unit.content.pages) walkZones(page.zones, zone => {
    if (zone.id === t.zone && zone.explanation) matches.push({ page, zone });
  });
  assert.equal(matches.length, 1, '题区缺失或不唯一 ' + t.zone);
  const [{ page, zone }] = matches;
  const methods = zone.explanation.methods;
  const start = t.hit ? methods[0].steps.findIndex(s => s.hit === t.hit) : 0;
  const question = { page: page.page, zone: zone.id, start, box: zone.box };
  const ctx = practiceContext(question, [page], 0);
  assert(ctx?.options.length && ctx.prep.length === ctx.options.length, '小问或备课不完整 ' + t.zone + ' ' + t.hit);
  const book = { id: '数学.pdf#试做', kind: 'book', src: '数学.pdf', title: '试做', pages: [page.page], layout: 'math',
    cut: 40, pick: false, notebook: { source: input.source, tops: [0] } };
  const open = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: book } });
  let sheet = lessonStep(open, { t: 'practice', question });
  const key = practiceKey(question);
  const state = [ctx.where, '题面文字描述「' + t.original + '」'];
  const child = '孩子说「' + t.first + '」';
  const pages = [{ n: page.page, printed: page.printed, w: 1000, h: 1400, lines: [] }];
  const revision = (t.moves || t.played || t.asked) && kidBookLines(input.source, pages, [page]).revision;
  const kidNow = () => lessonPage(sheet).kid;
  const cutNow = () => kidNow().cuts?.[cutStateKey(kidNow(), question)];
  const snapshot = () => practiceTurn({ base: book.id, key, revision, cut: cutNow() }, question, kidNow());
  // 每步由课状态记下当时听过的片段。两次操作之间若曾收起，沿用本问的原摆法。
  function move(batch) {
    assert(!t.fresh.length, '动手追问只测老师，不能混入首次作答');
    assert(ctx.cut, '本问没有动手教具 ' + t.zone);
    const begin = { op: 'open', mode: ctx.cut.mode, tool: ctx.cut };
    for (const [i, action] of [begin, ...batch].entries()) {
      if (!i && cutNow()?.open) continue;
      const next = lessonStep(sheet, { t: 'cut', key, revision, action });
      assert(next !== sheet, key + ' 未执行第 ' + i + ' 步 ' + action.op);
      sheet = next;
    }
  }
  if (t.moves) move(t.moves);
  let guide;
  if (t.played) {
    assert(!t.fresh.length, '播放后追问只测老师，不能混入首次作答');
    const { method, clip, pausedAt } = t.played;
    guide = playback(t, ctx, { page, question, methods, book, pages, revision });
    state.push(...guide.progress);
    const event = { t: 'guided', key, method, help: clip === 'part' ? 'example' : 'hint', peek: clip === 'peek' };
    sheet = lessonStep(sheet, event);
    if (!pausedAt) sheet = lessonStep(sheet, { ...event, done: true });
  }
  const showingGuide = !!guide && !t.played.closed;
  let reply, previous;
  if (t.asked) {
    assert(!showingGuide && !t.fresh.length, '答追问只测回草稿后的老师');
    // 上一轮按只交图处理。用当时可用的讲法定稿，避免把带帮助的选择误当成追问。
    const { guidance, guidanceDone } = kidNow();
    const offer = practiceOffer('', ctx.hint, guidance?.[key], guidanceDone?.[key]);
    const parsed = parseBoard(t.asked);
    const { section, why } = fitSection(parsed.section, sheet, { book: null, guideOptions: ctx.options,
      practiceHelp: { base: book.id, key, hint: ctx.hint, ...offer } });
    const issues = [...parsed.warnings.map(w => w.text), ...why];
    // 示范播完后定稿会把建议直接收掉，验收用例不能借此把帮助写成追问。
    if (!offer.next && [parsed.section, ...parsed.section.lines].some(s => s.acts?.some(a => a.name === '建议'))) {
      issues.push('当时没有可用的建议');
    }
    assert(!issues.length, '上一轮有无效动作：' + issues.join('。'));
    const last = { job: '前一轮', from: 'kid', thread: '试做', result: 'ok', section };
    previous = { job: last.job, practice: snapshot() };
    reply = practiceReply(previous, previous.practice, { last }, false);
    assert(reply, '上一轮没有以追问结束，或带有帮助选择');
    if (t.afterMoves) {
      move(t.afterMoves);
      reply = practiceReply(previous, snapshot(), { last }, false);
    }
  } else if (t.afterMoves) {
    assert(t.played?.closed, '再次动手须先收起讲解或有上一轮追问');
    move(t.afterMoves);
  }
  const kid = kidNow(), cut = cutNow();
  const oral = oralPractice(t.first, reply?.oral);
  if (oral) {
    assert(!t.fresh.length, '口头题追问只测老师');
    const src = { book: null, practiceHelp: guide?.choices.length ? undefined : { base: book.id, key, hint: ctx.hint, ...oral.buttons } };
    return { prompt: [...oral.notes, child].join('\n'), sheet, src, methods };
  }
  const { guidance, guidanceDone, guideVisits } = kid;
  const started = guidance?.[key], done = guidanceDone?.[key];
  if (t.played) state.push(practiceProgress(started, done), ...guideVisitNote(ctx.options, guideVisits?.[key]));
  if (cut) {
    const note = cutPracticeNote(cut, ctx.cut, ctx.target, showingGuide, ctx.cutOptions);
    if (note) state.push(note);
  }
  if (guide?.choices.length) {
    const { notes, options } = playbackOffer(t.first, guide);
    const src = { book: null, guidePage: options && book.id, guideOptions: options };
    const prompt = [...state, ...ctx.prep, ...notes, child].join('\n');
    return { prompt, sheet, src, methods, playing: t.played };
  }
  const offer = practiceOffer(t.first, ctx.hint, started, done, !!reply?.note);
  if (reply?.note) state.push(reply.note);
  if (cut && !showingGuide && !offer.automatic && !offer.holdHelp && (!previous || cut.moves > (previous.practice.moves ?? 0))) {
    const focus = cutPracticeFocus(cut, ctx.cut, start);
    if (focus) state.push(focus);
  }
  const options = offer.holdHelp ? [] : ctx.options;
  const prompt = [...state, practiceOfferNote(offer, ctx.hint), ctx.reference, ...ctx.prep, ...guideMenu(options), child].join('\n');
  const src = { book: null, guideOptions: options,
    practiceHelp: { base: book.id, key, hint: ctx.hint, ...offer } };
  return { prompt, sheet, src, methods };
}

function listen({ sheet, src, methods, playing }, reply) {
  const parsed = parseBoard(reply);
  const { section, why } = fitSection(parsed.section, sheet, src);
  const action = sectionActs(section).find(a => a.k === '气泡' || a.k === '建议');
  const heard = { speech: section.lines.map(l => l.text).join(''), why, warnings: parsed.warnings, action };
  if (!action) return heard;
  // 一次只点一个按钮。两种帮助并列时先听提示。应用自动标出的建议要和老师自己指定的讲法分开记。
  let target = action.target ?? src.guideOptions[0].target;
  let clip;
  if (playing) {
    const options = src.guideOptions;
    const index = options.findIndex(o => o.target.method === playing.method);
    const current = options[index];
    const wants = name => action.actions.includes(name);
    target = action.target ?? current.target;
    if (action.target && wants('给点提示')) clip = target.peek ? 'peek' : 'hint';
    else if (wants('讲一讲') && current.actions.includes('讲一讲')) clip = 'part';
    else if (wants('换个讲法') && options.length > 1) {
      // 未指定编号时，气泡触发顶栏的换法按钮，按当前小问的讲法顺序轮换。
      target = action.target ?? options[(index + 1) % options.length].target;
      clip = 'part';
    } else if (wants('再听一遍')) {
      target = current.target;
      clip = playing.clip;
    } else return { ...heard, route: 'unavailable' };
  } else {
    const hint = action.k === '建议' ? action.help === 'hint'
      : action.actions.includes('给点提示') && (action.target || src.practiceHelp.hint);
    clip = hint ? target.peek ? 'peek' : 'hint' : 'part';
  }
  const method = methods.find(m => m.id === target.method);
  const end = guideEnd(method.steps, target.from, clip);
  assert(end, '所选讲法没有对应片段');
  const route = action.k === '气泡' ? 'bubble' : src.practiceHelp.automatic ? 'automatic' : 'suggestion';
  const piece = method.steps.slice(target.from, end).map(s => s.say).join('');
  return { ...heard, route, method: method.id, from: target.from, end, clip, piece };
}

// 只筛孩子直接听到的讲词，跳过家长记录、气泡按钮和另点的讲解。
// 连写的问号算一处。长度含标点，100 字只是帮人先找出长段落，短句也可能问了两件事。
function reviewSpeech(speech) {
  const line = speech.replace(/\s+/gu, '');
  const review = [];
  if (line.match(/[？?]+/gu)?.length > 1) review.push('多处问号');
  if (/(?:你(?:刚才)?[做算答说写填圈数选摆连分]?|这(?:个|道题?|一步|样|句))(?:[对错]了|得[对错]|不对|是[对错]的)(?:[，。！,.!]|$)/u.test(line)) {
    review.push('疑似评判');
  }
  if (/备课核对|动手对照|上一轮你问|^孩子(?:说|答)[「“"：:]|我(?:需要|应该)(?:先)?(?:换一道口头题|追问|引导孩子)/u.test(line)) {
    review.push('疑似备课自述');
  }
  if ([...line].length > 100) review.push('超过100字');
  return review;
}

function problem(t, task, heard) {
  return ['原题是「' + t.original + '」', '你刚才说「' + t.first + '」',
    heard?.speech && '老师说「' + heard.speech + '」', heard?.piece && '点开后听到「' + heard.piece + '」',
    '现在换一道新题，自己试。「' + task + '」'].filter(Boolean).join('\n');
}

const rows = input.trials.map(prepare);
mkdirSync(out, { recursive: true });
assert.equal(readdirSync(out).length, 0, '请用新的空目录');
const save = (name, data) => writeFileSync(join(out, name + '.json'), JSON.stringify(data, null, 2) + '\n');
const material = { pack: unit.sha256, teacher, student, ...(values['after-only'] ? { groups } : {}), trials: rows.map(({ prompt }, i) => ({
  prompt, fresh: input.trials[i].fresh.map(f => problem(input.trials[i], f.task)),
})) };
const digest = createHash('sha256').update(JSON.stringify(material)).digest('hex');
save('materials', { digest, ...material });
console.log('计划', calls, '次，材料摘要', digest);
const results = [];
async function ask(system, prompt) {
  const { model, speech } = await askStudent(system, prompt);
  return { model, speech };
}
if (live || replies) for (const [i, t] of input.trials.entries()) {
  const row = rows[i];
  const answer = live ? await ask(teacher, row.prompt) : { speech: replies[i] };
  const heard = listen(row, answer.speech);
  if (t.moves || t.afterMoves || t.asked) {
    const review = reviewSpeech(heard.speech);
    if (review.length) heard.review = review;
  }
  const result = { zone: t.zone, hit: t.hit, answer, heard, students: [] };
  results.push(result);
  const record = () => save('results', { digest, live: !!live, results });
  record();
  console.log(t.zone, t.hit ?? '开头', heard.route ?? 'oral', heard.method ?? '', heard.clip ?? '');
  for (const [index, { task }] of t.fresh.entries()) for (const group of groups) {
    const prompt = problem(t, task, group === 'after' ? heard : undefined);
    result.students.push({ index, group, prompt, ...(live ? await ask(student, prompt) : {}) });
    record();
  }
}
