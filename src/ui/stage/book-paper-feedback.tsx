/**
 * 填空、连线和全宽答卷共用的交卷过程。回应只属于当前这次提交，不能由打开答卷、
 * 重连或读回旧勋章触发。服务端决定是否通过，动画不改变交卷结果。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { GradeResult } from './book-square-grade.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { STAGE_SOURCE, type FromStage } from './protocol.ts';

type Reply = {
  state: 'confirm' | 'missing' | 'checking' | 'partial' | 'complete' | 'retry' | 'unclear' | 'unavailable' | 'writing';
  text: string;
};
function response({ verdict, medal, feedback }: GradeResult): Reply {
  if (!verdict || verdict === 'pending' || verdict === 'unavailable')
    return { state: 'unavailable', text: feedback?.text ?? '这次没看完，等一会儿再交给我吧。' };
  if (verdict === 'unclear') return { state: 'unclear', text: feedback?.text ?? '这处笔迹我没看清，暂时没法批改。' };
  if (verdict !== 'correct') return { state: 'retry', text: feedback?.text ?? '这里需要订正。' };
  return medal ? { state: 'complete', text: feedback?.text ?? '全对了！' }
    : { state: 'partial', text: feedback?.text ?? '这次交的答案都对了。' };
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
    setReply(response(result));
    if (result.feedback) void voice?.feedback(result.feedback);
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

export function PaperReply({ reply, resume, send, bottom }: {
  reply?: Reply; bottom?: boolean; resume(): void; send(root: HTMLElement): void;
}) {
  const state = reply?.state;
  useLayoutEffect(() => {
    if (!state || state === 'writing') return;
    const light = (active: boolean) => window.parent.postMessage({
      source: STAGE_SOURCE, type: 'paperFeedback', active, checking: active && state === 'checking',
    } satisfies FromStage, location.origin);
    light(true);
    return () => light(false);
  }, [state]);
  if (!reply || (bottom && state === 'writing')) return null;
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
