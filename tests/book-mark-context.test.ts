/** 老师看到的原图圈选。用课本样包核对每个小问的手势和随书讲解的停点，圈图不能提前露出写数。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { cutPracticeNote, practiceContext } from '../src/runtime/context/book-explanation.ts';
import { type BookCutAction, type Lesson, type PageSource, type Zone } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8')), sha = content.source.sha256;
function pick(id: string, start = 0) {
  const sheet = content.pages.find(p => p.printed === Number(id.split('-')[0]))!;
  const { kind, box, regions, explanation, teacher } = sheet.zones.flatMap(z => [z, ...(z.children ?? [])]).find(z => z.id === id)!;
  assert.ok(explanation);
  const zone: Zone = { id, kind, box, regions, explanation, teacher, label: '原图圈选' };
  const zones = [{ page: sheet.page, zones: [zone] }], pages = [{ n: sheet.page, printed: sheet.printed, w: 1000, h: 1400, lines: [] }];
  const revision = kidBookLines(sha, pages, zones).revision;
  const page: PageSource = {
    kind: 'book', id: '数学.pdf#' + sheet.page, src: '数学.pdf', title: '数学', pages: [sheet.page], cut: 0, layout: 'math', pick: false,
    notebook: { source: sha, tops: [0] },
  };
  const question = { zone: id, page: sheet.page, box, start }, key = practiceKey(question);
  const { where, cut, reference } = practiceContext(question, zones, 0)!;
  assert.ok(cut?.mode === 'mark');
  assert.match(where, /圈一圈/u);
  function step(l: Lesson, action: BookCutAction) {
    const next = lessonStep(l, { t: 'cut', key, revision, action });
    assert.notEqual(next, l);
    return next;
  }
  const mark = (l: Lesson, ...indices: number[]) => step(l, { op: 'mark', indices });
  const open = (l = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } })) =>
    step(lessonStep(l, { t: 'practice', question }), { op: 'open', tool: cut });
  function note(l: Lesson, moves?: number) {
    const state = lessonPage(l)!.kid.cuts![key];
    return cutPracticeNote(state, cut!, undefined, { moves: moves ?? state.moves, open: state.open });
  }
  return { where, reference, note, step, mark, open };
}

const calendar = pick('74-1.2'), two = pick('74-1.2', 1), three = pick('74-1.2', 3);
const first = calendar.mark(calendar.open(), 4, 3, 2);
assert.match(calendar.note(first), /日历圈排，孩子的圈图正在显示.*圈第5、4、3排。最后圈了2个完整星期.*第5排只有29、30日，共2天.*第1、2排还没圈/u);
assert.match(two.note(two.open(first)), /孩子还没圈过/u);
assert.match(three.note(three.mark(three.open(first), 0, 1, 2)), /最后圈了3个完整星期。按圈的先后是第1、2、3排。第4、5排还没圈/u);
check('日历各问单独留圈，末排两天不凑成一个星期', true);

const keys = pick('76-1.2');
let row = keys.mark(keys.open(), 6);
for (const i of [0, 1, 2, 3, 4, 5]) row = keys.mark(row, i);
assert.match(keys.note(row), /孩子最近6步.*最后圈了7组琴键。按圈的先后是第7、1、2、3、4、5、6组琴键/u);
assert.doesNotMatch(keys.note(row), /独立|答对|49|35/u);
check('最近六步以外圈的琴键也算在留下的圈里', true);

const fish = pick('79-1.2'), blocks = pick('79-1.2', 2);
assert.match(fish.where, /一排小鱼/u);
assert.match(blocks.where, /一排积木/u);
assert.doesNotMatch(fish.reference, /六十三/u);
assert.doesNotMatch(blocks.reference, /四十二/u);
const a = fish.mark(fish.open(), 2), b = fish.mark(a, 1, 2, 3), c = fish.mark(b, 3, 4, 5);
assert.match(fish.note(c), /圈第3条鱼 → 圈第2、4条鱼 → 取消第4条鱼的圈。最后圈了2条鱼。按圈的先后是第3、2条鱼。第1、4、5、6条鱼还没圈/u);
assert.equal(fish.note(c, 2), fish.note(b));
const back = fish.step(c, { op: 'undo' });
assert.match(fish.note(back), /退一步，恢复第3、2、4条鱼。最后圈了3条鱼/u);
assert.match(fish.note(fish.step(back, { op: 'reset' })), /重来。最后图上没有圈/u);
assert.match(blocks.note(blocks.mark(blocks.open(back), 6, 5)), /积木圈组.*圈第7、6组积木。最后圈了2组积木/u);
check('划过已圈和未圈的地方只报实际变动，撤回、重来、定格和换图各看当时留下的圈', true);

const road = pick('80-1.1');
const trees = road.mark(road.open(), 9, 10), mixed = road.mark(road.mark(trees, 0, 1, 2), 18);
assert.match(road.note(trees), /圈第1、2棵树。最后圈了2棵树、0段路/u);
assert.match(road.note(mixed), /圈第10棵树。最后圈了3棵树、3段路。按圈的先后是第1、2棵树、第1、2、3段路、第10棵树。第4、5、6、7、8、9段路、第3、4、5、6、7、8、9棵树还没圈/u);
check('树和路段分别计数，交替圈选保留顺序', true);
done();
