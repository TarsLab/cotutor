/** 同一题可以有多种数法。用样包和服务端实际落下的每一步核对老师收到的局部变化。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutStateKey, lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { cutPracticeFocus, cutPracticeNote, practiceContext, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import { practiceTurn } from '../src/runtime/context/book-practice-reply.ts';
import { practiceTool, type BookCutAction, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
function trial(zone: string, start = 0) {
  const sheet = content.pages.find(p => p.printed === Number(zone.split('-')[0]))!;
  const z = sheet.zones.flatMap(z => [z, ...z.children ?? []]).find(z => z.id === zone)!;
  const question = { page: sheet.page, zone, start, box: z.box };
  const page: PageSource = {
    kind: 'book', id: '数学.pdf#' + sheet.page, src: '数学.pdf', title: '随书讲解', pages: [sheet.page], cut: 0,
    layout: 'math', pick: false, notebook: { source: content.source.sha256, tops: [0] },
  };
  const tool = practiceTool(z.explanation!, start)!;
  let lesson = lessonStep(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } }), { t: 'practice', question });
  function step(...actions: BookCutAction[]) {
    for (const action of actions) {
      const next = lessonStep(lesson, { t: 'cut', key: practiceKey(question), revision: '0123456789abcdef', action });
      assert.notEqual(next, lesson, JSON.stringify(action));
      lesson = next;
    }
    return note();
  }
  function note(moves?: number, selected = start) {
    const kid = lessonPage(lesson)!.kid, state = kid.cuts![cutStateKey(kid, question)];
    const focus = cutPracticeFocus(state, tool, selected, { open: state.open, moves: moves ?? state.moves });
    assert.doesNotMatch(focus, /[？?]|应该|错误|答对|建议|答案|漏数|不会/u);
    return focus;
  }
  function snapshot(moves?: number) {
    const kid = lessonPage(lesson)!.kid, state = kid.cuts![cutStateKey(kid, question)];
    const cut = { open: state.open, moves: moves ?? state.moves };
    const turn = practiceTurn({ base: page.id, key: practiceKey(question), revision: state.revision, cut }, question, kid)!;
    const { id, kind, box, regions, explanation } = z;
    const context = practiceContext(question, [{ page: sheet.page, zones: [{ id, kind, label: zone, box, regions, explanation }] }], 2, turn.compare)!;
    const text = cutPracticeNote(state, context.cut!, context.target, false, context.cutOptions, cut);
    return { turn, context, text };
  }
  assert.equal(step({ op: 'open', tool }), '');
  return { step, note, snapshot };
}
const mark = (...indices: number[]) => ({ op: 'mark', indices } as const);
const undo = { op: 'undo' } as const, reset = { op: 'reset' } as const;
for (const text of ['我知道了，我想自己做下一道。', '我自己继续做。', '下一题让我自己试试吧。'])
  assert.equal(practiceOffer(text, true).holdHelp, true);
for (const text of ['我自己做下一道还是不会。', '我不想自己做下一题。'])
  assert.equal(practiceOffer(text, true).holdHelp, undefined);
const trees = trial('80-1.1');
assert.match(trees.step(mark(9, 10)), /2棵树、0段路。第1段路没圈，两端的树圈了2棵/u);
assert.match(trees.step(mark(0)), /2棵树、1段路。第1段路有圈/u);
assert.match(trees.note(1), /第1段路没圈/u);
assert.equal(trees.note(3), '');
assert.equal(trees.step(reset), '');
assert.equal(trees.step(undo), '');
const revised = trial('80-1.1');
assert.match(revised.step(mark(9, 10), undo, mark(0)), /先圈树，退一步后改圈路段/u);
assert.match(revised.step(mark(0), mark(9)), /先圈路段，擦掉后改圈树/u);
assert.doesNotMatch(revised.step(reset, mark(0)), /改圈/u);
assert.match(trial('74-1.2', 1).step(mark(2), mark(4)), /第5排圈着.*2天.*第3排印了7天/u);
assert.match(trial('79-1.2').step(mark(0, 2)), /第3条鱼.*第1和第3条鱼之间有空位/u);
assert.match(trial('76-1.2').step(mark(0, 1, 2), mark(2, 1, 0)), /取消了第1组琴键的圈/u);
check('同一段路和两端的树分开看，末排、跳着圈、反向擦按实际笔序对照', true);

const right = { op: 'jump', delta: 1 } as const, left = { op: 'jump', delta: -1 } as const;
const line = trial('75-1');
assert.match(line.step(right, left), /从8往左跳到0.*来回两跳都留着/u);
assert.match(line.step(undo), /撤掉了落在0的那一跳.*停在8/u);
assert.equal(line.step(reset, right, undo, undo), '');
for (let i = 0; i < 12; i++) line.step(left, undo);
assert.equal(line.note(11), '');
assert.equal(line.note(12), '');
assert.match(line.note(14), /从8往左跳到0/u);
assert.match(trial('76-1.4').step({ op: 'group', delta: -1 }), /从2组变成1组，每组仍是6个/u);
const cups = trial('80-1.4'), deal = (pile: number) => ({ op: 'deal', pile, delta: 1 } as const);
assert.match(cups.step(deal(0), deal(1)), /各盘一样多，还剩8个没分/u);
assert.match(cups.step(...Array.from({ length: 8 }, (_, i) => deal(i < 3 ? 0 : 1))), /第2盘从5个变成6个，第1盘有4个，全部分完/u);
check('折返和撤回不同。退回整图或历史不够不推断，分完和一样多分别记', true);

assert.match(trial('76-1.3').step({ op: 'row', row: 3 }, { op: 'row', row: 1 }), /第2排亮了.*第2和第4排之间有空位/u);
assert.match(trial('76-1.3', 2).step({ op: 'slide', shift: 2 }), /靠左1格.*靠右1格/u);
const cut = trial('76-1.3', 5);
assert.match(cut.step({ op: 'move', x: 5, y: 0 }, { op: 'turn' }), /转动.*重叠从4格变成0格/u);
assert.match(cut.step(undo), /退一步后.*重叠从0格变成4格/u);
assert.match(trial('81-2').step({ op: 'band', axis: 'row', index: 0 }, { op: 'band', axis: 'column', index: 6 }),
  /横圈1组，每组7格.*竖圈1组，每组8格/u);
check('点排、平移、切拼和圈行列都从孩子的图取变化，不往示范落点上套', true);

const slide = trial('76-1.3', 2);
assert.match(slide.step({ op: 'slide', shift: 1 }, { op: 'point', row: 0 }), /指原图第1排，4排仍对齐/u);
assert.match(slide.step({ op: 'compare' }), /从排齐的原图换到新图/u);
const next = slide.snapshot();
assert.equal(next.turn.compare, true);
assert.match(next.context.where, /书上的手写答案属于原题/u);
assert.match(next.text, /指原图第1排 → 换到新图。新图从上到下每排依次有8、8、7、8格。孩子还没指新图上的排/u);
assert.doesNotMatch(next.context.reference + next.text, /移0格|每排8格|32|三十二|答对|答错|掌握/u);
assert.deepEqual([next.context.hint, next.context.options, next.context.prep], [false, [], []]);
assert.match(slide.step({ op: 'pick', row: 0 }), /新图上现在指第1排，有8格。第3排有7格/u);
assert.match(slide.step({ op: 'pick', row: 2 }), /刚才指第1排，现在指第3排，有7格。第1排有8格/u);
assert.match(slide.snapshot().text, /孩子指了新图第3排，这排有7格。$/u);
assert.match(slide.snapshot(4).text, /孩子指了新图第1排，这排有8格。$/u);
assert.equal(slide.snapshot(2).turn.compare, undefined);
assert.match(slide.snapshot(2).text, /最后4排已对齐，每排8格。孩子指了原图第1排。$/u);
assert.match(slide.step(undo), /退一步后.*刚才指第3排，现在指第1排/u);
assert.match(slide.snapshot().text, /恢复指新图第1排.*孩子指了新图第1排，这排有8格。$/u);
assert.match(slide.step(undo), /现在没有指着的排/u);
assert.match(slide.step(undo), /从新图退回.*现在指原图第1排/u);
assert.equal(slide.snapshot().turn.compare, undefined);
assert.ok(slide.snapshot().context.options.length);
slide.step({ op: 'compare' }, { op: 'pick', row: 3 }, reset);
assert.match(slide.snapshot().text, /重来。最后第2、3排比第1、4排靠左1格。$/u);
slide.step(undo);
assert.match(slide.snapshot().text, /孩子指了新图第4排，这排有8格。$/u);
slide.step({ op: 'close' });
assert.equal(slide.snapshot().turn.compare, undefined);
assert.match(slide.snapshot().text, /已收起.*孩子指了新图第4排/u);
check('换图、改指、撤回和重来按开口时那一刻核对。换图不带原题答案，收起才恢复原题帮助', true);

const ride = trial('83-1');
assert.match(ride.step({ op: 'ride', cabin: 1, car: 0 }), /第1辆车从0人变成1人.*11人没上车/u);
assert.match(ride.step({ op: 'gather' }), /座位没有变.*11人从轿厢到了等候区/u);
const links = trial('74-1.3', 2);
assert.match(links.step({ op: 'link', leaf: 1, flower: 0, reverse: true }), /七乘三.*21的莲花.*从莲花起头/u);
assert.match(links.step({ op: 'link', leaf: 1, flower: 3 }), /原来连到21的莲花，现在连到28的莲花/u);
assert.equal(links.note(2, 0), '');
assert.equal(links.step({ op: 'link', leaf: 2, flower: 3 }), '');
assert.equal(links.step(undo), '');
const plum = trial('77-1', 1);
assert.match(plum.step({ op: 'petal', flower: 1, petal: 3 }, { op: 'bloom', flower: 1 }), /第2朵从1瓣红变成9瓣红/u);
assert.equal(plum.note(2, 3), '');
check('先换车后集合保留原来坐好的人，共用图只取当前荷叶或梅花的变化', true);
done();
