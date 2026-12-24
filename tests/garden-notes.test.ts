/** 孩子圈了或说起一道语文题时，给老师挑哪一份备课。用自造的分块，挑不准就不给，免得拿别的题的答案去问。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { gardenNotes } from '../src/runtime/context/book-explanation.ts';
import type { Zone, ZonePage } from '../src/schema/index.ts';

const box: Zone['box'] = [0, 0, 1000, 100];
const zone = (id: string, cues?: string[], more: Partial<Zone> = {}): Zone => ({
  id, kind: 'problem', label: id, box, ...(cues ? { teacher: { goal: '练' + id, hint: '看图', note: '先听孩子说。', cues } } : {}), ...more,
});
const zones: ZonePage[] = [
  { page: 1, zones: [
    zone('段一', ['小桥', '拍1']),
    zone('题一', ['第1题', '加点字']),
    zone('表', ['部首'], { children: [zone('表头'), zone('认字栏', ['诚怎么读'])] }),
    zone('例句', ['加点字', '拍10']),
  ] },
  { page: 2, zones: [
    zone('段一续', undefined, { cont: '段一' }),
    zone('新一组', ['新花园'], { cont: '题一' }),
    zone('题二', ['第2题', '小桥']),
    zone('没备课'),
  ] },
] as ZonePage[];
const ask = (text: string, page = 1, ...circled: string[]) => gardenNotes(text, zones, new Set([page]), new Set(circled));

for (const [text, page, id] of [
  ['第一题怎么做', 1, '题一'], ['第 １ 题', 2, '题一'], ['第二题', 1, '题二'],
  ['小桥是什么', 1, '段一'], ['小桥是什么', 2, '题二'], ['部首在哪儿查', 2, '表'],
  ['拍10怎么读', 1, '例句'], ['拍1怎么读', 1, '段一'],
] as const) assert.equal(ask(text, page)?.zone, id, text);
assert.equal(ask('第一题还是第二题'), undefined, '说了两道题就不猜');
assert.equal(ask('加点字怎么读'), undefined, '两处都对得上就不猜');
assert.equal(ask('这道不会'), undefined);
assert.equal(ask('这道不会', 2, '没备课'), undefined);

// 圈了哪儿比说了什么可靠。续行没有自己的备课才回到上一页
assert.equal(ask('第二题这儿', 1, '题一')?.zone, '题一');
assert.equal(ask('这儿', 2, '段一续')?.zone, '段一');
assert.equal(ask('这儿', 2, '新一组')?.zone, '新一组');
assert.equal(ask('这儿', 1, '表头')?.zone, '表');
assert.equal(ask('这儿', 1, '认字栏')?.zone, '认字栏');

assert.deepEqual(ask('第一题')?.notes, ['题一', '练题一', '卡住时：看图', '先听孩子说。']);
for (const text of ['第一题我想自己写', '第一题我先自己连，可以吗？', '第一题等我读完']) {
  assert.match(ask(text)!.notes.join(), /我等你/, text);
}
for (const text of ['第一题我自己写的对吗？', '第一题我想自己写，还是不会']) {
  assert.doesNotMatch(ask(text)!.notes.join(), /我等你/, text);
}
console.log('按圈选、题号和备课短语挑题，挑不准不给，孩子要自己试就等着，都通过');
