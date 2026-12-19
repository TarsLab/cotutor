/** 核对老师收到的方格图和操作经过。换了讲稿要按原图的行列和活动范围还原，不能只凭最后一张图推断。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridStart } from '../src/chalk/kit/book-cut.ts';
import { gridProgress } from '../src/chalk/kit/book-grid-progress.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { cutPracticeNote, practiceContext, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import { BookExplanationSchema, explanationProblems, type BookCutState, type BookExplanation, type Zone } from '../src/schema/index.ts';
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
assert.deepEqual([left.cut?.mode, middle.cut?.mode, right.cut?.mode], ['rows', 'slide', 'stair']);
assert.deepEqual(right.target, { x: 4, y: 0, width: 5, height: 5 });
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
  assert.ok(q.cut);
  return { tool: q.cut, actions, moves: actions.length, open, revision: '0123456789abcdef', pose: actions.at(-1)?.pose ?? gridStart(q.cut), history: [] };
}
function observed(q: typeof right, state: BookCutState, guide = false, at?: Pick<BookCutState, 'moves' | 'open'>) {
  return cutPracticeNote(state, q.cut!, q.target, guide, q.options, at);
}

const hint = { method: left.options[0].target.method, clip: 'hint', done: true } as const;
const rows = tried(left, [
  { op: 'row', row: 2, pose: { rows: [2] } },
  { op: 'row', row: 0, pose: { rows: [2, 0] } },
  { op: 'row', row: 2, pose: { rows: [0] }, started: 'hint', done: 'hint', visit: hint },
  { op: 'undo', pose: { rows: [2, 0] }, started: 'hint', done: 'hint', visit: hint },
]);
const rowNote = observed(left, rows);
assert.match(rowNote, /逐排数方格.*没有播放记录.*点亮第3排 → 点亮第1排.*提示播完.*点灭第3排 → 退一步。最后亮着第1、3排/u);
assert.doesNotMatch(rowNote, /已经数|漏数|掌握|独立|一起向右|方格切拼|32/u);
const heldRows = (moves: number) => observed(left, rows, false, { moves, open: true });
assert.match(heldRows(0), /还没点过/u);
assert.match(heldRows(2), /最后亮着第1、3排/u);
assert.doesNotMatch(heldRows(2), /点灭|退一步|提示播完/u);
assert.match(heldRows(3), /最后亮着第1排/u);
const allRows: Steps = [0, 1, 2, 3].map(row => ({ op: 'row', row, pose: { rows: [0, 1, 2, 3].slice(0, row + 1) } }));
assert.match(observed(left, tried(left, allRows)), /最后4排都亮着/u);
assert.match(observed(left, tried(left, [...allRows, { op: 'reset', pose: { rows: [] } }])), /当时4排都亮着.*重来。最后没有一排亮着/u);
check('点亮和点灭随手指顺序，最后的亮排按从上到下说。按住说话后看的提示和退一步留到下一次', true);

const slide = tried(middle, [
  { op: 'slide', pose: { shift: -1 } },
  { op: 'slide', pose: { shift: 1 } },
  { op: 'undo', pose: { shift: -1 } },
  { op: 'reset', pose: { shift: 0 } },
  { op: 'slide', pose: { shift: 2 }, started: 'hint', done: 'hint', visit: hint },
  { op: 'slide', pose: { shift: 1 }, started: 'hint', done: 'hint', visit: hint },
], false);
const slideNote = observed(middle, slide);
assert.match(slideNote, /平移方格，孩子的方格图已收起.*一起向左移1格.*一起向右移2格，当时4排已对齐.*退一步 → 重来.*提示播完.*向右移2格.*向左移1格。最后4排已对齐，每排8格/u);
assert.doesNotMatch(slideNote, /已经数|掌握|独立|点亮第|方格切拼|32/u);
const heldSlide = (moves: number) => observed(middle, slide, true, { moves, open: true });
assert.match(heldSlide(0), /眼前是随书讲解.*暂时收起.*还没移过/u);
assert.match(heldSlide(1), /向左移1格。最后第2、3排比第1、4排靠左2格/u);
assert.match(heldSlide(4), /重来。最后第2、3排比第1、4排靠左1格/u);
assert.match(heldSlide(5), /最后第2、3排比第1、4排靠右1格/u);
check('移了几格从上一步算，还差几格从对齐处算。提问时已撤回或正在看示范都能还原', true);

const shifted = tried(middle, Array.from({ length: 20 }, (_, i) => ({ op: 'slide', pose: { shift: i % 2 ? 2 : 1 } })));
shifted.moves = 26;
const heldEarly = (moves: number) => observed(middle, shifted, false, { moves, open: true });
assert.match(heldEarly(6), /没有核对到/u);
assert.doesNotMatch(heldEarly(7), /向左移|向右移/u);
assert.match(heldEarly(7), /一起移动第2、3排.*最后4排已对齐/u);
assert.match(heldEarly(8), /一起向右移1格.*靠右1格/u);
check('只剩提问时那一步时，保留落点，不从原图倒猜移动方向', true);

function note(actions: Steps, open = true, guide = false) {
  return observed(right, tried(right, actions, open), guide);
}
const cutStart = gridStart(right.cut!);
assert.ok('turns' in cutStart);
const stacked = { x: 5, y: 0, turns: 0 };
const square = { ...stacked, turns: 1 };
assert.deepEqual(gridProgress(left.cut!, rows.pose), { mode: 'rows', count: 2, total: 4 });
assert.deepEqual(gridProgress(middle.cut!, { shift: 1 }), { mode: 'slide', aligned: true, offset: 0 });
assert.deepEqual(gridProgress(middle.cut!, { shift: 2 }), { mode: 'slide', aligned: false, offset: 1 });
assert.equal(gridProgress(middle.cut!, rows.pose), undefined);
const joined = gridProgress(right.cut!, square), covered = gridProgress(right.cut!, stacked);
const gap = gridProgress(right.cut!, { ...square, x: 6 });
assert.ok(joined?.mode === 'stair' && joined.square && joined.width === 5 && joined.overlap === 0);
assert.ok(covered?.mode === 'stair' && !covered.square && covered.overlap === 4);
assert.ok(gap?.mode === 'stair' && !gap.square && !gap.rectangle && gap.overlap === 0);
check('点亮的排数、挪过头的距离和实占的格子决定当前进度。没有重叠仍要看是否填满', true);
const peek = { method: '切拼', clip: 'peek', done: true } as const;
const example = { method: '切拼', clip: 'example', done: false } as const;
const first: Steps = [{ op: 'move', pose: stacked }];
const second: Steps = [...first, { op: 'turn', pose: square, visit: peek }];
assert.match(note([]), /正在显示.*还没动过/u);
assert.match(note(first), /向右移5格、向上移1格.*两块重叠4格，示范拼合的范围里还空4格/u);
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

assert.match(note([...second, { op: 'move', pose: { ...square, x: 6 } }]), /两块没有重叠，示范拼合的范围里还空4格/u);
const repeated: Steps = Array.from({ length: 20 }, (_, i) => ({ op: 'move', pose: { ...cutStart, x: i % 2 ? 1 : 2 } }));
assert.match(note(repeated), /最近6步[^→]*向右移1格[^→]* → 向左移1格/u);
assert.doesNotMatch(note(repeated), /向右移2格/u);
check('没有重叠也可能有空位。多次试摆只列最近几步，第一步的方向从前一个落点算', true);

/** 从另一份讲稿开题，避免用第 76 页的排数、方向和形状解释所有方格图。 */
function custom(grid: NonNullable<BookExplanation['grids']>[string], steps: BookExplanation['methods'][number]['steps']) {
  const script = BookExplanationSchema.parse({ grids: { 图: grid }, methods: [{ id: '方格', name: '方格', steps }] });
  assert.deepEqual(explanationProblems(script, []), []);
  const q = practiceContext({ zone: id, box, page: 1, start: 0 }, [{ page: 1, zones: [{ ...zone, explanation: script }] }], 0)!;
  assert.ok(q.cut);
  return q;
}
const cells = (n: number) => Array.from({ length: n }, (_, i) => i);
const tall = custom({ box, rows: cells(10).map(() => [0, 3]) }, [
  { say: '先数一排。', grid: { id: '图', tool: 'rows', lit: cells(3) } },
  { say: '数数有几排。', grid: { id: '图', lit: cells(30) } },
]);
const tapped = tried(tall, [
  { op: 'row', row: 9, pose: { rows: [9] } },
  { op: 'row', row: 1, pose: { rows: [9, 1] } },
]);
assert.match(observed(tall, tapped), /点亮第10排 → 点亮第2排。最后亮着第2、10排/u);
assert.match(observed(tall, tried(tall, cells(10).map(row => ({ op: 'row', row, pose: { rows: cells(row + 1) } })))), /最后10排都亮着/u);
check('十排的图从末排开始点，亮排按数字顺序报，全部点亮按本图排数说', true);

