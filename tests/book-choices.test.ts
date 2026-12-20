/** 用孩子页实际内联的选择处理器接收老师定稿。点按前可以换页、换小问或更新教材，不能退到新题的默认示范。 */
import './_check.ts';
import assert from 'node:assert/strict';
import type { BubbleAct, GuideTarget } from '../src/schema/lesson.ts';
import { CHOICES_JS } from '../src/ui/kid/book-choices.ts';

const origin = 4, id = '81-2', page = 86;
const first = { page, id, method: '换方向', origin, from: origin };
const alt = { ...first, method: '想乘法', from: 2 };
const travel = { page: 68, id: '63-3.1', method: 'travel', origin: 0, from: 0 };
const clues = { ...travel, method: 'clues' };
const chairs = { page: 111, id: '106-1.1', method: 'chairs', origin: 0, from: 0 };
type Playing = { method: string; from: number; clip: 'peek' | 'hint' | 'part' };
function fixture(playing?: Playing, layout: 'math' | 'prose' = 'math') {
  const practice = { page, zone: id, start: origin }, material = { page: 'book', revision: 'r1', generation: 'g1' };
  const prose = layout === 'prose';
  const LS = { on: true, l: { at: 'book', layout, practice: prose ? null : practice }, material, answer: prose ? null : { job: '1' } };
  const methods = [
    { id: first.method, captions: [...'甲乙丙丁戊己庚'], clips: { 4: { peek: 1, hint: 2 } } },
    { id: alt.method, captions: [...'七八九十'], starts: { 2: 0, 4: 2 }, clips: { 2: { hint: 1 } } },
    { id: '只讲前一问', captions: ['其他'], forStep: 2 },
    { id: '另一组', captions: ['其他'], topic: '另一组' },
  ];
  const short = (id: string, topic?: string) => ({
    id, topic, captions: ['先看看', '想一想', '试一试'], clips: { 0: { peek: 1, hint: 2, part: 3 } },
  });
  const garden = [
    ...Array.from({ length: 9 }, (_, i) => short('other' + i, '另一组' + i)),
    short(travel.method, '银行和飞行'), short(clues.method, '银行和飞行'),
  ];
  const info = prose ? [
    { guide: { id: chairs.id, page: chairs.page, methods: [short(chairs.method), short('listen')] } },
    { guide: { id: travel.id, page: travel.page, methods: garden } },
    { guide: { id: '63-3.2', page: travel.page, methods: [short('sum'), short('detail')] } },
  ] : [{ guide: { page, id, methods } }];
  const k = prose && playing?.method !== chairs.method ? 1 : 0;
  const RD = {
    at: LS.l.at, revision: material.revision, generation: material.generation, info, k: playing ? k : -1,
    guide: playing && { id: info[k].guide.id, defaultFrom: prose ? 0 : origin, ...playing }, closedGuide: null, mode: playing ? 'paused' : '',
  };
  const ui = new Function('LS', 'RD', `
    let click, comparing = false, square = false;
    const guidingSquares = () => square;
    const activeTool = () => comparing ? { open:true, pose:{ compare:true } } : undefined;
    const REEL = false, LV = { on:true, turnJob:'1', model:{ status:'quiet' } }, S = { tutor:{ name:'老师' }, date:'今天' }, press = null;
    const noop = () => {}, tcOpen = () => null, guideOk = () => true, lessonPage = l => ({ kind:'book', layout:l.layout });
    const zrOn = () => false, sayOk = () => true, tianzigeData = async () => ({ strokes:[1] });
    const pickSay = char => { RD.closedGuide = null; calls.push(['认字', char]); }, pickShow = char => calls.push(['笔顺', char]);
    const practiceKey = q => [q.page,q.zone,q.start].join('/'), lsActs = a => a || [], lsShow = noop, cvGhost = noop, clearVoiceHint = noop;
    const $ = () => ({ hidden:true, addEventListener: (_, cb) => { click = cb; } }), document = { addEventListener:noop };
    const calls = [], readTap = m => calls.push([m.guideMethod, m.guideStep, m.origin, m.hint, m.peek]), readToggle = () => calls.push(['重听']);
    ${CHOICES_JS}
    return {
      calls, focusSquare: value => { square = value; }, compare: value => { comparing = value; }, manual: () => choiceCurrent()?.actions, dismiss: choiceClose, reopen: () => choiceShow(choiceCurrent()),
      close: () => {
        choiceClear(); RD.closedGuide = { ...guidePosition(), closed:true };
        RD.guide = null; RD.k = -1; RD.mode = '';
      },
      offer: async (target, actions, char) => {
        choiceClear(); choices.turn = { job:'1', key:choiceKey() };
        await choiceOffer({ job:'1', lines:[{ acts:[{ do:{ k:'气泡', text:'看这里', actions, target, char } }] }] });
        return choiceView().choice?.actions;
      },
      tap: action => click({ target:{ closest:() => ({ dataset:{action} }) }, currentTarget:{ blockedUntil:0 } }),
    };
  `)(LS, RD) as {
    calls: unknown[]; focusSquare(value: boolean): void; compare(value: boolean): void; manual(): string[] | undefined; dismiss(): void; reopen(): void; close(): void;
    offer(target: GuideTarget | undefined, actions: BubbleAct['actions'], char?: string): Promise<string[] | undefined>;
    tap(action: string): void;
  };
  return { ...ui, material, practice, methods, garden, RD };
}

