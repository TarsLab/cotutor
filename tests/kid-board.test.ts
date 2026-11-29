/** 孩子端按轮取讲稿与动作、字幕和输入条的纯函数，以及设备分类、拼音调号和点词排版。 */
import {
  barNext,
  deviceFor,
  isQuestion,
  lineDurationMs,
  plainLine,
  sectionsFromMessages,
  toneMark,
  type BoardLine,
  type BoardMessage,
  type BoardSection,
} from '../src/board/presentation.ts';
import { wordLayout } from '../src/ui/kid/word-layout.ts';
import { check, done } from './_check.ts';

const L = (text: string, extra: Partial<BoardLine> = {}): BoardLine => ({ text, ask: isQuestion(text), ...extra });

// ---- 讲稿一句 ----
check('念的时候去掉方括号', plainLine('[画蛇添足]是成语') === '画蛇添足是成语' && plainLine('没有括号') === '没有括号');
// 问句认半角与全角问号(2026-10-04:真老师写「你想问什么呀？」,原来只认半角,孩子端念完不停)
check('isQuestion:半角、全角问号都算;句号不算', isQuestion('每人几块?') && isQuestion('每人几块？') && isQuestion(' 好吗？ ') && !isQuestion('好的。'));
check('拼音调号:标在 a / e 上,ou 标在 o,否则最后一个元音;5 是轻声;认不出的原样', toneMark('shi4') === 'shì' && toneMark('hao3') === 'hǎo' && toneMark('gou3') === 'gǒu' && toneMark('lv4') === 'lǜ' && toneMark('ma5') === 'ma' && toneMark('abc') === 'abc');

// ---- 条目 → 节 ----
{
  const s1: BoardSection = { lines: [L('拿走 8 根。'), L('还剩几根?')] };
  const acts: BoardSection = { lines: [], acts: [{ name: '翻', arg: '白纸' }] };
  const msgs: BoardMessage[] = [
    { job: '1', pending: false, section: s1 },
    { job: '2', pending: false, section: { lines: [] } },
    { job: '3', pending: false, section: acts },
    { job: '4', pending: false, section: null },
    { job: '5', pending: true, section: { lines: [L('先看第一句。')], partial: true } },
    { job: '6', pending: true, section: { lines: [], partial: true } },
  ];
  const es = sectionsFromMessages(msgs);
  check('有讲稿或动作的出节;没有的、出错的不出;还在跑的有句才出 partial 节', es.map((e) => e.job).join() === '1,3,5' && es[2].partial === true && es[0].partial === undefined, JSON.stringify(es.map((e) => [e.job, e.partial])));
  check('第一句前面的动作跟着节走', JSON.stringify(es[1].acts) === JSON.stringify(acts.acts));
}

check('输入条:点 → 打字;按住 → 说话;松手 / 取消 / 发出 / 失焦 → 闲置', barNext('idle', 'tap') === 'typing' && barNext('idle', 'holdStart') === 'holding' && barNext('holding', 'holdEnd') === 'idle' && barNext('holding', 'holdCancel') === 'idle' && barNext('typing', 'sent') === 'idle' && barNext('typing', 'blur') === 'idle' && barNext('typing', 'tap') === 'typing');
check('端:宽 ≥ 900 且横 → 平板横屏;短边 ≥ 600 → 平板竖屏;其余手机', deviceFor(1180, 820) === 'tablet-landscape' && deviceFor(820, 1180) === 'tablet-portrait' && deviceFor(390, 844) === 'phone' && deviceFor(899, 500) === 'phone' && deviceFor(1024, 768) === 'tablet-landscape');
check('一句按字数估多久,至少 1.2 秒', lineDurationMs('短') === 1200 && lineDurationMs('[十个字十个字十个字十]') === 2600);

// ---- 点字弹的四线三格:排版按 advance + 字间距,分开写时段与段之间再空开 ----
{
  const G = { a: { advance: 1 }, p: { advance: 1 }, l: { advance: 0.2 }, e: { advance: 0.95 } };
  const lay = wordLayout('apple', G, { gap: 0.2, space: 0.5 });
  const lsp = wordLayout('apple', G, { gap: 0.2, space: 0.5, chunks: ['ap', 'ple'], split: true });
  const two = wordLayout('ice cream', { i: { advance: 0.2 }, c: { advance: 0.8 }, e: { advance: 0.95 }, r: { advance: 0.6 }, a: { advance: 1 }, m: { advance: 1.4 } }, { gap: 0.2, space: 0.5 });
  check('四线三格:排版逐字前进,分开写时第二段整体右移 0.8,空格只前进', lay.slots.map((x) => +x.x.toFixed(2)).join() === '0,1.2,2.4,3.6,4' && +lay.width.toFixed(2) === 4.95 && lsp.slots.map((x) => x.chunk).join() === '0,0,1,1,1' && +(lsp.slots[2].x - lay.slots[2].x).toFixed(2) === 0.8 && +(lsp.slots[4].x - lay.slots[4].x).toFixed(2) === 0.8 && two.slots.length === 8 && +(two.slots[3].x - two.slots[2].x).toFixed(2) === 1.85, JSON.stringify([lay, lsp.slots]));
}

done();