const top = custom({ box, rows: [[2, 5], [2, 5], [2, 5], [0, 5], [0, 5]] }, [
  { say: '看上面三排。', grid: { id: '图', tool: 'slide', lit: cells(15) } },
  { say: '向左移两格。', grid: { id: '图', moves: cells(15).map(i => [i, -2, 0]) } },
]);
const firstShift: Steps = [{ op: 'slide', pose: { shift: -1 } }];
assert.match(observed(top, tried(top, [])), /第1、2、3排还在原位/u);
assert.match(observed(top, tried(top, firstShift)), /把第1、2、3排一起向左移1格。最后第1、2、3排比第4、5排靠右1格/u);
assert.match(observed(top, tried(top, [...firstShift, { op: 'slide', pose: { shift: -2 } }])), /最后5排已对齐，每排5格/u);
const bottom = custom({ box, rows: [[0, 2], [0, 2], [0, 2], [1, 2]] }, [
  { say: '看最后一排。', grid: { id: '图', tool: 'slide', lit: [6, 7] } },
  { say: '向左移一格。', grid: { id: '图', moves: [[6, -1, 0], [7, -1, 0]] } },
]);
assert.match(observed(bottom, tried(bottom, firstShift)), /把第4排向左移1格。最后4排已对齐，每排2格/u);
check('移动上面三排或只移最后一排，按讲稿确定哪几排在动、还有多少格没移齐', true);

