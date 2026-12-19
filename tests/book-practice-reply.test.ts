/** 随书追问只核对应用交给数学老师的事实。重交、另题、同图不同问都不能替孩子作答。 */
import assert from 'node:assert/strict';
import { parseBoard } from '../src/board/parse.ts';
import { oralPractice, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import { practiceReply, practiceTurn, type PracticeTurn } from '../src/runtime/context/book-practice-reply.ts';
import { BoardEventSchema, type ConversationMessage } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const at = '2026-12-19';
const current = { base: '数学#乘法', key: '79.74-1.3/1', revision: 'a'.repeat(16), generation: '第一版', moves: 3 };
const ask = (text: string, job = '上一轮'): ConversationMessage => ({
  job, thread: '本话题', from: 'kid', text: '孩子的话', at, result: 'ok', artifacts: [], section: parseBoard(text).section,
});
const previous = ask('你改了连线。想的是哪一句口诀？\n\n## 家长\n这段不能给孩子。');
const turn = (practice?: PracticeTurn) => ({ at, k: 'turn' as const, job: previous.job, practice });
const history = { last: previous, find: () => undefined };
const later = { ...current, moves: 5 };
assert.equal(practiceReply(turn(current), later, history, false)?.note,
  '上一轮你问「你改了连线。想的是哪一句口诀？」上次交到第3步，这次已到第5步。');
assert.equal(practiceReply(turn(current), current, history, true)?.note, '上一轮你问「你改了连线。想的是哪一句口诀？」');
for (const changed of [{ key: '79.74-1.3/2' }, { base: '别课' }, { revision: 'b'.repeat(16) },
  { generation: '第二版' }, { moves: 2 }, { playback: '刚开始播提示' }]) {
  assert.equal(practiceReply(turn(current), { ...current, ...changed }, history, false), undefined);
}
assert.equal(practiceReply(turn(), current, history, false), undefined);
assert.deepEqual(BoardEventSchema.parse(turn(current)), turn(current));
assert.ok(BoardEventSchema.safeParse({ at, job: '旧课', k: 'turn' }).success);
check('同图分小问，换课、换版、定格倒退或另播过讲解时不接上次追问，旧日志照读', true);

const challenge = { ...later, compare: true as const };
assert.deepEqual(BoardEventSchema.parse(turn(challenge)), turn(challenge));
assert.equal(practiceReply(turn(current), challenge, history, false), undefined);
assert.equal(practiceReply(turn(challenge), later, history, false), undefined);
assert.ok(practiceReply(turn(challenge), { ...challenge, moves: 6 }, history, false)?.note);
check('同一小问下换图或回原题时断开追问，新图上改指另一排仍能接着问', true);

for (const last of [
  ask('好，你接着来。'), ask('这步呢？你先试试看。'), ask('还有几个？', '另一轮'),
  { ...previous, section: null }, { ...previous, section: { ...previous.section!, partial: true } },
  { ...previous, result: 'error' as const }, { ...previous, result: 'running' as const },
  { ...previous, eval: true as const }, { ...previous, replayOf: '更早一轮' },
]) assert.equal(practiceReply(turn(current), current, { ...history, last }, false), undefined);
const choice = ask('想先看提示吗？');
choice.section!.acts = [{ name: '建议', arg: '提示', do: { k: '建议', key: current.key, help: 'hint' } }];
assert.equal(practiceReply(turn(current), current, { ...history, last: choice }, false), undefined);
check('只有上一轮定稿的末句发问才能接，帮助入口、回放或失败不算', true);

const oral = ask('换一道口头题。三辆车，每辆坐两人。一共几人？');
const first = { ...history, last: oral };
const initial = practiceReply(turn(current), current, first, false)?.oral;
assert.ok(initial);
for (const words of ['六人。', '我是按书上的方法算的。', '跟原题一样算，给点提示。', '新口头题我算出六人了。', '先不回书上。']) {
  assert.equal(oralPractice(words, initial)?.oralJob, oral.job, words);
}
assert.equal(oralPractice('这道口头题，还是不会。', initial)?.buttons.holdHelp, true);
assert.equal(oralPractice('换一道口头题，三排书从上到下有2、8、7本。', initial)?.oralJob, undefined);
for (const words of ['回到原题，给点提示。', '我想听书上的讲解。', '书上这题呢？', '接着做原来那道题。']) {
  assert.equal(oralPractice(words, initial), undefined, words);
}
assert.equal(practiceReply(turn(current), later, first, false), undefined);
assert.equal(practiceReply(turn(current), current, first, true), undefined);
const follow = ask('你是怎么想的？', '报得数');
const again = { ...turn({ ...current, oralJob: oral.job }), job: follow.job };
const next = { last: follow, find: (job: string) => job === oral.job ? oral : undefined };
const reply = practiceReply(again, current, next, false);
assert.match(oralPractice('我算了三个二。', reply?.oral)!.notes.join(''), /刚出的口头题.*三辆车.*上一轮你问「你是怎么想的？/u);
assert.equal(practiceReply(again, current, { ...next, find: () => undefined }, false), undefined);
assert.equal(practiceReply(again, current, { ...next, find: () => ({ ...oral, thread: '另一课' }) }, false), undefined);
const spoken = { ...ask('你刚才算进去了哪几排？'), text: '我有一道口头题，三排书从上到下有2、8、7本。' };
const rowReply = practiceReply(turn({ ...current, oralJob: spoken.job }), current, { ...history, last: spoken }, false);
const rows = oralPractice('第一排和第三排。', rowReply?.oral)!.notes.join('');
assert.match(rows, /上一轮你问「你刚才算进去了哪几排？.*第3排（最后）有7/u);
assert.doesNotMatch(rows, /刚出的口头题|我有一道/);
check('先报数再讲方法，口头题不丢题干，换题、动原图、改草稿之后不再借用', true);

const q = { zone: '74-1.3', page: 79, start: 1, box: [0, 0, 1, 1] as [number, number, number, number] };
const kid = { ink: [], stripInk: {}, revealed: [], picked: [], turns: {} };
const plain = practiceTurn(current, q, kid)!;
assert.equal(practiceTurn({ ...current, cut: { moves: 1, open: true } }, q, kid), undefined);
const played = (finished: boolean) => practiceTurn(current, q, { ...kid, guideVisits: {
  [current.key]: [{ method: '先看一处', clip: 'peek', done: finished }],
} })!;
assert.ok(played(false).playback);
assert.notEqual(played(true).playback, played(false).playback);
assert.equal(practiceReply(turn(plain), played(false), history, false), undefined);
assert.equal(practiceOffer('还是不会。', true, 'hint', 'hint', true).automatic, false);
assert.equal(practiceOffer('还是不会。', true, 'hint', 'hint').automatic, true);
for (const words of ['老师，帮帮我！', '不知道从哪儿开始。']) {
  assert.equal(practiceOffer(words, true, undefined, undefined, true).automatic, true);
}
assert.deepEqual(practiceOffer('给点提示。', true, 'hint', 'hint', true), { next: 'hint', automatic: true });
check('观察段开始、播完分开记，答不出时留给老师接，点名要听片段照常给', true);
done();
