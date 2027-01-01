/** 接问只能复用板书所需的末帧，缺失的主图和附加画面分开补绘。实际取件与挂载由 probe-book-tool-player 复验。 */
import assert from 'node:assert/strict';
import type { LessonFrame } from '../src/schema/book-lesson-steps.ts';
import { matchesBoard, missingBoards, type GuideBoards } from '../src/ui/stage/book-guide-boards.ts';
import { lessonSubtitle } from '../src/ui/stage/book-lesson-heading.ts';
import type { ToolFrame } from '../src/ui/stage/book-tool-runtime.ts';

const last: LessonFrame = {
  title: '看图', caption: '示范', speech: '说一说', summary: '看图', step: 1, phase: 'result', ms: 1000,
  picture: { kind: 'objects' }, demo: ['两组'],
};
// 缺音时只略去板书已经完整显示的句子，旁注与示范可能替换掉那句。
const balloon = { caption: '花形都放一起。', speech: '花形都放一起。' };
assert.equal(lessonSubtitle(balloon), undefined);
assert.equal(lessonSubtitle({ ...balloon, speech: '再找找，还有一只。' }), '再找找，还有一只。');
assert.equal(lessonSubtitle({ ...balloon, views: { notes: 'notes' } }), balloon.speech);
assert.equal(lessonSubtitle({ ...balloon, demo: ['三只'] }), balloon.speech);

const pos = { beat: 2, step: 1, fraction: -1, finished: false, demo: last.demo };
const notes = { ...last, views: { notes: 'note' } };
const board = { ...last, views: { board: 'whole' } };
const done = { ...pos, fraction: 1, finished: true };
assert.ok(matchesBoard(last, 2, pos));
assert.ok(!matchesBoard(last, 2, undefined));
assert.ok(!matchesBoard(last, 2, { ...pos, beat: 1 }));
assert.ok(!matchesBoard(last, 2, { ...pos, step: 2 }));
assert.ok(!matchesBoard(last, 2, { ...pos, fraction: .5 }));
assert.ok(!matchesBoard(last, 2, { ...pos, demo: ['另一问'] }));
assert.ok(!matchesBoard(last, 2, done));
assert.ok(!matchesBoard(notes, 2, pos));
assert.ok(matchesBoard(notes, 2, done));
assert.ok(!matchesBoard(board, 2, pos));

const math: LessonFrame = {
  ...last, picture: { kind: 'mathLesson', tool: {}, instrument: {
    id: 'bar', slot: 'main', api: 2, modes: ['guide'], params: {}, stateVersion: 1,
  } },
};
const plain = { beat: 2, step: 1, fraction: 0 };
assert.ok(matchesBoard(math, 2, plain));
assert.ok(!matchesBoard(math, 2, pos));
assert.ok(!matchesBoard(math, 2, { ...plain, fraction: 1 }));

const art: ToolFrame = { state: {}, tree: ['g', {}] };
const saved: GuideBoards = new Map([[0, { main: art }], [6, { main: art }]]);
const boards = [{ start: 0, last }, { start: 3, last: notes }, { start: 6, last: board }];
assert.deepEqual(missingBoards(boards, saved), [
  { start: 3, slot: 'main' }, { start: 3, slot: 'notes' }, { start: 6, slot: 'board' },
]);
saved.set(3, { main: art, notes: art });
saved.set(6, { board: art });
assert.deepEqual(missingBoards(boards, saved), []);
assert.equal(missingBoards(boards, new Map()).length, 4);
