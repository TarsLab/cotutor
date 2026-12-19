/** 课本第 83 页换车。老师既要看见孩子保留的乘客来源和座位，也要知道提问时播到哪儿，不能把两幅图合起来数。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, cutPracticeNote, practiceContext, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import { guideEnd, type BookCutAction, type Lesson, type PageSource, type Zone } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const sheet = content.pages.find(p => p.printed === 83)!;
const { kind, id, box, explanation, teacher } = sheet.zones.find(z => z.id === '83-1')!;
const zone: Zone = { kind, id, box, explanation, teacher, label: '摩天轮和碰碰车' };
const zones = [{ page: sheet.page, zones: [zone] }], pages = [{ n: sheet.page, printed: 83, w: 1000, h: 1400, lines: [] }];
const revision = kidBookLines(content.source.sha256, pages, zones).revision;
const question = { zone: id, page: sheet.page, box, start: 0 }, key = practiceKey(question);
const context = practiceContext(question, zones, 0)!, tool = context.cut!;
assert.deepEqual(tool, { mode: 'ride', cabins: 3, each: 4, seats: 2 });
assert.match(context.where, /换一换/u);
assert.doesNotMatch(context.where, /12人|6辆/u);
assert.match(context.reference, /第一问求总人数，共12人。第二问求车数，至少要6辆车/u);
for (const start of [1, 3, 4]) {
  const sub = practiceContext({ ...question, start }, zones, 0)!;
  assert.equal(sub.cut, undefined);
  assert.doesNotMatch(sub.where, /换一换/u);
}
assert.equal(practiceOffer('我想自己换一换。', true).holdHelp, true);
check('只有整题入口能动手。第一问的人和第二问的车在备课里分开核对', true);

const page: PageSource = {
  kind: 'book', id: '数学.pdf#88', src: '数学.pdf', title: '第83页', pages: [sheet.page], cut: 0, layout: 'math', pick: false,
  notebook: { source: content.source.sha256, tops: [0] },
};
const ready = lessonStep(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } }), { t: 'practice', question });
function step(l: Lesson, action: BookCutAction) {
  const next = lessonStep(l, { t: 'cut', key, revision, action });
  assert.notEqual(next, l);
  return next;
}
const start = step(ready, { op: 'open', tool });
const ride = (l: Lesson, cabin: number, car: number) => step(l, { op: 'ride', cabin, car });
const state = (l: Lesson) => lessonPage(l)!.kid.cuts![key];
function note(l: Lesson, moves = state(l).moves, guide = false) {
  return cutPracticeNote(state(l), tool, undefined, guide, context.options, { moves, open: state(l).open });
}

assert.match(note(start), /换乘，孩子的换乘图正在显示.*每舱4人，每辆车坐2人.*还没开始换车/u);
const one = ride(start, 0, 0);
const mixed = ride(step(ride(one, 1, 0), { op: 'car' }), 0, 1);
assert.match(note(mixed), /第1舱1人上第1辆车 → 第2舱1人上第1辆车 → 添1辆空车 → 第1舱1人上第2辆车/u);
assert.match(note(mixed), /从原舱直接上车.*3人已上车，各舱依次还剩2、3、4人.*2辆车有人坐，其中1辆坐满/u);
assert.match(note(mixed), /第1舱有2人坐在第1、2辆车，第2舱有1人坐在第1辆车/u);
assert.doesNotMatch(note(mixed), /算法|乘法|除法|先总数|一舱换两辆|独立|掌握/u);
check('直接上车可以混坐，逐车数乘客、逐舱看去处，不推测孩子用了哪种算法', true);

const later = step(mixed, { op: 'gather' });
assert.match(note(later), /已有3人上车，才把剩下的人集中到等候区.*3人已上车，等候区还有9人/u);
assert.match(note(ride(later, 1, 1)), /原第2舱1人从等候区上第2辆车.*4人已上车，等候区还有8人/u);
assert.doesNotMatch(note(later, state(mixed).moves), /等候区|一起下车/u);
const reset = step(later, { op: 'reset' });
const nowFirst = step(reset, { op: 'gather' });
const restored = step(step(nowFirst, { op: 'undo' }), { op: 'undo' });
assert.match(note(restored), /已有3人上车，才把剩下的人集中到等候区/u);
assert.doesNotMatch(note(restored), /先一起下车，再从等候区上车/u);
assert.match(note(step(restored, { op: 'undo' })), /从原舱直接上车/u);
check('中途才集中、重来后先集中、退回原来的摆法，按有效步骤说清先后', true);

let all = step(start, { op: 'gather' });
for (let i = 0; i < 12; i++) {
  if (i && i % 2 === 0) all = step(all, { op: 'car' });
  all = ride(all, Math.floor(i / 4), Math.floor(i / 2));
}
const extra = step(all, { op: 'car' });
assert.match(note(extra), /先一起下车，再从等候区上车。最后12人全部上车。6辆车有人坐，其中6辆坐满，另有1辆空车/u);
assert.match(note(extra), /第1舱有4人坐在第1、2辆车.*第3舱有4人坐在第5、6辆车/u);
assert.match(note(step(extra, { op: 'close' })), /孩子的换乘图已收起/u);
const spread = ride(step(step(all, { op: 'undo' }), { op: 'car' }), 2, 6);
assert.match(note(spread), /12人全部上车。7辆车有人坐，其中5辆坐满，没有空车。按车号依次坐了2、2、2、2、2、1、1人/u);
assert.doesNotMatch(note(spread), /需要7辆|至少要7辆|都坐满/u);
let old = extra;
for (let i = 0; i < 2; i++) old = step(step(old, { op: 'reset' }), { op: 'undo' });
assert.match(note(old), /看不出当时已有几人上车.*12人全部上车/u);
assert.doesNotMatch(note(old), /先一起下车，再从等候区上车/u);
check('满车和空车分别数。集中时的记录已经截掉，就只说能核实的摆法', true);

const [main, other] = explanation!.methods;
function screen(method: typeof main, index: number, fraction = 1, clip: 'hint' | 'part' = 'part', closed?: true) {
  const end = guideEnd(method.steps, 0, clip);
  return bookGuideContext({
    base: page.id, revision, page: sheet.page, id, method: method.id, from: 0, step: index, origin: 0,
    fraction, clip, closed, audio: false, done: index + 1 === end && fraction === 1,
  }, page.id, content.source.sha256, pages, zones)!.progress.join('');
}
for (const method of [main, other]) {
  assert.match(screen(method, 0, 1, 'hint'), /只播放提示.*定格画面上.*换乘提示中，还没有人上车/u);
  assert.match(screen(method, 0, 1, 'hint', true), /收起前的提示中.*换乘提示中，还没有人上车/u);
  assert.doesNotMatch(screen(method, 0, 1, 'hint'), /12人|6辆|孩子最近|换乘示范中/u);
}
assert.match(screen(main, 3, 0), /换乘示范中，还没有人上车，等候区还有12人/u);
assert.match(screen(main, 3, .5), /换乘示范中，1人已上车，等候区还有11人/u);
assert.match(screen(main, 4), /6人已上车，等候区还有6人.*3辆车有人坐/u);
assert.match(screen(other, 1, .5), /2人已上车，各舱依次还剩2、4、4人/u);
assert.match(screen(other, 1), /4人已上车，各舱依次还剩0、4、4人.*2辆车有人坐/u);
assert.match(screen(other, 2), /8人已上车，各舱依次还剩0、0、4人/u);
for (const method of [main, other])
  assert.match(screen(method, method.steps.length - 1), /12人全部上车。6辆车有人坐，其中6辆坐满/u);
check('两种讲法的提示都停在上车前。主法先集中，备选逐舱换，按当时播到的座位还原', true);

const during = note(mixed, state(mixed).moves, true);
assert.match(during, /眼前是随书讲解，孩子的换乘图暂时收起.*3人已上车/u);
assert.doesNotMatch(during, /12人全部上车|6辆车有人坐/u);
const hint = { t: 'guided', key, method: other.id, help: 'hint' } as const;
const resumed = ride(lessonStep(lessonStep(mixed, hint), { ...hint, done: true }), 0, 1);
assert.match(note(resumed), /还没有播放记录.*第1舱1人上第2辆车.*「一舱换两辆」提示播完.*第1舱1人上第2辆车/u);
assert.doesNotMatch(note(resumed, state(mixed).moves), /提示播完/u);
check('看演示时提问，孩子的车单独交代。听过提示再继续，不能倒推前面的操作得过帮助', true);
done();
