/** 用孩子页实际内联的选择处理器接收老师定稿。点按前可以换页、换小问或更新教材，不能退到新题的默认示范。 */
import './_check.ts';
import assert from 'node:assert/strict';
import type { BubbleAct, GuideTarget } from '../src/schema/lesson.ts';
import { CHOICES_JS } from '../src/ui/kid/book-choices.ts';

const origin = 4, id = '81-2', page = 86;
const first = { page, id, method: '换方向', origin, from: origin };
const alt = { ...first, method: '想乘法', from: 2 };
function fixture(playing?: { method: string; from: number; clip: 'peek' | 'hint' | 'part' }) {
  const practice = { page, zone: id, start: origin }, material = { revision: 'r1', generation: 'g1' };
  const LS = { on: true, l: { at: 'book', practice }, material, answer: { job: '1' } };
  const methods = [
    { id: first.method, captions: [...'甲乙丙丁戊己庚'], clips: { 4: { peek: 1, hint: 2 } } },
    { id: alt.method, captions: [...'七八九十'], starts: { 2: 0, 4: 2 }, clips: { 2: { hint: 1 } } },
    { id: '只讲前一问', captions: ['其他'], forStep: 2 },
    { id: '另一组', captions: ['其他'], topic: '另一组' },
  ];
  const RD = { at: LS.l.at, info: [{ guide: { page, id, methods } }], k: 0, guide: playing && { id, defaultFrom: origin, ...playing } };
  const ui = new Function('LS', 'RD', `
    let click;
    const REEL = false, LV = { on:true, model:{ status:'quiet' } }, S = {}, press = null;
    const noop = () => {}, tcOpen = () => null, guideOk = () => true, lessonPage = () => ({ layout:'math' });
    const practiceKey = q => [q.page,q.zone,q.start].join('/'), lsActs = a => a || [], lsShow = noop, cvGhost = noop, clearVoiceHint = noop;
    const $ = () => ({ addEventListener: (_, cb) => { click = cb; } }), document = { addEventListener:noop };
    const calls = [], readTap = m => calls.push([m.guideMethod, m.guideStep, m.origin, m.hint, m.peek]), readToggle = () => calls.push(['重听']);
    ${CHOICES_JS}
    return {
      calls, manual: () => mathChoice()?.actions,
      offer: async (target, actions) => {
        choiceClear(); choices.turn = { job:'1', key:choiceKey() };
        await choiceOffer({ job:'1', lines:[{ acts:[{ do:{ k:'气泡', text:'看这里', actions, target } }] }] });
        return choiceView().choice?.actions;
      },
      tap: action => click({ target:{ closest:() => ({ dataset:{action} }) }, currentTarget:{ blockedUntil:0 } }),
    };
  `)(LS, RD) as {
    calls: unknown[]; manual(): string[];
    offer(target: GuideTarget | undefined, actions: BubbleAct['actions']): Promise<string[] | undefined>;
    tap(action: string): void;
  };
  return { ...ui, material, practice, methods };
}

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
