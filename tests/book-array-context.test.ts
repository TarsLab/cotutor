/** 「圈一圈」的两道例题。老师要分清同一幅方格图的不同小问、孩子留下的圈和提问时随书讲解刚标亮的组。 */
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
const sha = content.source.sha256;
function question(id: string, start: number) {
  const sheet = content.pages.find(p => p.zones.some(z => z.id === id))!;
  const { kind, box, regions, explanation, teacher } = sheet.zones.find(z => z.id === id)!;
  assert.ok(explanation);
  const zone: Zone = { id, kind, box, regions, explanation, teacher, label: '方格例题' };
  const zones = [{ page: sheet.page, zones: [zone] }], pages = [{ n: sheet.page, printed: sheet.printed, w: 1000, h: 1400, lines: [] }];
  const revision = kidBookLines(sha, pages, zones).revision;
  const page: PageSource = {
    kind: 'book', id: '数学.pdf#' + sheet.page, src: '数学.pdf', title: '方格', pages: [sheet.page], cut: 0, layout: 'math', pick: false,
    notebook: { source: sha, tops: [0] },
  };
  const q = { zone: id, page: sheet.page, box, start }, key = practiceKey(q);
  const { where, cut: tool, options, reference } = practiceContext(q, zones, 0)!;
  assert.ok(tool?.mode === 'array');
  function step(l: Lesson, action: BookCutAction) {
    const next = lessonStep(l, { t: 'cut', key, revision, action });
    assert.notEqual(next, l);
    return next;
  }
  const band = (l: Lesson, axis: 'row' | 'column', index: number) => step(l, { op: 'band', axis, index });
  const open = (l = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } })) =>
    step(lessonStep(l, { t: 'practice', question: q }), { op: 'open', tool });
  function note(l: Lesson, moves?: number, guide = false) {
    const state = lessonPage(l)!.kid.cuts![key];
    return cutPracticeNote(state, tool!, undefined, guide, options, { moves: moves ?? state.moves, open: state.open });
  }
  function screen(clip: 'part' | 'hint' | 'peek', offset: number, fraction = 1, slot = 1) {
    const { method, from } = options.find(o => o.slot === slot)!.target, step = from + offset;
    const end = guideEnd(explanation!.methods[slot - 1].steps, from, clip);
    return bookGuideContext({
      base: page.id, revision, page: sheet.page, id, method, from, step, origin: start,
      fraction, clip, audio: false, done: step + 1 === end && fraction === 1,
    }, page.id, sha, pages, zones)!.progress.join('');
  }
  return { key, where, tool, reference, note, step, band, open, screen };
}

const total = question('81-2', 0), eight = question('81-2', 2), seven = question('81-2', 4);
const picture = question('82-1', 0), nine = question('82-1', 1), six = question('82-1', 3);
for (const q of [total, eight, seven, picture, nine, six]) {
  assert.match(q.where, /圈一圈/u);
  assert.doesNotMatch(q.where, /按[行列]分|每组|填|等于/u);
  assert.deepEqual(Object.keys(q.tool).sort(), q === total ? ['height', 'mode', 'width'] : ['each', 'height', 'mode', 'width']);
}
assert.deepEqual([total, eight, seven, picture, nine, six].map(q => q.tool.each), [undefined, 8, 7, 9, 9, 6]);
assert.match(total.where, /看方格求总数/u);
assert.match(total.reference, /七八五十六.*原图8行7列.*按列分，7组，每组8格/u);
assert.doesNotMatch(total.reference, /除以/u);
assert.match(eight.where, /五十六除以八/u);
assert.match(eight.reference, /按列分，7组，每组8格/u);
assert.doesNotMatch(eight.reference, /五十六除以七|按行分/u);
assert.match(seven.reference, /五十六除以七.*按行分，8组，每组7格/u);
assert.notEqual(picture.key, nine.key);
for (const q of [picture, nine]) assert.match(q.reference, /原图6行9列.*按行分，6组，每组9格/u);
assert.match(six.reference, /五十四除以六.*按列分，9组，每组6格/u);
assert.doesNotMatch(six.reference, /五十四除以九|按行分/u);
check('六个入口按本问核对组数和每组格数，孩子的教具只带原图行列数和题目给出的条件', true);