const changed = fixture();
await changed.offer(first, ['给点提示']);
changed.compare(true);
changed.tap('给点提示');
assert.deepEqual(changed.calls, [], '换图后不误播原题的建议');
assert.equal(await changed.offer(first, ['讲一讲']), undefined);
assert.equal(changed.manual(), undefined, '点老师签也不显示原题讲解');
changed.compare(false);
changed.focusSquare(true);
assert.equal(changed.manual(), undefined, '手势引导和独立手写时不叠加讲稿选项');
changed.focusSquare(false);
assert.deepEqual(changed.manual(), ['给点提示', '讲一讲']);

const draft = fixture();
assert.deepEqual(draft.manual(), ['给点提示', '讲一讲']);
assert.deepEqual(await draft.offer(alt, ['讲一讲', '给点提示']), ['给点提示', '讲一讲']);
assert.deepEqual(draft.calls, [], '只给选择，等孩子点');
draft.tap('给点提示');
assert.deepEqual(draft.calls, [[alt.method, 2, 4, true, false]]);
assert.deepEqual(await draft.offer({ ...first, peek: true }, ['给点提示']), ['给点提示']);
draft.tap('给点提示');
assert.deepEqual(draft.calls.at(-1), [first.method, 4, 4, true, true]);
for (const change of [{ page: 87 }, { id: '其他题' }, { method: '另一组', from: 0 }, { method: '只讲前一问', from: 0 }, { origin: 2 }, { from: 0 }, { peek: true as const }]) {
  assert.equal(await draft.offer({ ...alt, ...change }, ['给点提示', '讲一讲']), undefined);
}
const hint = fixture({ ...alt, clip: 'hint' });
assert.deepEqual(hint.manual(), ['讲一讲', '再听一遍']);
await hint.offer(undefined, ['讲一讲']);
hint.tap('讲一讲');
assert.deepEqual(hint.calls, [[alt.method, 2, 4, false, false]], '备选的提示接回同一讲法的同一小问');
await hint.offer(first, ['换个讲法', '再听一遍']);
hint.tap('换个讲法');
assert.deepEqual(hint.calls.at(-1), [first.method, 4, 4, false, false]);
await hint.offer(first, ['换个讲法', '再听一遍']);
hint.tap('再听一遍');
assert.deepEqual(hint.calls.at(-1), ['重听']);
const full = fixture({ ...first, clip: 'part' });
assert.deepEqual(full.manual(), ['换个讲法', '再听一遍']);
assert.deepEqual(await full.offer(alt, ['换个讲法', '给点提示']), ['给点提示', '换个讲法']);
full.tap('给点提示');
assert.deepEqual(full.calls, [[alt.method, 2, 4, true, false]], '换讲法也能先听短提示');
for (const change of ['换小问', '换版本', '撤下备选']) {
  const ui = fixture();
  await ui.offer(alt, ['讲一讲']);
  if (change === '换小问') ui.practice.start = 2;
  if (change === '换版本') ui.material.generation = 'g2';
  if (change === '撤下备选') ui.methods.splice(1, 1);
  ui.tap('讲一讲');
  assert.deepEqual(ui.calls, [], change + '后旧气泡失效');
}

const idle = fixture(undefined, 'prose');
assert.equal(idle.manual(), undefined, '语文未开讲解时点老师仍走朗读');
assert.equal(await idle.offer(undefined, ['讲一讲']), undefined);
assert.deepEqual(await idle.offer(clues, ['讲一讲', '给点提示', '再听一遍']), ['给点提示', '讲一讲']);
assert.deepEqual(idle.calls, [], '讲法 11 也要等孩子点');
idle.dismiss();
assert.equal(idle.manual(), undefined, '收起建议后点老师仍走朗读');
assert.deepEqual(await idle.offer({ ...clues, peek: true }, ['给点提示', '讲一讲']), ['给点提示']);
idle.tap('给点提示');
assert.deepEqual(idle.calls, [[clues.method, 0, 0, true, true]]);
for (const change of [{ page: 69 }, { id: chairs.id }, { method: '未安装' }, { origin: 1 }, { from: 1 }]) {
  assert.equal(await idle.offer({ ...clues, ...change }, ['给点提示', '讲一讲']), undefined);
}
assert.deepEqual(await idle.offer(undefined, ['听读音'], '行'), ['听读音']);
idle.tap('听读音');
assert.deepEqual(idle.calls.at(-1), ['认字', '行']);

