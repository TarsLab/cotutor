/**
 * 填空、连线和全宽答卷共用的交卷过程。回应只属于当前这次提交，不能由打开答卷、
 * 重连或读回旧勋章触发。服务端决定是否通过，动画不改变交卷结果。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { paperNote, paperPrompt } from '../../schema/book-squares.ts';
import type { GradeResult } from './book-square-grade.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { usePaperFace } from './book-paper-face.ts';

type Reply = {
  state: 'confirm' | 'missing' | 'checking' | 'partial' | 'complete' | 'retry' | 'unclear' | 'unavailable' | 'writing' | 'saved';
  text: string;
};
function response({ verdict, medal, feedback }: GradeResult): Reply {
  if (verdict === 'saved') return { state: 'saved', text: paperPrompt.saved };
  if (!verdict || verdict === 'pending' || verdict === 'unavailable')
    return { state: 'unavailable', text: paperPrompt.unavailable };
  const state = verdict === 'unclear' ? 'unclear' : verdict !== 'correct' ? 'retry' : medal ? 'complete' : 'partial';
  return { state, text: paperNote(feedback?.text) || paperPrompt[state] };
}

export function usePaperFeedback(voice: GridVoice | undefined, medal: boolean) {
  const [reply, setReply] = useState<Reply>();
  const [awarded, setAwarded] = useState(false);
  const request = useRef<symbol>();
  const pending = reply?.state === 'checking';
  const complete = reply?.state === 'complete';

  useLayoutEffect(() => () => { request.current = undefined; }, []);
  useLayoutEffect(() => () => voice?.stop(), [voice]);
  useLayoutEffect(() => {
    if (!complete || !medal) return;
    // 先让老师回应，再把勋章落到题号上。配音不可用也能完成，孩子随时可以返回。
    const award = () => { setAwarded(true); voice?.award(); };
    if (voice) return voice.after(950, award);
    const timer = window.setTimeout(award, 950);
    return () => window.clearTimeout(timer);
  }, [complete, medal, voice]);

  const dismiss = () => {
    if (!reply || pending || reply.state === 'writing') return;
    voice?.stop();
    // 保持原句的占位。补写第二笔前纸面不能变高，否则同一处的笔尖会落进另一行。
    setReply(reply.state === 'confirm' ? undefined : { ...reply, state: 'writing' });
  };
  const submit = async (checking: string, grade: () => Promise<GradeResult>) => {
    if (request.current) return;
    const token = request.current = Symbol();
    voice?.stop();
    voice?.unlock();
    setAwarded(false);
    setReply({ state: 'checking', text: checking });
    // 在按钮事件内、切到批改状态之前取卷面。画布还未就绪时保留原笔，不退回只读散字。
    let result: GradeResult;
    try { result = await grade(); }
    catch { result = { passed: [], medal: false, verdict: 'unavailable' }; }
    if (request.current !== token) return;
    request.current = undefined;
    const next = response(result);
    setReply(next);
    if (result.feedback?.text === next.text) void voice?.feedback(result.feedback);
    return result;
  };
  // 漏填提醒先在本机完成，只有确认交卷才会请求批改或配音。
  const remind = (text: string, confirm = false) => {
    if (request.current) return;
    voice?.stop();
    setReply({ state: confirm ? 'confirm' : 'missing', text });
  };
  return { reply, pending, dismiss, remind, submit, showMedal: medal && !pending && (!complete || awarded) };
}

export function PaperReply({ reply, resume, send, bottom, keepSpace = !bottom }: {
  reply?: Reply; bottom?: boolean; keepSpace?: boolean; resume(): void; send(root: HTMLElement): void;
}) {
  const state = reply?.state;
  usePaperFace(!state || state === 'writing' ? undefined : state === 'checking' ? 'checking' : 'reply');
  if (!reply || (!keepSpace && state === 'writing')) return null;
  const spacer = state === 'writing';
  // 横屏时气泡较窄。合卷的小问各占一行，避免「6 行」和「6 张」的单位折到下一行。
  const short = reply.text.match(/^([^。！]{1,10}[。！])(第.{1,2}问\d+.{1,3}，)(第.{1,2}问\d+.{1,3}。)$/)
    ?? reply.text.match(/^([^。！]{1,10}[。！])(.{1,11})$/);
  return <div className={'bk-paper-line' + (spacer ? '' : ' bk-paper-feedback')} data-bottom={bottom} data-state={state} data-long={reply.text.length > 27}
    aria-hidden={spacer} role={spacer ? undefined : 'status'}><span>
      {short ? short.slice(1).map((line, i) => <b key={i}>{line}</b>) : reply.text}
      {state === 'confirm' && <span className="bk-paper-confirm">
        <button type="button" className="bk-paper-resume" onClick={resume}>去补写</button>
        <button type="button" className="bk-paper-anyway" onClick={e => {
          const root = e.currentTarget.closest<HTMLElement>('.bk-answer-paper');
          if (root) send(root);
        }}>先交</button>
      </span>}
    </span></div>;
}
