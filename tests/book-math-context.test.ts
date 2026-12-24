/** 从教材里选中一道小问，核对下一轮老师收到的图和操作。点阵、落点和分物数量都不能当作孩子报出的答案。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridStart } from '../src/chalk/kit/book-cut.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { cutPracticeNote, practiceContext, wantsSolo } from '../src/runtime/context/book-explanation.ts';
import { type BookCutState, type Zone } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
function pick(id: string, hit: string) {
  for (const sheet of content.pages) {
    const source = sheet.zones.flatMap(z => [z, ...(z.children ?? [])]).find(z => z.id === id);
    if (!source?.explanation) continue;
    const { kind, box, regions, explanation } = source;
    const zone: Zone = { id, kind, label: '练习', box, regions, explanation };
    const start = explanation.methods[0].steps.findIndex(s => s.hit === hit), page = sheet.page;
    const zones = [{ page, zones: [zone] }], context = practiceContext({ zone: id, page, box, start }, zones, 0)!;
    assert.ok(context);
    return { ...context, id, start, zones, page, printed: sheet.printed, explanation };
  }
  throw new Error('找不到题目 ' + id);
}
type Question = ReturnType<typeof pick>;
type Steps = BookCutState['actions'];
function observed(q: Question, steps: Steps, moves = steps.length) {
  const tool = q.cut;
  assert.ok(tool);
  const state = {
    tool, revision: '0123456789abcdef', open: true, pose: steps.at(-1)?.pose ?? gridStart(tool),
    moves: steps.length, actions: steps.slice(-20), history: [],
  };
  return cutPracticeNote(state, tool, q.target, { moves, open: true });
}
const group = pick('76-1.4', '左'), right = pick('76-1.4', '右');
assert.match(group.where, /小问「左」.*摆一摆/u);
assert.match(group.reference, /左栏.*每组6个/u);
assert.doesNotMatch(group.reference, /中栏|右栏|八个/u);
const counted: Steps = [
  { op: 'group', delta: 1, pose: { groups: 3 } },
  { op: 'group', delta: -1, pose: { groups: 2 } },
];
assert.match(observed(group, counted), /乘法分组.*起初2组，每组6个.*添1组，当时有3组 → 拿走1组.*最后2组，每组6个，共12个/u);
assert.match(observed(group, counted, 1), /添1组。最后3组，每组6个，共18个/u);
assert.doesNotMatch(observed(group, counted, 1), /拿走|答数|答对|独立|掌握/u);
assert.match(observed(right, [{ op: 'group', delta: -1, pose: { groups: 7 } }]), /起初8组，每组8个.*最后7组，每组8个，共56个/u);
check('添减整组时区分组数、每组个数和总量，左栏的经过不带出右栏的题意', true);

const up = pick('76-1.5', '上行'), down = pick('76-1.5', '下行'), flower = pick('75-1', '花朵一');
assert.match(up.where, /上行.*跳一跳/u);
assert.match(up.reference, /从7起跳，每跳7/u);
assert.doesNotMatch(up.reference, /减八|下行|三十五/u);
const jumps: Steps = [
  { op: 'jump', delta: -1, pose: { jumps: [72] } },
  { op: 'jump', delta: 1, pose: { jumps: [72, 80] } },
  { op: 'undo', pose: { jumps: [72] } },
  { op: 'jump', delta: -1, pose: { jumps: [72, 64] } },
];
assert.match(observed(flower, []), /从0起跳，每跳8。还没跳过/u);
assert.match(observed(down, jumps, 2), /从80起跳，每跳8.*向左跳到72 → 向右跳到80.*80 → 72 → 80，共2跳，停在80/u);
assert.match(observed(down, jumps), /退一步 → 向左跳到64.*80 → 72 → 64，共2跳，停在64/u);
assert.doesNotMatch(observed(down, jumps), /答数|56|掌握/u);
check('数轴的起点、步长、方向、跳数和停点各自核对。跳回原数和退一步留下的路线不同', true);

const cups = pick('80-1.4', '十个杯子');
assert.match(cups.where, /分一分/u);
assert.match(cups.reference, /10个杯子，分成2份/u);
const deal = (pile: number, piles: number[], delta: 1 | -1 = 1): Steps[number] => ({ op: 'deal', pile, delta, pose: { piles } });
const alternating: Steps = [deal(0, [1, 0]), deal(1, [1, 1]), deal(0, [2, 1]), deal(1, [2, 2])];
assert.match(observed(cups, alternating), /第1盘放入1个 → 第2盘放入1个.*两轮按第1、2盘的顺序轮流放.*2、2个，还剩6个没分，每盘一样多/u);
const unequal: Steps = [...alternating, ...[3, 4, 5, 6].map(n => deal(0, [n, 2])), deal(1, [6, 3]), deal(1, [6, 4])];
assert.match(observed(cups, unequal), /最后连续往第2盘放了2个.*6、4个，全部分完，各盘不一样多/u);
const shared: Steps = [...unequal, deal(0, [5, 4], -1), deal(1, [5, 5])];
const sharedNote = observed(cups, shared);
assert.match(sharedNote, /第1盘收回1个 → 第2盘放入1个.*5、5个，全部分完，每盘一样多/u);
assert.doesNotMatch(sharedNote, /轮流放|连续往|九加一|元|90|独立|掌握/u);
assert.match(observed(cups, shared, 11), /5、4个，还剩1个没分/u);
check('分杯子区分还剩几个和每盘是否一样多。轮流发、连续往一盘放、收回重分按当时的操作说', true);

const eights = pick('81-3.1', '三十二除以八'), fours = pick('81-3.1', '三十二除以四');
assert.doesNotMatch(eights.reference, /每四个作一组/u);
assert.match(fours.reference, /32个圆片，每盘4个/u);
const counters: Steps = [];
const piles = [0];
for (let plate = 0; plate < 4; plate++) {
  if (plate) {
    piles.push(0);
    counters.push({ op: 'plate', pose: { piles: [...piles] } });
  }
  for (let i = 0; i < 8; i++) {
    piles[plate]++;
    counters.push(deal(plate, [...piles]));
  }
}
assert.match(observed(eights, counters, 27), /加1个空盘.*8、8、8、0个，还剩8个没分.*正好放了8个的有3盘/u);
assert.match(observed(eights, counters), /32个圆片，每盘8个.*8、8、8、8个，全部分完.*正好放了8个的有4盘/u);
assert.doesNotMatch(observed(eights, counters), /答对|独立|学会/u);
check('每份几个已知时，单独数够量的盘，刚添的空盘不能多算一组', true);

for (const text of ['我不会做，先让我摆一摆。', '我要自己分组。', '让我自己分一分。', '我想自己跳跳看。'])
  assert.equal(wantsSolo(text), true);
assert.equal(wantsSolo('我自己分了，还是不会。'), false);
check('想自己摆、跳、分时先等，试过还不会就算求助', true);
done();