const start = eight.open();
assert.match(eight.note(start), /方格分组，孩子的圈图正在显示。原图8行7列。本问给定每组8格。孩子还没圈过/u);
const rows = eight.band(eight.band(start, 'row', 2), 'row', 0);
const changed = eight.band(rows, 'column', 1), back = eight.step(changed, { op: 'undo' });
assert.match(eight.note(changed), /圈第3行 → 圈第1行 → 改为竖着圈第2列。最后竖着圈了1组，每组8格/u);
assert.match(eight.note(back), /退一步，恢复第3、1行。最后横着圈了2组，每组7格。按圈的先后是第3、1行。第2、4、5、6、7、8行还没圈/u);
assert.equal(eight.note(back, 2), eight.note(rows));
const one = eight.band(back, 'row', 2), none = eight.band(one, 'row', 0);
assert.match(eight.note(none), /取消第3行的圈 → 取消第1行的圈。最后图上没有圈/u);
assert.doesNotMatch(eight.note(none), /还没圈过|答错|不懂|算法|独立|掌握/u);
const reset = eight.step(one, { op: 'reset' });
assert.match(eight.note(eight.step(reset, { op: 'undo' })), /重来 → 退一步，恢复第1行。最后横着圈了1组，每组7格/u);
assert.match(eight.note(eight.step(one, { op: 'close' })), /孩子的圈图已收起.*最后横着圈了1组/u);
check('按手势留下的顺序报行列，换向、撤回、取消和重来都看当时留下的图', true);

let columns = six.open();
for (const i of [8, 1, 3, 6, 0, 5, 7, 2]) columns = six.band(columns, 'column', i);
assert.match(six.note(columns), /最近6步.*最后竖着圈了8组，每组6格。按圈的先后是第9、2、4、7、1、6、8、3列。第5列还没圈/u);
const full = six.band(columns, 'column', 4);
assert.match(six.note(full), /最后竖着圈了9组，每组6格.*所有方格都圈到了/u);
assert.doesNotMatch(six.note(full), /答对|答数|等于|54|六九|会做|独立/u);
assert.match(six.note(six.band(full, 'row', 5)), /改为横着圈第6行。最后横着圈了1组，每组9格/u);
check('只复述最近六次操作，九列仍按保留顺序核对，圈全也不替孩子报得数', true);

const hint = { t: 'guided', key: eight.key, method: '想乘法', help: 'hint' } as const;
const helped = lessonStep(lessonStep(rows, hint), { ...hint, done: true });
const next = eight.band(helped, 'column', 5);
assert.match(eight.note(next), /本小问还没有播放记录.*圈第3行.*「想乘法」提示播完.*改为竖着圈第6列/u);
assert.doesNotMatch(eight.note(next, 2), /提示播完|第6列/u);
const other = seven.band(seven.open(next), 'row', 1);
assert.match(seven.note(other), /本小问还没有播放记录.*圈第2行。最后横着圈了1组，每组7格/u);
assert.doesNotMatch(seven.note(other), /想乘法|圈第6列/u);
let finished = lessonStep(lessonStep(eight.band(start, 'column', 1), hint), { ...hint, done: true });
for (const index of [0, 2, 3, 4, 5, 6]) finished = eight.band(finished, 'column', index);
assert.match(eight.note(finished), /本小问还没有播放记录时，孩子已圈了第2列。孩子最近6步.*「想乘法」提示播完.*最后竖着圈了7组/u);
assert.doesNotMatch(eight.note(finished), /独立|照着示范/u);
assert.equal(practiceOffer('我想自己圈一圈。', true).holdHelp, true);
assert.equal(practiceOffer('我自己圈了，还是不会。', true).automatic, true);
check('操作前后的帮助分别说，同图另一问不带入原来圈过的列和听过的提示', true);

assert.match(picture.screen('peek', 0), /只播放观察段.*方格观察段中，标亮第1行，1组，每组9格/u);
assert.match(picture.screen('hint', 1), /只播放提示.*标亮了五十四除以九.*方格提示中，标亮第1行，1组，每组9格/u);
assert.match(eight.screen('hint', 0), /方格提示中，标亮第1列，1组，每组8格/u);
assert.doesNotMatch(eight.screen('hint', 0), /7组|七组|七八五十六|第2列|已示范写入/u);
assert.match(eight.screen('hint', 0, 1, 2), /盖住一个因数.*标亮了五十六除以八/u);
assert.doesNotMatch(eight.screen('hint', 0, 1, 2), /标亮第|每组|方格提示中/u);
check('观察段和提示只写眼前的一组，换到想乘法只留算式亮框', true);

const halfway = eight.screen('part', 1, .5);
assert.match(halfway, /标亮了五十六除以八.*方格示范中，标亮第1、2、3、4列，4组，每组8格/u);
assert.doesNotMatch(halfway, /方格第五列|第1、2、3、4、5|孩子最近/u);
assert.match(eight.note(rows, 2, true), /眼前是随书讲解，孩子的圈图暂时收起.*最后横着圈了2组，每组7格/u);
assert.match(eight.screen('part', 1), /标亮第1、2、3、4、5、6、7列，7组，每组8格/u);
assert.match(seven.screen('part', 1), /标亮第1、2、3、4、5、6、7、8行，8组，每组7格/u);
assert.match(six.screen('part', 1, .5), /标亮第1、2、3、4、5列，5组，每组6格/u);
check('演示中提问只数当时实际标亮的行列。孩子的图另说，即使和演示方向相反也能保留', true);
done();
