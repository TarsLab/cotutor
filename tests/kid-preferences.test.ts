/** 首页、听写和课页共用的内联脚本。换页面时只保留浏览器里的数据，再开一份脚本。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { KID_PREFERENCES_JS } from '../src/ui/shared/kid-preferences.ts';

const openPage = new Function('localStorage', KID_PREFERENCES_JS + '\nreturn kidPrefs;');
const rows = new Map([['kid-mic-ok', '1']]);
const storage = {
  getItem: (k: string) => rows.get(k) ?? null,
  setItem: (k: string, v: string) => rows.set(k, v),
  removeItem: (k: string) => rows.delete(k),
};
const defaults = {
  directAnswers: true, zhRate: 1, enRate: 1, scienceRate: 1,
  animation: false, sound: null, dictTable: 'ci', zhRepeat: 2, enRepeat: 2,
};
const home = openPage(storage), lesson = openPage(storage);
for (const [key, value] of Object.entries(defaults)) assert.equal(home.get(key), value);
assert.equal(rows.size, 1, '只看设置不写入');
home.set('directAnswers', false);
lesson.set('zhRate', 0.75);
home.set('scienceRate', 1.25);
lesson.set('enRate', 0.5);
home.set('sound', false);
lesson.set('zhRepeat', 1);
home.set('dictTable', 'zi');
const next = openPage(storage);
assert.equal(next.get('directAnswers'), false, '显式关闭优先于出厂开启');
assert.equal(next.get('dictTable'), 'zi');
assert.equal(next.get('zhRepeat'), 1);
assert.equal(next.get('enRepeat'), 2);
assert.equal(next.get('sound'), false);
for (const [layout, rate] of Object.entries({ prose: 0.75, english: 0.5, science: 1.25 })) {
  assert.equal(next.get(next.rateKey({ kind: 'book', layout })), rate);
}
assert.equal(next.rateKey({ kind: 'photo', read: true }, 'en'), 'enRate');
assert.equal(next.rateKey({ kind: 'photo', read: true }, 'zh'), null);
assert.equal(next.rateKey({ kind: 'photo' }, 'en'), null);
assert.equal(next.rateKey({ kind: 'book', layout: 'math' }), null);
assert.equal(next.rateKey({ kind: 'workbook' }), null);

home.set('zhRepeat', 4);
assert.equal(lesson.get('zhRepeat'), 1);
for (const [key, raw] of Object.entries({ zhRate: '{', directAnswers: '"false"', enRate: '2', dictTable: 'true' })) {
  rows.set('cotutor.kid.preference.' + key, raw);
  assert.equal(next.get(key), defaults[key as keyof typeof defaults]);
}
next.reset();
assert.deepEqual([...rows], [['kid-mic-ok', '1']]);
for (const [key, value] of Object.entries(defaults)) assert.equal(home.get(key), value);

const blocked = () => { throw new Error('浏览器拒绝存储'); };
const local = openPage({ getItem: blocked, setItem: blocked, removeItem: blocked });
assert.equal(local.get('directAnswers'), true);
local.set('directAnswers', false);
assert.equal(local.get('directAnswers'), false);
local.reset();
assert.equal(local.get('directAnswers'), true);