const rectangle = custom({
  box, rows: [[1, 4], [0, 5], [0, 3]],
  cut: { cells: [4, 9], line: [[1, 1], [1, 3]], pivot: [0, 1], to: [3, 3], quarters: -1 },
}, [
  { say: '切下左边两格。', grid: { id: '图', tool: 'cut', cut: 'line', lit: [4, 9] } },
  { say: '转一转，再移过去。', grid: { id: '图', cut: 'move' } },
  { say: '看看现在有几排。', grid: { id: '图', cut: 'joined' } },
]);
assert.deepEqual(rectangle.target, { x: 1, y: 0, width: 4, height: 3 });
const flat: Steps = [{ op: 'turn', pose: { x: 0, y: 1, turns: 1 } }, { op: 'move', pose: { x: 2, y: 2, turns: 1 } }];
const partial = observed(rectangle, tried(rectangle, flat));
assert.match(partial, /两块重叠1格，示范拼合的范围里还空1格/u);
assert.doesNotMatch(partial, /右上方|正方形/u);
const assembled = observed(rectangle, tried(rectangle, [...flat, { op: 'move', pose: { x: 3, y: 2, turns: 1 } }]));
const oblong = gridProgress(rectangle.cut!, { x: 3, y: 2, turns: 1 });
assert.ok(oblong?.mode === 'stair' && oblong.rectangle && !oblong.square);
assert.match(assembled, /当时重叠1格.*向右移1格.*拼成3行4列的长方形/u);
assert.doesNotMatch(assembled, /正方形|掌握|独立/u);
check('竖着的两格转横后拼成长方形。重叠只占一个位置，空格在示范范围里数', true);

const pair = custom({
  box, rows: [[0, 2], [1, 2]],
  cut: { cells: [2, 3], line: [[1, 1], [2, 1]], pivot: [1, 1], to: [0, 1], quarters: 0 },
}, [
  { say: '把两排分开。', grid: { id: '图', tool: 'cut', cut: 'line' } },
  { say: '下面一排向左移一格。', grid: { id: '图', cut: 'move' } },
]);
const above = observed(pair, tried(pair, [{ op: 'move', pose: { x: 0, y: -1, turns: 0 } }]));
assert.match(above, /向左移1格、向上移2格.*拼成2行2列的正方形/u);
assert.doesNotMatch(above, /还空/u);
check('他把活动块放在固定块上方，同样拼成正方形。按实际摆法认形状', true);
done();
