/** 核对老师收到的切拼经过。相同的落点可能来自示范前、示范后或退一步，不能只凭最后一张图推断。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutStart } from '../src/chalk/kit/book-cut.ts';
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
const right = select('右图'), left = select('左图');
assert.equal(right.cut, true);
assert.match(right.where, /拼一拼/u);
assert.equal(left.cut, false);
assert.doesNotMatch(left.where, /拼一拼/u);
check('只在能动手的那幅图告诉老师有拼一拼', true);

assert.equal(practiceOffer('我不会做，让我自己拼一拼。', right.hint).holdHelp, true);
assert.equal(practiceOffer('我想自己拼，先让我看看切线。', right.hint).holdHelp, undefined);
assert.equal(practiceOffer('我自己拼了，还是不会。', right.hint).automatic, true);
check('明确想自己拼就等他。想看切线或拼过后再求助，仍可用随书讲解', true);

type Steps = BookCutState['actions'];
function note(actions: Steps, open = true, guide = false) {
  return cutPracticeNote({
    actions, moves: actions.length, open, revision: '0123456789abcdef', pose: actions.at(-1)?.pose ?? cutStart, history: [],
  }, guide, right.options);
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
