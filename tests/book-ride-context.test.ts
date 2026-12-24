/** 课本第 83 页换车。老师既要看见孩子保留的乘客来源和座位，也要知道提问时播到哪儿，不能把两幅图合起来数。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { cutPracticeNote, practiceContext, wantsSolo } from '../src/runtime/context/book-explanation.ts';
import { type BookCutAction, type Lesson, type PageSource, type Zone } from '../src/schema/index.ts';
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
assert.equal(wantsSolo('我想自己换一换。'), true);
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
function note(l: Lesson, moves = state(l).moves) {
  return cutPracticeNote(state(l), tool, undefined, { moves, open: state(l).open });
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

done();
