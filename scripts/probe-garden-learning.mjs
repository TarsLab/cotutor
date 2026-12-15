#!/usr/bin/env node
/** 语文试讲。按整课可选题区、原话与定格选备课，模拟只点一次气泡。自主读练和实时交流没有可点片段。
 * --pack 成品 --cases 合成用例 --out 空目录。缺省只检查材料，--replay 老师回复数组可离线复放。
 * --live-brain --max-calls 上限才请求文字模型。复测同一题用 --after-only 复用无帮助组。
 * 纸条只显示，文本不能证明读音、动作或看图表现。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { fitSection, sectionActs } from '../src/board/lesson-fit.ts';
import { lessonInit, lessonStep } from '../src/board/lesson.ts';
import { parseBoard } from '../src/board/parse.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { parseActivity, renderTutorSection } from '../src/runtime/activity.ts';
import { bookGuideContext, gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { BookGuidePositionSchema, guideEnd, walkZones } from '../src/schema/index.ts';
import { askStudent } from './_book-student.mjs';

const string = { type: 'string' };
const { values } = parseArgs({ options: { pack: string, cases: string, out: string, replay: string,
  'live-brain': { type: 'boolean' }, 'max-calls': string, 'after-only': { type: 'boolean' } } });
const { pack, cases, out, replay, 'live-brain': live } = values;
assert(pack && cases && out, '需要 --pack、--cases 和 --out');
assert(!(replay && live), '离线复放不能同时请求模型');
const read = path => readFileSync(path, 'utf8');
const text = z.string().trim().min(1);
const input = z.strictObject({
  source: z.string().regex(/^[0-9a-f]{64}$/),
  trials: z.array(z.strictObject({
    zone: text, original: text, first: text, check: text,
    played: z.strictObject({
      method: text, clip: z.enum(['peek', 'hint', 'part']), closed: z.boolean(),
      pausedAt: z.int().positive().optional(), zone: text.optional(),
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
const teacher = renderTutorSection(parseActivity(read(new URL('../grades/grade-2/agents/chinese-tutor/activities/课本.md', import.meta.url))).activity);
assert(teacher);
const student = '模拟小学二年级孩子的第一答。看新题，自己试着用一两句话回答，讲出怎么想的。不会可以说不知道。只给孩子的原话。';

function prepare(t) {
  const matches = [];
  for (const page of unit.content.pages) walkZones(page.zones, zone => {
    if (zone.id === t.zone && (zone.teacher?.cues || zone.teacher?.prep)) matches.push({ page, zone });
  });
  assert.equal(matches.length, 1, '题区缺失或不唯一 ' + t.zone);
  const [{ page, zone }] = matches;
  const methods = zone.explanation?.methods ?? [];
  const lesson = unit.content.lessons.find(l => l.pages[0] <= page.page && page.page <= l.pages[1]);
  assert(lesson, '找不到题区所在课');
  const book = { id: '语文.pdf#试讲', kind: 'book', src: '语文.pdf', title: '语文试讲', pages: [page.page],
    layout: 'prose', cut: 40, pick: true };
  const sheet = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: book } });
  // 让程序真正在同课的题之间选择，不能先按预期题号缩小范围。用合成题名替代指向原文的索引。
  const zones = unit.content.pages.filter(p => lesson.pages[0] <= p.page && p.page <= lesson.pages[1]).map(p => {
    const items = [];
    walkZones(p.zones, z => {
      if (z.teacher?.cues || z.teacher?.prep) items.push({ ...z, label: z.kind === 'para' ? '阅读' : '本题', children: undefined });
    });
    return { page: p.page, zones: items };
  });
  const state = ['语文，课本第 ' + page.printed + ' 页。任务转述「' + t.original + '」。没有原页文字层，不能拿转述当原文定位或圈画。'];
  let frame;
  if (t.played) {
    assert(!t.fresh.length, '播放后追问只测老师');
    // 同页先听一题再问另一题。只从已收起的旧题还原定格，点开后的讲词仍取新题。
    const { method, clip, closed, pausedAt, zone: previous = zone.id } = t.played;
    assert(previous === zone.id || closed, '跨题先收起讲解');
    const prior = zones.find(p => p.page === page.page)?.zones.find(z => z.id === previous);
    const played = prior?.explanation?.methods.find(m => m.id === method);
    assert(played, '这页找不到指定的播放片段');
    const pages = [{ n: page.page, printed: page.printed, w: 1000, h: 1400, lines: [] }];
    const revision = kidBookLines(input.source, pages, zones).revision;
    const end = guideEnd(played.steps, 0, clip);
    assert(end && (!pausedAt || pausedAt <= end), '播放位置越界');
    const pos = BookGuidePositionSchema.parse({ base: book.id, revision, page: page.page, id: previous, method,
      clip, closed: closed || undefined, origin: 0, from: 0, audio: false, done: !pausedAt,
      step: pausedAt ? pausedAt - 1 : end - 1, fraction: pausedAt ? 0.5 : 1 });
    frame = bookGuideContext(pos, book.id, input.source, pages, zones);
    assert(frame, '无法还原定格');
    state.push(...frame.progress);
  }
  const offer = gardenOffer(t.first, zones, new Set(book.pages), frame);
  assert.equal(offer?.zone, t.zone, '题区不匹配：' + t.first);
  const src = { book: null, bookSubject: '语文', guideOptions: offer?.options,
    garden: offer?.options.length ? { base: book.id, choices: offer.choices } : undefined };
  const prompt = [...state, ...(offer?.notes ?? []), '孩子说「' + t.first + '」'].join('\n');
  return { prompt, sheet, src, methods, playing: t.played?.closed ? undefined : t.played };
}

function listen({ sheet, src, methods, playing }, reply) {
  const parsed = parseBoard(reply);
  const { section, why } = fitSection(parsed.section, sheet, src);
  const action = sectionActs(section).find(a => a.k === '气泡');
  const heard = { speech: section.lines.map(l => l.text).join(''), why, warnings: parsed.warnings, action };
  if (!action || action.char) return heard;
  const options = src.guideOptions;
  const i = options.findIndex(o => o.target.method === playing?.method);
  const wants = name => action.actions.includes(name);
  // 按孩子端的次序先选最短帮助。带编号的气泡也不能改变重听的范围。
  let target = action.target ?? options[i]?.target;
  let clip = 'part';
  if (wants('给点提示')) clip = target.peek ? 'peek' : 'hint';
  else if (!wants('讲一讲') && wants('换个讲法')) target = action.target ?? options[(i + 1) % options.length].target;
  else if (!wants('讲一讲') && wants('再听一遍')) {
    target = options[i].target;
    clip = playing.clip;
  }
  const method = methods.find(m => m.id === target.method);
  const end = guideEnd(method.steps, target.from, clip);
  assert(end, '所选讲法没有对应片段');
  const steps = method.steps.slice(target.from, end);
  return { ...heard, route: 'bubble', method: method.id, clip, end, piece: steps.map(s => s.say).join(''),
    paper: steps.findLast(s => s.paper)?.paper };
}

function problem(t, task, heard) {
  return ['原题是「' + t.original + '」', '你刚才说「' + t.first + '」',
    heard?.speech && '老师说「' + heard.speech + '」', heard?.piece && '点开后听到「' + heard.piece + '」', heard?.paper && '纸条上写着「' + heard.paper + '」',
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
  const result = { zone: t.zone, answer, heard, students: [] };
  results.push(result);
  const record = () => save('results', { digest, live: !!live, results });
  record();
  console.log(t.zone, heard.route ?? 'oral', heard.method ?? '', heard.clip ?? '');
  for (const [index, { task }] of t.fresh.entries()) for (const group of groups) {
    const prompt = problem(t, task, group === 'after' ? heard : undefined);
    result.students.push({ index, group, prompt, ...(live ? await ask(student, prompt) : {}) });
    record();
  }
}
