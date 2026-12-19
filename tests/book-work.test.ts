/**
 * 四类随书教具共用的课状态回放，以及卡片、表格、棋盘的动作。
 * 只用合成题面，尤其检查示范、另一题的遮格游戏和孩子自己的摆法不会互相覆盖。
 */
import assert from 'node:assert/strict';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { BookCutActionSchema, BookMathToolSchema, LessonSchema, type BookPractice, type Lesson, type PageSource } from '../src/schema/index.ts';
import { workAt, workProblem } from '../src/schema/book-work.ts';
import { workMove, workStart, workWords } from '../src/schema/book-work-moves.ts';
import type { CardsTool } from '../src/schema/book-cards.ts';
import { cutPracticeFocus } from '../src/runtime/context/book-practice-focus.ts';
import { check, done } from './_check.ts';

const card = (layout: CardsTool['layout']): CardsTool => ({ mode: 'cards', instruction: '按自己的想法摆一摆。', layout });
const connect = card({ kind: 'connect', left: ['6÷2','6÷3'], right: ['二三得六','三三得九'], fill: true });
const order = card({ kind: 'order', cards: ['5×2','3×6','9÷3'] });
const table = card({ kind: 'table', form: 'divide', fixed: [[0,11]], size: 2 });
const game = card({ kind: 'table', form: 'divide', fixed: [[0,11]], size: 2, carry: true });
const board = card({ kind: 'layer', side: 2 });
const points = card({ kind: 'dots', h: 2, w: 4 });
const deck = card({ kind: 'factors', deck: [12,24] });
function move(tool: CardsTool, ...moves: number[][]) {
  let values = workStart(tool);
  for (const action of moves) {
    const old = values.slice();
    const next = workMove(tool, values, action);
    assert.ok(next);
    assert.deepEqual(old, values);
    values = next;
  }
  return values;
}
assert.deepEqual(move(connect,[1,0,3],[0,0,0],[0,1,0],[0,0,1]),[1,0,3,-1]);
assert.deepEqual(move(connect,[0,0,0],[0,0,0]),workStart(connect));
assert.match(workWords(order,move(order,[1,1,18],[0,1,0])),/^3×6填18、5×2、9÷3/);
assert.deepEqual(move(points,[0,0,1],[0,1,1],[0,1,2],[0,6,2]),[1,2,0,0,0,0,2,0]);
assert.deepEqual(move(deck,[1,34],[0,1],[1,46],[0,0]),[0,34,46]);
assert.deepEqual(move(board,[0,1],[0,1],[0,0]),[3]);
assert.deepEqual(move(table,[0,1,62],[3,1,2],[1,2],[2,3]),[11,0,62,0,0,0,1,0,4]);
check('填数跟着算式移动，能改配、重分组、换积卡、添棋子和换格',true);

for (const input of [[0,-1,61],[0,1,0],[0,0,22],[0,4,62],[0,1,30],[3,0,1],[0,1,1.3],[2,0,0],[]])
  assert.equal(workMove(table,workStart(table),input),undefined);
for (const input of [[0,2,63],[3,2,1],[3,1,2]])
  assert.equal(workMove(table,move(table,[0,2,62],[1,2]),input),undefined);
assert.equal(BookMathToolSchema.safeParse({ ...game, solution: [62] }).success,false);
assert.equal(BookMathToolSchema.safeParse(card({ kind: 'table', form: 'divide', fixed: [[0,11],[0,11]] })).success,false);
assert.equal(BookCutActionSchema.safeParse({ op:'work',input:[2,1],values:[99] }).success,false);
check('预印卡和遮住的卡不能被改写，拒绝坏格号、隐藏答案字段和客户端自报的摆法',true);

const steps = [
  {say:'先看这一张。',partSteps:2,hintSteps:1,tool:{kind:'work' as const,board:connect}},
  {say:'先填数，再连。',workMoves:[[1,0,3],[0,0,0]]},
  {say:'下一问。',hit:'下一问'},
];
assert.equal(workProblem(connect,steps),undefined);
assert.deepEqual(workAt(steps,0,0,1)?.values,workStart(connect));
assert.deepEqual(workAt(steps,0,1,.5)?.values,[-1,-1,3,-1]);
assert.deepEqual(workAt(steps,0,1,1)?.values,[0,-1,3,-1]);
assert.equal(workAt(steps,0,2,1),undefined);
assert.equal(workAt(steps,2,2,1),undefined);
assert.match(workProblem(connect,steps.slice(0,1))!,/提示之后/);
assert.match(workProblem(connect,[steps[0],{say:'连。',workMoves:[[0,0,2]]}])!,/越界/);
check('提示、半句、示范最后一帧和另一问分别取图',true);

const page: Extract<PageSource, {kind:'book'}> = {
  kind:'book', id:'数学.pdf#2', src:'数学.pdf', title:'数表', pages:[2,3], cut:0, layout:'math', pick:false,
  notebook:{source:'a'.repeat(64),tops:[0,1400]},
};
const rev = '0123456789abcdef';
const blank = lessonStep(lessonInit(),{t:'act',act:{k:'翻',page}});
function open(l:Lesson,zone:string,tool:CardsTool,n=2,revision=rev) {
  const question:BookPractice = {page:n,zone,start:0,box:[20,50,820,590]};
  return lessonStep(lessonStep(l,{t:'practice',question}),{t:'cut',key:practiceKey(question),revision,action:{op:'open',tool}});
}
const state = (l:Lesson) => lessonPage(l)!.kid.cuts![practiceKey(l.practice!)];
const play = (l:Lesson,input:number[]|'undo'|'reset') => lessonStep(l,{t:'cut',key:practiceKey(l.practice!),revision:rev,
  action:typeof input==='string'?{op:input}:{op:'work',input}});
const origin = play(play(play(open(blank,'排表',table),[0,1,62]),[2,1]),[1,1]);
const copied = open(origin,'猜一猜',game);
assert.deepEqual(state(copied).seed,{work:'cards',values:move(table,[0,1,62])});
assert.equal(state(copied).moves,0);
assert.equal(state(open(origin,'猜一猜',game,3)).seed,undefined);
assert.equal(state(open(origin,'猜一猜',game,2,'b'.repeat(16))).seed,undefined);
const hidden = play(copied,[1,1]);
assert.match(cutPracticeFocus(state(hidden),game,0),/第1行第2列盖起来/);
assert.equal(play(hidden,[0,1,42]),hidden);
assert.deepEqual(state(play(hidden,'reset')).pose,state(copied).pose);
assert.deepEqual(state(play(hidden,'undo')).pose,state(copied).pose);
assert.deepEqual(lessonPage(hidden)!.kid.cuts!['2.排表/0'],state(origin));
check('遮格游戏只带入同页同版的原表，撤回和重来都不改原题',true);

let current = hidden;
for(let i=0;i<27;i++) current=play(current,[1,1]);
assert.equal(state(current).actions.length,20);
assert.deepEqual(state(LessonSchema.parse(current)),state(current));
const tampered = structuredClone(current);
state(tampered).actions[4].input = [2,3];
assert.equal(LessonSchema.safeParse(tampered).success,false);
const forged = structuredClone(current);
state(forged).pose = {work:'cards',values:workStart(table)};
assert.equal(LessonSchema.safeParse(forged).success,false);
check('超过二十步能恢复，校验最近的动作与定格一致',true);
done();
