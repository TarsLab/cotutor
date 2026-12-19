/** 核对老师收到的三幅方格图。相同的画面可能来自示范前、示范后或退一步，不能只凭最后一张图推断。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutStart, gridStart } from '../src/chalk/kit/book-cut.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { cutPracticeNote, practiceContext, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import type { BookCutState, Zone } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const sheet = content.pages.find(p => p.printed === 76)!;
const { id, kind, box, regions, explanation } = sheet.zones[0].children![2];
const zone: Zone = { id, kind, label: '第 3 题', box, regions, explanation };
const select = (hit: string) => practiceContext({
  page: sheet.page, zone: id, box, start: explanation!.methods[0].steps.findIndex(s => s.hit === hit),
}, [{ page: sheet.page, zones: [zone] }], 0)!;
const left = select('左图'), middle = select('中图'), right = select('右图');
assert.deepEqual([left.cut, middle.cut, right.cut], ['rows', 'slide', 'stair']);
assert.match(left.where, /数一数/u);
assert.match(middle.where, /移一移/u);
assert.match(right.where, /拼一拼/u);
assert.doesNotMatch(left.where + middle.where, /拼一拼/u);
assert.doesNotMatch(left.reference, /中间两排|楼梯|第2格|第3格/u);
assert.doesNotMatch(middle.reference, /左图|楼梯|第1格|第3格/u);
check('三幅图各有自己的入口和本小问的核对内容', true);

assert.equal(practiceOffer('我想自己数数。', left.hint).holdHelp, true);
assert.equal(practiceOffer('先让我移一移。', middle.hint).holdHelp, true);
assert.equal(practiceOffer('我不会做，让我自己拼一拼。', right.hint).holdHelp, true);
assert.equal(practiceOffer('我想自己拼，先让我看看切线。', right.hint).holdHelp, undefined);
assert.equal(practiceOffer('我自己拼了，还是不会。', right.hint).automatic, true);
check('明确想自己动手就等他。想看切线或拼过后再求助，仍可用随书讲解', true);

type Steps = BookCutState['actions'];
function tried(q: typeof right, actions: Steps, open = true): BookCutState {
  return { actions, moves: actions.length, open, revision: '0123456789abcdef', pose: actions.at(-1)?.pose ?? gridStart(q.cut!), history: [] };
}

const hint = { method: left.options[0].target.method, clip: 'hint', done: true } as const;
const rows = tried(left, [
  { op: 'row', row: 2, pose: { rows: [2] } },
  { op: 'row', row: 0, pose: { rows: [2, 0] } },
  { op: 'row', row: 2, pose: { rows: [0] }, started: 'hint', done: 'hint', visit: hint },
  { op: 'undo', pose: { rows: [2, 0] }, started: 'hint', done: 'hint', visit: hint },
]);
const rowNote = cutPracticeNote(rows, false, left.options);
assert.match(rowNote, /逐排数方格.*没有播放记录.*点亮第3排 → 点亮第1排.*提示播完.*点灭第3排 → 退一步。最后亮着第1、3排/u);
assert.doesNotMatch(rowNote, /已经数|漏数|掌握|独立|一起向右|方格切拼|32/u);
const heldRows = (moves: number) => cutPracticeNote(rows, false, left.options, { moves, open: true });
assert.match(heldRows(0), /还没点过/u);
assert.match(heldRows(2), /最后亮着第1、3排/u);
assert.doesNotMatch(heldRows(2), /点灭|退一步|提示播完/u);
assert.match(heldRows(3), /最后亮着第1排/u);
const allRows: Steps = [0, 1, 2, 3].map(row => ({ op: 'row', row, pose: { rows: [0, 1, 2, 3].slice(0, row + 1) } }));
assert.match(cutPracticeNote(tried(left, allRows)), /最后4排都亮着/u);
assert.match(cutPracticeNote(tried(left, [...allRows, { op: 'reset', pose: { rows: [] } }])), /当时4排都亮着.*重来。最后没有一排亮着/u);
check('点亮和点灭随手指顺序，最后的亮排按从上到下说。按住说话后看的提示和退一步留到下一次', true);

const slide = tried(middle, [
  { op: 'slide', pose: { shift: -1 } },
  { op: 'slide', pose: { shift: 1 } },
  { op: 'undo', pose: { shift: -1 } },
  { op: 'reset', pose: { shift: 0 } },
  { op: 'slide', pose: { shift: 2 }, started: 'hint', done: 'hint', visit: hint },
  { op: 'slide', pose: { shift: 1 }, started: 'hint', done: 'hint', visit: hint },
], false);
const slideNote = cutPracticeNote(slide, false, middle.options);
assert.match(slideNote, /平移方格，孩子的方格图已收起.*一起向左移1格.*一起向右移2格，当时4排已对齐.*退一步 → 重来.*提示播完.*向右移2格.*向左移1格。最后4排已对齐，每排8格/u);
assert.doesNotMatch(slideNote, /已经数|掌握|独立|点亮第|方格切拼|32/u);
const heldSlide = (moves: number) => cutPracticeNote(slide, true, middle.options, { moves, open: true });
assert.match(heldSlide(0), /眼前是随书讲解.*暂时收起.*还没移过/u);
assert.match(heldSlide(1), /向左移1格。最后第2、3排比第1、4排靠左2格/u);
assert.match(heldSlide(4), /重来。最后第2、3排比第1、4排靠左1格/u);
assert.match(heldSlide(5), /最后第2、3排比第1、4排靠右1格/u);
check('移了几格从上一步算，还差几格从对齐处算。提问时已撤回或正在看示范都能还原', true);

const shifted = tried(middle, Array.from({ length: 20 }, (_, i) => ({ op: 'slide', pose: { shift: i % 2 ? 2 : 1 } })));
shifted.moves = 26;
const heldEarly = (moves: number) => cutPracticeNote(shifted, false, middle.options, { moves, open: true });
assert.match(heldEarly(6), /没有核对到/u);
assert.doesNotMatch(heldEarly(7), /向左移|向右移/u);
assert.match(heldEarly(7), /一起移动第2、3排.*最后4排已对齐/u);
assert.match(heldEarly(8), /一起向右移1格.*靠右1格/u);
check('只剩提问时那一步时，保留落点，不从原图倒猜移动方向', true);

function note(actions: Steps, open = true, guide = false) {
  return cutPracticeNote(tried(right, actions, open), guide, right.options);
}
const stacked = { x: 5, y: 0, turns: 0 };
const square = { ...stacked, turns: 1 };
const peek = { method: '切拼', clip: 'peek', done: true } as const;
const example = { method: '切拼', clip: 'example', done: false } as const;
const first: Steps = [{ op: 'move', pose: stacked }];
const second: Steps = [...first, { op: 'turn', pose: square, visit: peek }];
assert.match(note([]), /正在显示.*还没动过/u);
assert.match(note(first), /向右移5格、向上移1格.*两块重叠4格，右上方还空4格/u);
assert.match(note(second), /没有播放记录.*向右移5格.*当时重叠4格.*「切拼」观察段播完.*逆时针转了四分之一圈.*拼成5行5列的正方形/u);
assert.match(note([...first, { op: 'undo', pose: cutStart }]), /当时重叠4格.*退一步.*两块没有重叠/u);
assert.match(note(second, false), /拼图已收起/u);
assert.match(note(second, true, true), /眼前是随书讲解.*暂时收起/u);
assert.doesNotMatch(note(second), /示范|独立|掌握|听懂|学会|第3格|25/u);
check('移到重叠处、看切线、转动后拼成正方形。区分孩子在拼、已收起和正在看讲解', true);

const third: Steps = [...second, { op: 'undo', pose: stacked, started: 'example', visit: example }];
const fourth: Steps = [...third, {
  op: 'reset', pose: cutStart, started: 'example', done: 'example', visit: { ...example, done: true },
}];
assert.match(note(third), /当时拼成了正方形.*示范开始过，未确认播完.*退一步.*重叠4格/u);
assert.match(note(fourth), /「切拼」示范播完.*重来.*位置没变，朝向没变.*还空10格/u);
assert.doesNotMatch(note(fourth), /还没动过|拼成5行5列/u);
const later = note([...fourth, {
  op: 'move', pose: stacked, started: 'example', done: 'example', visit: peek,
}]);
assert.match(later, /重来.*示范已播完，「切拼」观察段播完.*向右移5格/u);
const unknown = note([...first, { op: 'turn', pose: square, visit: { ...peek, method: '乱写的讲法' } }]);
assert.doesNotMatch(unknown, /乱写|观察段|播完/u);
check('退一步后保留一度拼成的事实。示范播完后只重看切线，也留着先前的帮助，不直接引入未核实的讲法名', true);

assert.match(note([...second, { op: 'move', pose: { ...square, x: 6 } }]), /两块没有重叠，右上方还空4格/u);
const repeated: Steps = Array.from({ length: 20 }, (_, i) => ({ op: 'move', pose: { ...cutStart, x: i % 2 ? 1 : 2 } }));
assert.match(note(repeated), /最近6步[^→]*向右移1格[^→]* → 向左移1格/u);
assert.doesNotMatch(note(repeated), /向右移2格/u);
check('没有重叠也可能有空位。多次试摆只列最近几步，第一步的方向从前一个落点算', true);
done();
