/** 用二上四题的讲法、停点和备课走一次老师选段到孩子收到按钮的过程。题名引用原 PDF，只替换题名和空白页，不读取家庭教材。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fitSection, sectionActs, type GuideOption, type LessonSource } from '../src/board/lesson-fit.ts';
import { lessonInit, lessonStep } from '../src/board/lesson.ts';
import { parseBoard } from '../src/board/parse.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { BookGuidePositionSchema, type BookGuidePosition, type BookPage, type Zone, type ZonePage } from '../src/schema/index.ts';

const file = new URL('../grades/grade-2/textbooks/统编语文二上-语文园地一五六八-四题.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const sha = content.source.sha256;
const questions = content.pages.flatMap(p => p.zones.flatMap(z => z.children ?? [])
  .filter(z => z.explanation).map(question => ({ p, question })));
assert.deepEqual(questions.map(q => q.question.id), ['11-3.1', '63-3.1', '78-2.1', '106-1.1']);
let groups = 0, methods = 0, observations = 0;

for (const { p, question } of questions) {
  const page = p.page, base = '语文.pdf#园地' + p.printed;
  const { id, role, kind, box, explanation, teacher } = question;
  assert.ok(explanation && teacher?.prep);
  // 备课故意倒序。讲法编号由讲稿决定，备课按 method 关联。
  const zone: Zone = { id, role, kind, box, explanation, teacher: { ...teacher, prep: [...teacher.prep].reverse() }, label: '园地第 1 题' };
  const zones: ZonePage[] = [{ page, zones: [zone] }];
  const pages: BookPage[] = [{ n: page, printed: p.printed, w: 1000, h: 1400, lines: [] }];
  const { revision, zones: child } = kidBookLines(sha, pages, zones);
  assert.equal(child[0].zones[0].teacher, undefined, '备课留给老师');
  const lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: base, src: '语文.pdf', title: '语文园地', pages: [page], layout: 'prose', cut: 40, pick: true,
  } } });
  const frame = (position: BookGuidePosition) => bookGuideContext(position, base, sha, pages, zones);
  const offer = (text: string, at?: ReturnType<typeof frame>) => gardenOffer(text, zones, new Set([page]), at);
  const buttons = (menu: ReturnType<typeof offer>, args: string, override: Partial<LessonSource> = {}, partial = false) => {
    const src: LessonSource = { book: null, bookSubject: '语文' };
    if (menu?.options.length) {
      src.garden = { base, choices: menu.choices };
      src.guideOptions = menu.options;
    }
    const raw = parseBoard('先看看。[[气泡 想试试吗？ ' + args + ']]\n', { partial });
    const { section } = fitSection(raw.section, lesson, { ...src, ...override });
    assert.equal(section.lines[0].text, '先看看。', '讲法编号和动作不能念给孩子');
    return sectionActs(section);
  };
  const all = explanation.methods;
  const topics = [...new Set(all.map(m => m.topic))];
  assert.deepEqual(teacher.prep.map(p => p.method).sort(), all.map(m => m.id).sort());
  assert.equal(gardenOffer('这道题不会。', zones, new Set()), undefined, '未点名，未看见题');
  if (topics.length > 1) {
    assert.equal(offer('这组怎么读？'), undefined);
    assert.equal(offer(topics.slice(0, 2).join('，') + '都不会。'), undefined, '点名两组时先请孩子选');
  }
  if (id === '63-3.1') {
    const slots = (text: string) => offer(text)?.options.map(o => o.slot);
    assert.equal(slots('行怎么读？'), undefined);
    assert.equal(slots('我没有听清楚。'), undefined, '不能误选「没有和沉没」');
    assert.deepEqual(slots('我没有看懂银行。'), [10, 11]);
    assert.deepEqual(slots('银行和飞行我还没有分清。'), [10, 11]);
    assert.deepEqual(slots('银行和飞行，我不想自己读。'), [10, 11]);
  }
  if (id === '78-2.1') {
    const menu = offer('吵、抄、炒，给点提示。')!;
    const src: LessonSource = { book: null, bookSubject: '语文', garden: { base, choices: [] }, guideOptions: menu.options };
    for (const partial of [true, false]) {
      const run = (action: string) => fitSection(parseBoard('先看看。[[气泡 ' + action + ']]\n\n哪里不一样？\n', { partial }).section, lesson, src).section;
      const invitation = run('给点提示 讲法2');
      assert.deepEqual(invitation.lines.map(l => l.text), ['先看看。'], '点开前不抢讲片段里的问题');
      assert.equal(sectionActs(invitation).length, partial ? 0 : 1);
      for (const arg of ['给点提示 讲法1', '想试试？ 听读音 抄', '再听一遍']) assert.equal(run(arg).lines.length, 2);
    }
  }
  if (id === '106-1.1') assert.equal(offer('请放一遍，别告诉我是哪一幅。')?.options.length, 2);
  for (const topic of topics) {
    groups++;
    const request = (topic ?? '这几幅图') + '，给我一点提示。';
    const first = offer(request);
    assert.ok(first, request);
    const slots = all.flatMap((m, i) => m.topic === topic ? [i + 1] : []);
    assert.deepEqual(first.options.map(o => o.slot), slots, '保留原题编号，不按组内重排');
    assert.deepEqual(first.choices, []);
    assert.equal(first.notes.length, slots.length + 1, '只给本组备课');
    const slot = slots[0], outside = all.findIndex(m => m.topic !== topic) + 1 || all.length + 1;
    const ask = '给点提示 讲法' + slot;
    for (const bad of ['讲一讲', '再听一遍', '给点提示 讲法' + outside, '给点提示 观察' + outside, '给点提示 讲法0', '讲一讲 讲法12', '讲一讲 讲法13']) {
      assert.deepEqual(buttons(first, bad), [], bad);
    }
    assert.deepEqual(buttons(first, ask, { bookSubject: '科学' }), []);
    assert.deepEqual(buttons(first, ask, { garden: { base: '另一课', choices: [] } }), []);
    assert.deepEqual(buttons(first, ask, {}, true), [], '流式回复不出选择');
    assert.deepEqual(buttons(first, '听读音 行 xíng'), [{ k: '气泡', text: '想试试吗？', actions: ['听读音'], char: '行', py: 'xíng' }]);
    const solo = offer(request + '先让我试试。');
    const tryAlone = id === '11-3.1' ? '我自己演一演。' : id === '63-3.1' ? '我自己试读。'
      : id === '78-2.1' ? '我想自己连一连。' : '我自己讲一讲。';
    assert.deepEqual(offer((topic ?? '这个故事') + '，' + tryAlone)?.options, []);
    assert.deepEqual(solo?.options, []);
    assert.deepEqual(buttons(solo, ask), []);
    const missing: Zone = { ...zone, teacher: { prep: teacher.prep.filter(p => p.method !== all[slot - 1].id) } };
    assert.equal(gardenOffer(request, [{ page, zones: [missing] }], new Set([page])), undefined, '缺备课不出按钮');

    for (const [i, option] of first.options.entries()) {
      methods++;
      const m = all[option.slot - 1], number = '讲法' + option.slot, target = { page, id, method: m.id, origin: 0, from: 0 };
      const { hintSteps, peekSteps, partSteps } = m.steps[0];
      assert.ok(hintSteps && partSteps === m.steps.length && hintSteps < partSteps, m.id);
      assert.deepEqual(option.target, target);
      assert.equal(option.hintStop, m.steps[hintSteps - 1].say);
      assert.equal(option.peekStop, peekSteps ? m.steps[peekSteps - 1].say : undefined);
      const prep = teacher.prep.find(p => p.method === m.id)!;
      for (const word of [number, m.name, prep.goal, prep.when, prep.needs, prep.hint, prep.stop, option.hintStop]) {
        assert.ok(first.notes[i + 1].includes(word), m.id + ' 的备课缺少 ' + word);
      }
      const bubble = { k: '气泡', text: '想试试吗？' };
      assert.deepEqual(buttons(first, '给点提示、讲一讲 ' + number), [{ ...bubble, actions: ['给点提示', '讲一讲'], target }]);
      assert.deepEqual(buttons(first, '给点提示、讲一讲 观察' + option.slot), peekSteps
        ? [{ ...bubble, actions: ['给点提示'], target: { ...target, peek: true } }] : []);
      const playing = BookGuidePositionSchema.parse({ ...target, base, revision, clip: 'part', step: 0, fraction: 0.5, done: false, audio: false });
      assert.ok(frame(playing)?.progress.join('').includes('停在第 1 步'));
      for (const change of [{ revision: '0000000000000000' }, { base: '另一课' }, { page: page + 1 }, { id: '另一题' },
        { method: '未安装' }, { origin: 1 }, { from: 1, step: 1 }, { done: true }, { step: partSteps }]) {
        assert.equal(frame({ ...playing, ...change }), undefined, m.id + JSON.stringify(change));
      }
      for (const clip of ['peek', 'hint', 'part'] as const) {
        const end: number | undefined = clip === 'peek' ? peekSteps : clip === 'hint' ? hintSteps : partSteps;
        if (!end) {
          assert.equal(frame({ ...playing, clip }), undefined, '未标观察段不能伪造定格');
          continue;
        }
        if (clip === 'peek') observations++;
        const done: BookGuidePosition = { ...playing, clip, step: end - 1, fraction: 1, done: true };
        const at = frame(done), cue = m.steps[end - 1];
        assert.ok(at);
        assert.ok(at.progress.join('').includes(cue.caption ?? cue.say));
        assert.ok(at.note.text.join('').includes(m.steps.at(-1)!.say), '眼前定格和完整备课分开');
        if (end < m.steps.length) assert.ok(!at.progress.join('').includes(m.steps.at(-1)!.say), '不要把后面的示范算进已播进度');
        assert.equal(frame({ ...done, step: end, done: false }), undefined, '不能越过停点');
        const next = offer('我没明白。', at);
        assert.deepEqual(next?.options.map(o => o.slot), slots);
        assert.deepEqual(buttons(next, '再听一遍'), [{ ...bubble, actions: ['再听一遍'] }]);
        assert.deepEqual(buttons(next, '给点提示 ' + number), [{ ...bubble, actions: ['给点提示'], target }]);
        assert.deepEqual(buttons(next, '讲一讲'), clip === 'part' ? [] : [{ ...bubble, actions: ['讲一讲'] }]);
        assert.deepEqual(buttons(next, '换个讲法'), slots.length > 1 ? [{ ...bubble, actions: ['换个讲法'] }] : []);
        assert.deepEqual(buttons(next, '换个讲法 ' + number), []);
        assert.deepEqual(buttons(next, '换个讲法 讲法' + outside), []);
        const other: GuideOption | undefined = first.options.find(o => o.slot !== option.slot);
        if (other) assert.deepEqual(buttons(next, '换个讲法 讲法' + other.slot), [{ ...bubble, actions: ['换个讲法'], target: other.target }]);
        const alone = offer('我自己读一读。', at);
        assert.deepEqual(alone?.choices, []);
        assert.deepEqual(buttons(alone, '再听一遍'), []);
        assert.deepEqual(buttons(alone, ask), []);
        const closed = frame({ ...done, closed: true });
        assert.ok(closed);
        const another = topics.find(t => t !== topic);
        if (another) {
          assert.equal(offer(another + '这组想看提示。', at), undefined);
          assert.equal(offer(another + '这组想看提示。', closed), undefined);
        }
        const after = offer('还想听一点。', closed);
        assert.deepEqual(after?.options, first.options, '收起后仍限原组，可从头点提示或完整讲解');
        assert.deepEqual(buttons(after, '再听一遍'), []);
        assert.deepEqual(buttons(after, '讲一讲 ' + number), [{ ...bubble, actions: ['讲一讲'], target }]);
      }
    }
  }
}
assert.deepEqual([groups, methods, observations], [17, 20, 7]);
