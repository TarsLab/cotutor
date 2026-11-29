/** 对话索引纯函数:命名、并入运行结果、session 只记一次。 */
import { addMessage, applyRun, currentThread, emptyIndex, jobId, lastJobOf, sessionFor } from '../src/runtime/journal/conversation.ts';
import { localDate, localMinute, weekOf } from '../src/shared/time.ts';
import { conversationFiles, threads } from '../src/schema/index.ts';
import { deriveKidView } from '../src/runtime/kid-view.ts';
import { sumTokens } from '../src/shared/tokens.ts';
import { parseTranscript } from '../src/brain/transcript.ts';
import { ConversationIndexSchema } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const d = new Date(2026, 8, 8, 16, 20);
check('本地日期与分钟', localDate(d) === '2026-09-08' && localMinute(d) === '2026-09-08T16:20' && jobId(d, 3) === '1620-3');
{
  const w = weekOf('2026-10-14', '2026-10-14');
  const back = weekOf('2026-10-07', '2026-10-14');
  check('七天日期条:以今天结尾;往前第 7 天落到上一段;跨月、跨年按日历', w.length === 7 && w[0] === '2026-10-08' && w[6] === '2026-10-14' && weekOf('2026-10-08', '2026-10-14')[0] === '2026-10-08' && back[6] === '2026-10-07' && back[0] === '2026-10-01' && weekOf('2026-03-01', '2026-03-02')[0] === '2026-02-24' && weekOf('2027-01-02', '2027-01-02')[0] === '2026-12-27', JSON.stringify({ w, back }));
}
const f = conversationFiles('/ws/conversations', 'math-tutor', '2026-09-08');
check('文件命名', f.index === '/ws/conversations/math-tutor/2026-09-08.json' && f.log('1620-3') === '/ws/conversations/math-tutor/2026-09-08.1620-3.log');