const char = fixture({ ...travel, clip: 'part' }, 'prose');
char.close();
await char.offer(undefined, ['听读音', '看笔顺'], '行');
char.tap('听读音');
assert.deepEqual(char.manual(), ['听读音', '看笔顺'], '听单字会清空收起的讲解，仍可点老师再选认字动作');
char.reopen();
char.tap('看笔顺');
assert.deepEqual(char.calls, [['认字', '行'], ['笔顺', '行']]);
char.material.generation = 'g2';
assert.equal(char.manual(), undefined, '换教材后不再重开旧认字卡');
const expired = fixture({ ...travel, clip: 'part' }, 'prose');
expired.close();
await expired.offer(clues, ['给点提示']);
expired.RD.closedGuide = null;
expired.tap('给点提示');
assert.deepEqual(expired.calls, [], '收起的定格失效，不能把旧讲解按钮当作首次推荐');
const late = fixture({ ...travel, clip: 'part' }, 'prose');
late.close();
const pending = late.offer(undefined, ['看笔顺'], '行');
late.RD.closedGuide = null;
assert.equal(await pending, undefined, '认字卡尚未打开时，查询期间定格改变仍须丢弃迟到的回复');

const paused = fixture({ ...travel, clip: 'hint' }, 'prose');
assert.deepEqual(paused.manual(), ['讲一讲', '再听一遍']);
await paused.offer(undefined, ['讲一讲']);
paused.tap('讲一讲');
assert.deepEqual(paused.calls, [[travel.method, 0, 0, false, false]]);
await paused.offer(clues, ['换个讲法']);
paused.tap('换个讲法');
assert.deepEqual(paused.calls.at(-1), [clues.method, 0, 0, false, false]);
// 同页先读词再仿写。当前片段没关不能跨题，收起后只能从指定新题的开头播。
const other = { ...travel, id: '63-3.2', method: 'detail' };
const next = fixture({ ...travel, clip: 'part' }, 'prose');
assert.equal(await next.offer(other, ['给点提示']), undefined);
next.close();
assert.equal(await next.offer({ ...other, from: 1 }, ['给点提示']), undefined);
assert.deepEqual(await next.offer(other, ['给点提示', '换个讲法', '再听一遍']), ['给点提示']);
next.tap('给点提示');
assert.deepEqual(next.calls, [['detail', 0, 0, true, false]]);
next.material.generation = 'g2';
assert.equal(await next.offer(other, ['给点提示']), undefined);
for (const state of ['定格', '收起']) {
  if (state === '收起') paused.close();
  for (const wrong of [{ ...clues, method: 'other0' }, chairs]) {
    assert.equal(await paused.offer(wrong, ['给点提示', '换个讲法', '讲一讲']), undefined, state + '后不能串组串题');
  }
  await paused.offer(clues, ['给点提示']);
  paused.tap('给点提示');
  assert.deepEqual(paused.calls.at(-1), [clues.method, 0, 0, true, false]);
}
assert.equal(await paused.offer(undefined, ['再听一遍']), undefined);
assert.deepEqual(await paused.offer(clues, ['讲一讲', '换个讲法', '再听一遍']), ['讲一讲']);
paused.tap('讲一讲');
assert.deepEqual(paused.calls.at(-1), [clues.method, 0, 0, false, false]);
const whole = fixture({ ...chairs, clip: 'part' }, 'prose');
assert.deepEqual(whole.manual(), ['换个讲法', '再听一遍'], '未分组的园地题整题内换讲法');
await whole.offer({ ...chairs, method: 'listen' }, ['换个讲法']);
whole.tap('换个讲法');
assert.deepEqual(whole.calls, [['listen', 0, 0, false, false]]);
for (const change of ['换教材', '换课', '撤下短片', '换组']) {
  const ui = fixture({ ...travel, clip: 'part' }, 'prose');
  await ui.offer(clues, ['给点提示']);
  if (change === '换教材') ui.material.generation = 'g2';
  if (change === '换课') ui.material.page = 'other';
  if (change === '撤下短片') ui.garden.pop();
  if (change === '换组') ui.RD.guide!.method = 'other0';
  ui.tap('给点提示');
  assert.deepEqual(ui.calls, [], change + '后旧建议失效');
  assert.equal(await ui.offer(clues, ['给点提示']), undefined);
}
