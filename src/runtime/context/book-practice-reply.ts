/**
 * 数学随书试做给老师的问答对照。板日志只认小问和定格，问了什么取同话题上一轮的定稿。
 * 孩子可能只报一个数，口头换题后再问做法也要找得到最初那句题干。
 */
import { cutStateKey } from '../../board/lesson.ts';
import { sectionActs } from '../../board/lesson-fit.ts';
import { textHash } from '../../memory/vault-notes.ts';
import type { BoardEvent, BookPractice, BookPracticePosition, ConversationMessage, LessonPage } from '../../schema/index.ts';
import { cutStepsAt } from './book-practice-focus.ts';
import { oralPractice, oralRowNote } from './book-explanation.ts';

type Turn = Extract<BoardEvent, { k: 'turn' }>;
export type PracticeTurn = NonNullable<Turn['practice']>;
export interface PracticeHistory {
  last: ConversationMessage;
  find: (job: string) => ConversationMessage | undefined;
}

/** 已核过版本和小问。教具仍用按住时的步号，收起不改变步号，失效的定格不能用当前摆法顶替。 */
export function practiceTurn(at: BookPracticePosition, q: BookPractice, kid: LessonPage['kid']): PracticeTurn | undefined {
  const { base, key, revision, generation } = at;
  const cut = kid.cuts?.[cutStateKey(kid, q)];
  const steps = at.cut && cut?.revision === revision && cutStepsAt(cut, at.cut.moves);
  if (at.cut && !steps) return;
  if (!at.cut && cut?.revision === revision && cut.moves) return;
  const pose = steps && steps.at(-1)?.pose;
  const playback = [kid.guidance?.[key], kid.guidanceDone?.[key], kid.guideVisits?.[key]];
  return { base, key, revision, generation, moves: at.cut?.moves,
    ...(at.cut?.open && pose && 'shift' in pose && pose.compare && { compare: true }),
    ...(playback.some(Boolean) && { playback: textHash(JSON.stringify(playback)) }) };
}

function question(m: ConversationMessage | undefined) {
  const s = m?.section;
  if (!s || s.partial || m.result !== 'ok' || m.from !== 'kid' || m.eval || m.replayOf ||
      !s.lines.at(-1)?.ask || s.lines.some(l => l.echo) ||
      sectionActs(s).some(a => a.k === '气泡' || a.k === '建议' || a.k === '翻' || a.k === '看')) return;
  return s.lines.map(l => l.text).join('').trim();
}

/** 口头题用老师说出的开头辨认。孩子接着讲做法时，上一问已经不含题目，沿用原轮次。 */
const newProblem = /^(?:好[，。])?换一?道口头题[，。！：,:!]/u;
export function practiceReply(turn: Turn | undefined, current: PracticeTurn, history: PracticeHistory, edited: boolean) {
  const prev = turn?.practice, last = history.last;
  if (!prev || turn.job !== last.job || prev.base !== current.base || prev.key !== current.key || prev.compare !== current.compare ||
      prev.revision !== current.revision || prev.generation !== current.generation || prev.playback !== current.playback) return;
  const asked = question(last);
  if (!asked) return;
  const before = prev.moves ?? 0, now = current.moves ?? 0;
  if (now < before) return;
  const oralJob = newProblem.test(asked) ? last.job : prev.oralJob;
  if (oralJob) {
    if (edited || now !== before) return;
    const problem = oralJob === last.job ? last : history.find(oralJob);
    if (!problem || problem.thread !== last.thread) return;
    const text = question(problem);
    if (!text) return;
    if (newProblem.test(text)) return { oral: { job: oralJob, text, followup: oralJob !== last.job ? asked : undefined } };
    // 孩子另报的口头题也不挂回原页。原话留在对话里，只在这里重列能核对的排数。
    if (oralPractice(problem.text)) return { oral: { job: oralJob, rows: oralRowNote(problem.text), followup: asked } };
    return;
  }
  const change = now > before ? '上次交到第' + before + '步，这次已到第' + now + '步。' : '';
  return { note: '上一轮你问「' + asked + '」' + change };
}
