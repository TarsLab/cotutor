/** 英语随书纸卡只从可见的词句取材。用合成分块检查换册、缺图、错位和拼读，不带课本原图。 */
import './_check.ts';
import assert from 'node:assert/strict';
import type { Zone, ZonePage } from '../src/schema/index.ts';
import { englishStudies } from '../src/ui/stage/english-kb2.ts';
import { phonicsParts } from '../src/shared/phonics.ts';

const source = '6fe52b368582a11f60b63ad16b740ad5489a5affdbae02a4d0f9b56a5e810073';
const part = (say: string, kind: 'sub' | 'figure' = 'sub', y = 400): Zone => ({
  id: say, kind, label: '词', say, box: [50, y, 190, y + 35],
});
const page = (n: number, children: Zone[]): ZonePage => ({ page: n, zones: [
  { id: '1', kind: 'problem', label: '一', box: [0, 0, 1000, 850], children },
  { id: '2', kind: 'problem', label: '二', box: [0, 850, 1000, 999], children: [part('Listen, point and repeat.')] },
] });
const greetings = page(1, [part('Unit one. Hello again!', 'figure'), part('What’s your name?'), part('How old are you?')]);
const classroom = [part('Unit two. Back to school.', 'figure'), part('cupboard'), part('bookcase'),
  ...['board', 'desk', 'ruler'].flatMap((word, i) => [part(word, 'sub', 300 + i * 80), part(word, 'figure', 340 + i * 80)])];
const sound = page(3, [part('Six big pink fish.'), part('fish', 'figure')]);
const sheets = [greetings, page(2, classroom), sound];
const cards = (z: Zone[]) => englishStudies(source, [page(2, z)]).map(c => c.kind);
assert.deepEqual(englishStudies(undefined, sheets), []);
assert.deepEqual(englishStudies('0'.repeat(64), sheets), []);
assert.deepEqual(englishStudies(source, []), []);
assert.deepEqual(cards(classroom.slice(1)), []);
assert.deepEqual(cards(classroom.filter(z => z.say !== 'bookcase')), ['point']);
assert.deepEqual(cards(classroom.filter(z => z.say !== 'ruler' || z.kind !== 'figure')), ['words']);
assert.deepEqual(cards([...classroom.slice(0, -1), part('ruler', 'figure', 990)]), ['words']);
assert.deepEqual(englishStudies(source, [page(3, [part('fish', 'figure')])]), []);
const [talk, words, point, sounds] = englishStudies(source, sheets);
assert.ok(talk.kind === 'talk' && words.kind === 'words' && point.kind === 'point' && sounds.kind === 'sounds');
assert.deepEqual([talk.page, words.page, point.page, sounds.page], [1, 2, 2, 3]);
assert.equal(talk.lines[0], 'What’s your name?');
assert.equal(talk.lines[2], 'How old are you?');
assert.deepEqual(words.words, ['bookcase', 'cupboard']);
assert.deepEqual(sounds.parts, phonicsParts('fish'));
assert.deepEqual(sounds.parts, ['f', 'i', 'sh']);
assert.deepEqual(point.items.map(z => [z.text, z.picture[1], z.label[1]]),
  [['board', 340, 300], ['ruler', 500, 460], ['desk', 420, 380]]);

// 另外九页按原件页码和活动的公开词句共同匹配，不能把故事页换成单元中其他位置的同一句。
const practice = [
  page(10, [part('Who’s he?'), part("Who's she?")]),
  page(11, [part('The letter B.'), part('K.'), part('Y.')]),
  page(12, ['green', 'blue', 'purple'].map(s => part(s))),
  page(13, [part('cat', 'figure'), part('bag', 'figure'), part('black bag')]),
  page(14, [part('B, L, U, E'), part('F, O, U, R'), part('T, H, R, E, E')]),
  page(16, [part('pencil', 'figure'), part('How many desks?')]),
  page(17, [part('pink ruler'), part('There are a lot of books.')]),
  page(18, [part('ruler', 'figure'), part('Where’s the cupboard?')]),
  page(20, [part('This bag is for school.'), part('Is there a ruler?'), part('Pencils.')]),
];
assert.deepEqual(englishStudies(undefined, practice), []);
assert.deepEqual(englishStudies(source, practice.map(p => ({ ...p, page: p.page + 1 }))), []);
assert.deepEqual(englishStudies(source, practice.map(p => page(p.page, p.zones[0].children!.slice(1)))), []);
const exercises = englishStudies(source, practice);
assert.deepEqual(exercises.map(e => e.page), practice.map(p => p.page));
assert.deepEqual(exercises.map(e => e.kind === 'practice' && e.cards.length), [2, 3, 3, 3, 3, 3, 3, 3, 3]);
const blending = exercises[3], position = exercises[7];
assert.ok(blending.kind === 'practice' && position.kind === 'practice');
assert.deepEqual(blending.cards[2].picture, { type: 'letters', tiles: ['b', 'l', '?', 'ck'] });
assert.deepEqual(position.cards.map(c => c.reply), ['It’s on the book.', 'It’s under the book.', 'It’s next to the book.']);
