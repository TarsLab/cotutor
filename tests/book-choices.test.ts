/** 用孩子页实际内联的选择处理器接收老师定稿里的认字气泡。查字形和学过的课文要等一会儿，这期间换页、换教材就作废。 */
import './_check.ts';
import assert from 'node:assert/strict';
import type { BubbleAct } from '../src/schema/lesson.ts';
import { CHOICES_JS } from '../src/ui/kid/book-choices.ts';

function fixture({ layout = 'prose', strokes = true, lessons = ['大桥'], voice = true } = {}) {
  const material = { page: 'book', revision: 'r1', generation: 'g1' };
  const LS = { on: true, l: { at: 'book', layout }, material };
  const RD = { k: -1, mode: '', menu: false };
  const ui = new Function('LS', 'RD', 'strokes', 'lessons', 'voice', `
    let click;
    const REEL = false, LV = { on:true, turnJob:'1', model:{ status:'quiet' } }, S = { tutor:{ name:'老师' }, date:'今天' }, press = null;
    const noop = () => {}, tcOpen = () => null, lessonPage = l => ({ kind:'book', layout:l.layout });
    const sayOk = () => voice, canSend = () => true, tianzigeData = async () => strokes ? { strokes:[1] } : null;
    const api = async () => ({ lessons: lessons.map(title => ({ title })) });
    const pickSay = (char, py) => calls.push(['认字', char, py]), pickShow = char => calls.push(['笔顺', char]);
    const send = (text, opts) => calls.push([text, opts.action]);
    const practiceKey = q => JSON.stringify(q), lsActs = a => a || [], lsShow = noop, cvGhost = noop, clearVoiceHint = noop;
    const $ = () => ({ hidden:true, addEventListener: (_, cb) => { click = cb; } }), document = { addEventListener:noop };
    const calls = [];
    ${CHOICES_JS}
    return {
      calls, manual: () => choiceCurrent()?.actions, reopen: () => choiceShow(choiceCurrent()),
      offer: async (actions, char, py) => {
        choiceClear(); choices.turn = { job:'1', key:choiceKey() };
        await choiceOffer({ job:'1', lines:[{ acts:[{ do:{ k:'气泡', text:'看这里', actions, char, py } }] }] });
        return choiceView().choice?.actions;
      },
      tap: action => click({ target:{ closest:() => ({ dataset:{action} }) }, currentTarget:{ blockedUntil:0 } }),
    };
  `)(LS, RD, strokes, lessons, voice) as {
    calls: unknown[]; manual(): string[] | undefined; reopen(): void;
    offer(actions: BubbleAct['actions'], char?: string, py?: string): Promise<string[] | undefined>;
    tap(action: string): void;
  };
  return { ...ui, material, LS, RD };
}

const all: BubbleAct['actions'] = ['学过的课文', '看笔顺', '听读音'];
const ui = fixture();
assert.equal(ui.manual(), undefined, '老师没给气泡时，点老师仍走朗读');
assert.deepEqual(await ui.offer(all, '行', 'háng'), ['听读音', '看笔顺', '学过的课文'], '按钮顺序由应用排');
assert.deepEqual(ui.calls, [], '只给选择，等孩子点');
ui.tap('听读音');
assert.deepEqual(ui.manual(), ['听读音', '看笔顺', '学过的课文'], '听过读音，仍可点老师再选');
ui.reopen();
ui.tap('看笔顺');
ui.reopen();
ui.tap('学过的课文');
assert.deepEqual(ui.calls.slice(0, 2), [['认字', '行', 'háng'], ['笔顺', '行']]);
assert.match(String((ui.calls[2] as string[])[0]), /《大桥》.*“行”/);
assert.equal((ui.calls[2] as string[])[1], 'recall');
assert.deepEqual(await ui.offer(['听读音'], '桥'), ['听读音'], '只给老师选了的');

// 这一刻做不了的动作不显示，一样都做不了就没有气泡
assert.deepEqual(await fixture({ strokes: false }).offer(all, '行'), ['听读音', '学过的课文']);
assert.deepEqual(await fixture({ lessons: [], voice: false }).offer(all, '行'), ['看笔顺']);
assert.equal(await fixture({ strokes: false }).offer(['看笔顺'], '行'), undefined);
assert.equal(await fixture({ layout: 'math' }).offer(['听读音'], '行'), undefined, '数学页不认字');
assert.equal(await ui.offer(['听读音']), undefined, '没说是哪个字');

for (const [change, edit] of [
  ['换教材', (u: ReturnType<typeof fixture>) => { u.material.generation = 'g2'; }],
  ['换课', (u: ReturnType<typeof fixture>) => { u.LS.l.at = 'other'; }],
] as const) {
  const open = fixture();
  await open.offer(['看笔顺'], '行');
  edit(open);
  open.tap('看笔顺');
  assert.deepEqual(open.calls, [], change + '后旧气泡失效');
  assert.equal(open.manual(), undefined);
  const late = fixture();
  const pending = late.offer(['看笔顺'], '行');
  edit(late);
  assert.equal(await pending, undefined, change + '后丢弃迟到的查询');
}
console.log('认字气泡的按钮、失效和迟到的查询通过');