let idx = emptyIndex('math-tutor', '2026-09-08');
check('空索引', idx.session === null && idx.messages.length === 0);
idx = addMessage(idx, { job: '1620-1', thread: '1620-1', at: '2026-09-08T16:20', from: 'kid', text: '不懂', result: 'running', artifacts: [] });
const t = parseTranscript('{"kind":"session","id":"s-9"}\n{"kind":"result","final":{"ok":true,"text":"是借位。","reason":null,"inTokens":1000,"outTokens":30}}');
const after = applyRun(idx, '1620-1', { transcript: t, kidView: deriveKidView(t, { replyMaxChars: 60 }), runtime: 'claude' });
check('并入结果:token 记下(输入含缓存读),报的钱数不认', after.messages[0].result === 'ok' && after.messages[0].kidText === '是借位。' && after.messages[0].tokens?.in === 1000 && after.messages[0].tokens.out === 30 && !('costUsd' in after.messages[0]) && !('costUsd' in after), JSON.stringify(after.messages[0]));
check('session 记下', after.session?.id === 's-9' && after.session.runtime === 'claude');
const t2 = parseTranscript('{"kind":"session","id":"s-9"}\n{"kind":"result","final":{"ok":true,"text":"再讲。","reason":null,"inTokens":1200,"outTokens":40}}');
const again = applyRun(addMessage(after, { job: '1630-2', thread: '1620-1', at: '2026-09-08T16:30', from: 'kid', text: '再', result: 'running', artifacts: [] }), '1630-2', { transcript: t2, kidView: deriveKidView(t2, { replyMaxChars: 60 }), runtime: 'claude' });
check('一天的 token 合计、旧对象不动;没报 token 的轮不算', JSON.stringify(sumTokens(again.messages)) === '{"in":2200,"out":70}' && sumTokens([{}]) === null && idx.messages[0].result === 'running');
{
  const mixed = ['a', 'a', 'c', 'c', 'e', 'e'].map((thread, i) => ({ thread, job: 'abcdef'[i], from: 'kid' as const }));
  check('threads:消息按保存的话题归组', threads(mixed).join() === 'a,a,c,c,e,e' && currentThread({ messages: mixed }) === 'e' && currentThread({ messages: [] }) === null);
  check('lastJobOf:话题末条;没有 → null', lastJobOf({ messages: mixed }, 'a') === 'b' && lastJobOf({ messages: mixed }, 'c') === 'd' && lastJobOf({ messages: mixed }, 'zz') === null);
  check('sessionFor:话题有会话就是它,没有 → null', sessionFor({ sessions: {} }, 'e') === null && sessionFor({ sessions: { a: { id: 's-a', runtime: 'claude' } } }, 'a')?.id === 's-a');
}
{
  // applyRun 按话题记会话:新话题拿到新 id 记进 sessions,顶层 session = 当前话题的;接旧话题时 resume 它的
  let idx = emptyIndex('math-tutor', '2026-09-08');
  const run = (_job: string, sid: string) => parseTranscript(`{"kind":"session","id":"${sid}"}\n{"kind":"result","final":{"ok":true,"text":"好。","reason":null}}`);
  idx = addMessage(idx, { job: '1', thread: '1', at: 'x', from: 'kid', text: 'a', result: 'running', artifacts: [] });
  idx = applyRun(idx, '1', { transcript: run('1', 's-1'), kidView: deriveKidView(run('1', 's-1'), { replyMaxChars: 60 }), runtime: 'claude' });
  idx = addMessage(idx, { job: '2', thread: '2', at: 'x', from: 'kid', text: 'b', result: 'running', artifacts: [] });
  idx = applyRun(idx, '2', { transcript: run('2', 's-2'), kidView: deriveKidView(run('2', 's-2'), { replyMaxChars: 60 }), runtime: 'claude' });
  check('两个话题两个会话,顶层 = 当前(第二个)', idx.sessions['1']?.id === 's-1' && idx.sessions['2']?.id === 's-2' && idx.session?.id === 's-2', JSON.stringify(idx.sessions));
  idx = addMessage(idx, { job: '3', thread: '1', at: 'x', from: 'kid', text: 'c', result: 'running', artifacts: [] });
  idx = applyRun(idx, '3', { transcript: run('3', 's-1'), kidView: deriveKidView(run('3', 's-1'), { replyMaxChars: 60 }), runtime: 'claude' });
  check('接回第一个话题:sessions 不变,顶层换成它', idx.sessions['1']?.id === 's-1' && idx.sessions['2']?.id === 's-2' && idx.session?.id === 's-1' && currentThread(idx) === '1', JSON.stringify(idx.session));

}
{
  const row = { job: 'j', at: '2026-11-25T12:00', from: 'kid', text: '再想想' };
  const index = { tutor: 'math-tutor', date: '2026-11-25' };
  const saved = ConversationIndexSchema.parse({ ...index, messages: [row, { ...row, job: 'k', thread: 'k', via: { button: 'unknown' } }] });
  check('缺话题的行跳过，按钮无法识别时仍能看这轮', saved.messages.length === 1 && saved.messages[0].job === 'k' && saved.messages[0].via === undefined);
  const old = ConversationIndexSchema.parse({ ...index, messages: [{ ...row, thread: 'j', base: 'photo', opening: true, text: '回来了', kidText: '上次读到哪里？' }] }).messages[0];
  check('旧话题丢掉拍照底和应用代发的话，老师的讲稿仍能看', old.base === undefined && !('opening' in old) && old.text === '' && old.kidText === '上次读到哪里？');
  check('有话题但正文损坏仍然报错', !ConversationIndexSchema.safeParse({ ...index, messages: [{ ...row, thread: 'j', text: 3 }] }).success);
}
// 2026-10-22 起不认老数据(板书时代的话题挪出了 workspace):from 只认 kid / system;删话题要用的 memoryLines、diaryBlock 照存
{
  check('from: parent 不认了', !ConversationIndexSchema.safeParse({ tutor: 'x', date: '2026-10-04', messages: [{ job: '1902-3', thread: '1902-3', at: 'x', from: 'parent', text: '工作台发的', result: 'ok', artifacts: [] }] }).success);
  const one = ConversationIndexSchema.parse({ tutor: 'x', date: '2026-10-22', messages: [{ job: '1901-2', thread: '1901-2', at: 'x', from: 'kid', text: '孩子说的', result: 'ok', artifacts: [], memoryLines: [{ before: null, after: '- 2026-10-22 爱抢答' }], diaryBlock: '## 数学 · 平均分\n' }] });
  const b = one.messages[0];
  check('删话题要用的 memoryLines、diaryBlock 照存', b.memoryLines?.[0].after === '- 2026-10-22 爱抢答' && b.memoryLines[0].before === null && b.diaryBlock === '## 数学 · 平均分\n');
}

done();
