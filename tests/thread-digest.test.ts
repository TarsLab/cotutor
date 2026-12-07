/** 长话题压缩的前情:孩子的原话一个字不动,老师说的最近 20 轮原样给、更早的只留开头一句。 */
import { DIGEST_HEAD, firstSentence, threadDigest } from '../src/runtime/context/thread-digest.ts';
import type { ConversationMessage } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const turn = (n: number, kid: string, lines: string[]): ConversationMessage => ({ job: `1200-${n}`, thread: '1200-1', at: '2026-12-06T12:00', from: 'kid', text: kid, result: 'ok', section: { lines: lines.map((text, i) => ({ i, text })) } }) as unknown as ConversationMessage;

check('开头一句:到第一个句号,后面还有话带「…」', firstSentence('你写的是「是去」。应该写「失去」。') === '你写的是「是去」。…');
check('开头一句:只有一句的原样', firstSentence('你说得对。') === '你说得对。' && firstSentence('没有标点的一句话') === '没有标点的一句话');
check('开头一句:引号跟着句号走', firstSentence('“对了！”他说。') === '“对了！”…');
check('开头一句:过 40 字截断', firstSentence(`${'长'.repeat(50)}。后面`) === `${'长'.repeat(40)}…`);

const long = '老师，我跟你说，我哥哥昨天把我的作业本撕了一半，然后我妈妈又把另外一半也撕掉了，所以那一页现在只剩下一个角了，你看看还能不能看。';
const ms = Array.from({ length: 30 }, (_v, n) => turn(n, n === 0 ? long : `第${n}句孩子的话`, [`第${n}轮第一句。`, `第${n}轮第二句,讲得很细很细。`]));
const text = threadDigest(ms);
const lines = text.split('\n');
check('前情开头说了早的只留开头一句', lines[0] === DIGEST_HEAD && DIGEST_HEAD.includes('早的只留你开头那一句'));
check('孩子的原话一个字不动(早的那几轮也是)', lines.includes(`孩子:${long}`) && ms.every((m) => lines.includes(`孩子:${m.text}`)));
check('老师说的:更早的 10 轮只留开头一句', Array.from({ length: 10 }, (_v, n) => n).every((n) => lines.includes(`老师:第${n}轮第一句。…`) && !text.includes(`第${n}轮第二句`)), text.slice(0, 400));
check('老师说的:最近 20 轮原样', Array.from({ length: 20 }, (_v, n) => n + 10).every((n) => lines.includes(`老师:第${n}轮第一句。 第${n}轮第二句,讲得很细很细。`)), text.slice(-400));

const short = threadDigest(ms.slice(0, 5));
check('不到 20 轮的话题:老师说的全原样', ms.slice(0, 5).every((_m, n) => short.includes(`老师:第${n}轮第一句。 第${n}轮第二句,讲得很细很细。`)), short);

done();
