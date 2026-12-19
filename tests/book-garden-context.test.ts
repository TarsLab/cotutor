/** 荷叶、梅花的几个小问共用图。用随书讲稿和实际课状态核对操作、帮助和定格，避免把印红或示范算进孩子动手的部分。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutStateKey, lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, cutPracticeNote, practiceContext, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import { guideEnd, type BookCutAction, type Lesson, type PageSource, type Zone } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8')), sha = content.source.sha256;
function pick(id: '74-1.3' | '77-1', start: number) {
  const sheet = content.pages.find(p => p.printed === (id === '74-1.3' ? 74 : 77))!;
  const { kind, box, regions, explanation, teacher } = sheet.zones.flatMap(z => [z, ...(z.children ?? [])]).find(z => z.id === id)!;
  assert.ok(explanation);
  const zone: Zone = { id, kind, box, regions, explanation, teacher, label: id === '74-1.3' ? '荷叶' : '梅花' };
  const zones = [{ page: sheet.page, zones: [zone] }], pages = [{ n: sheet.page, printed: sheet.printed, w: 1000, h: 1400, lines: [] }];
  const revision = kidBookLines(sha, pages, zones).revision;
  const page: PageSource = {
    kind: 'book', id: '数学.pdf#' + sheet.page, src: '数学.pdf', title: '数学', pages: [sheet.page], cut: 0, layout: 'math', pick: false,
    notebook: { source: sha, tops: [0] },
  };
  const q = { zone: id, page: sheet.page, box, start }, key = practiceKey(q);
  const { where, cut, cutOptions, options, reference } = practiceContext(q, zones, 0)!;
  function state(l: Lesson) {
    const { kid } = lessonPage(l)!;
    return kid.cuts?.[cutStateKey(kid, q)];
  }
  function step(l: Lesson, action: BookCutAction) {
    const next = lessonStep(l, { t: 'cut', key, revision, action });
    assert.notEqual(next, l);
    return next;
  }
  function open(l = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } })) {
    const next = lessonStep(l, { t: 'practice', question: q });
    return state(next)?.open ? next : step(next, { op: 'open', tool: cut });
  }
  function note(l: Lesson, moves?: number, guide = false) {
    const s = state(l)!;
    return cutPracticeNote(s, cut!, undefined, guide, cutOptions, { moves: moves ?? s.moves, open: s.open });
  }
  function hint(l: Lesson, method: string) {
    const event = { t: 'guided', key, method, help: 'hint' } as const;
    return lessonStep(lessonStep(l, event), { ...event, done: true });
  }
  function screen(clip: 'part' | 'hint', offset: number, fraction = 1, slot = 1) {
    const { method, from } = options.find(o => o.slot === slot)!.target, step = from + offset;
    const end = guideEnd(explanation!.methods[slot - 1].steps, from, clip);
    return bookGuideContext({
      base: page.id, revision, page: sheet.page, id, method, from, step, origin: start,
      fraction, clip, audio: false, done: step + 1 === end && fraction === 1,
    }, page.id, sha, pages, zones)!.progress.join('');
  }
  return { where, cut, options, reference, note, step, open, screen, hint };
}

const six = pick('74-1.3', 0), three = pick('74-1.3', 2), four = pick('74-1.3', 4);
assert.match(six.where, /七乘六.*连一连.*共用一幅图/u);
assert.match(three.reference, /七乘三.*二十一/u);
assert.doesNotMatch(three.reference, /四十二|二十八/u);
assert.match(six.note(six.open()), /荷叶连线，孩子的连线图正在显示.*孩子还没连过线/u);
const one = six.step(six.open(), { op: 'link', leaf: 0, flower: 0 });
const two = three.step(three.hint(three.open(one), '连线'), { op: 'link', leaf: 1, flower: 0, reverse: true });
assert.match(three.note(two), /选中「七乘六」，本小问还没有播放记录.*七乘六连到21的莲花.*选中「七乘三」，「连线」提示播完.*从21的莲花反找七乘三/u);
assert.match(three.note(two), /七乘六、七乘三都连到21的莲花。七乘四、七乘二、七乘五还没连/u);
assert.equal(three.note(two, 1), six.note(one));
assert.doesNotMatch(three.note(two), /四十二|42|连错|正确|独立|掌握/u);
check('连线可从莲花出发。两个小问共用一朵花，照写去处和未连的荷叶，帮助只标当时那一问', true);

const change = four.step(four.open(two), { op: 'link', leaf: 0, flower: 1 });
assert.match(four.note(change), /选中「七乘四」，本小问还没有播放记录.*七乘六从21的莲花改连到42的莲花/u);
const remove = four.step(change, { op: 'link', leaf: 0, flower: 1 });
assert.match(four.note(remove), /取消七乘六到42的莲花的连线。最后七乘三连到21的莲花。七乘六、七乘四、七乘二、七乘五还没连/u);
const undo = four.step(remove, { op: 'undo' });
assert.match(four.note(undo), /退一步。最后七乘三连到21的莲花，七乘六连到42的莲花/u);
const clear = four.step(undo, { op: 'reset' });
assert.match(four.note(clear), /重来。最后图上没有连线/u);
const reverseCancel = four.step(four.step(clear, { op: 'undo' }), { op: 'link', leaf: 1, flower: 0, reverse: true });
assert.match(four.note(reverseCancel), /从21的莲花反找七乘三，取消这条线。最后七乘六连到42的莲花/u);
assert.match(four.note(four.step(reverseCancel, { op: 'close' })), /孩子的连线图已收起/u);
let all = four.open(two);
for (const [leaf, flower] of [[2, 3], [3, 4], [4, 2]]) all = four.step(all, { op: 'link', leaf, flower });
assert.match(four.note(all), /最后七乘六、七乘三都连到21的莲花.*七乘四连到28的莲花.*每片荷叶都连了线/u);
assert.doesNotMatch(four.note(all), /一一对应|连对|全对|还没连/u);
check('按实际动过的荷叶说改连、取消与撤回，不能拿正在选中的算式代替这片荷叶', true);

assert.doesNotMatch(three.screen('hint', 0), /已经连好|42的莲花|七乘六|21的莲花/u);
assert.match(three.screen('part', 1), /已经连好七乘三到21的莲花/u);
assert.doesNotMatch(three.screen('part', 1), /七乘六|42的莲花/u);
assert.match(three.note(two, undefined, true), /眼前是随书讲解，孩子的连线图暂时收起.*七乘六、七乘三都连到21的莲花/u);
check('单问讲解只画这一条线，提示没有连线，孩子自己的多条线单独保留', true);

const first = pick('77-1', 0), second = pick('77-1', 1), third = pick('77-1', 3);
assert.equal(pick('77-1', 17).cut, undefined);
assert.match(first.where, /第一朵的九瓣.*染一染.*共用一幅图/u);
assert.deepEqual(first.options.map(o => o.target.method), ['数九']);
assert.deepEqual(third.options.map(o => o.target.method), ['数九', '凑十']);
assert.match(second.note(second.open()), /梅花染色，孩子的梅花图正在显示。每朵9瓣。第1朵是书上印红的。孩子还没染过花瓣/u);
let petals = second.open();
for (const petal of [2, 0, 5, 8, 7, 6, 4, 1]) petals = second.step(petals, { op: 'petal', flower: 1, petal });
assert.match(second.note(petals), /最近8步.*依次染红第2朵第3、1、6、9、8、7、5、2瓣.*第2朵染了8瓣，第4瓣还空着/u);
const full = second.step(second.hint(petals, '数九'), { op: 'petal', flower: 1, petal: 3 });
assert.match(second.note(full), /本小问还没有播放记录.*第3、1、6、9、8、7、5、2瓣.*「数九」提示播完.*染红第2朵第4瓣。最后孩子染满了第2朵/u);
assert.equal(second.note(full, 8), second.note(petals));
assert.doesNotMatch(second.note(full), /孩子染满了第1|十八|口诀|学会|独立/u);
check('逐瓣染满一朵按原顺序交代，印红的第一朵、提示前染的八瓣和提示后补的一瓣分开说', true);

const cleared = second.step(full, { op: 'bloom', flower: 1 });
assert.match(second.note(cleared), /点「擦整朵」清空第2朵。最后没有留下孩子染的红瓣/u);
const restored = second.step(cleared, { op: 'undo' });
const erase = second.step(restored, { op: 'petal', flower: 1, petal: 3 });
assert.match(second.note(erase), /退一步 → 擦去第2朵第4瓣.*第2朵染了8瓣，第4瓣还空着/u);
const filled = second.step(erase, { op: 'bloom', flower: 1 });
const another = third.step(third.hint(third.open(filled), '凑十'), { op: 'bloom', flower: 2 });
const returned = first.open(another);
assert.match(first.note(returned), /点「染整朵」补满第2朵.*选中「第3朵」，「凑十」提示播完.*点「染整朵」补满第3朵。最后孩子染满了第2、3朵/u);
assert.doesNotMatch(first.note(returned), /片段未核实|孩子染满了第1/u);
assert.match(first.note(first.step(returned, { op: 'reset' })), /第1朵是书上印红的.*最后没有留下孩子染的红瓣/u);
check('整朵和单瓣分别记录。回到没有凑十讲法的第一问，仍能核对先前听过凑十的那一步', true);

let long = third.open();
for (const flower of [3, 2, 4]) for (let petal = 0; petal < 9; petal++) long = third.step(long, { op: 'petal', flower, petal });
assert.match(third.note(long), /最近20步.*依次染红第4朵第8、9瓣 → 依次染红第3朵第1、2、3、4、5、6、7、8、9瓣.*最后孩子染满了第3、4、5朵，第2、6、7、8、9朵还空着/u);
assert.match(third.note(long, 10), /最近3步.*第4朵第8、9瓣 → 染红第3朵第1瓣.*最后孩子染满了第4朵，第3朵染了1瓣/u);
assert.equal(third.note(long, 7), '没有核对到提问时的摆法。');
check('连续染色超过二十步后，过程按实际保留的步骤说，提问时还没染的花不能补算', true);

assert.match(second.screen('hint', 0, .4), /梅花提示中，第1朵是书上印红的，第2朵染了4瓣/u);
assert.doesNotMatch(second.screen('hint', 0, .4), /染满了第2朵|已涂红|第二朵的九瓣|二九十八/u);
assert.match(third.screen('part', 0, .5), /梅花示范中，第1朵是书上印红的，染满了第2朵，第3朵染了5瓣/u);
assert.match(third.screen('part', 1), /标亮了数轴上的二十七.*染满了第2、3朵/u);
assert.match(third.note(another, undefined, true), /眼前是随书讲解，孩子的梅花图暂时收起.*最后孩子染满了第2、3朵/u);
assert.match(third.screen('hint', 0, 1, 2), /标亮了第一朵的九瓣、第二朵的九瓣、第三朵的九瓣/u);
assert.doesNotMatch(third.screen('hint', 0, 1, 2), /梅花提示中|染满|已涂红/u);
for (const text of ['让我自己连一连。', '我想自己染一染。']) assert.equal(practiceOffer(text, true).holdHelp, true);
assert.equal(practiceOffer('我自己染了，还是不会。', true).automatic, true);
check('中途定格只数眼前的红瓣。凑十保留原亮框，孩子想继续动手时等他说', true);
done();
