/**
 * 数学跟学收尾和交卷讲评共用页边的老师签。结束提示只留五秒，
 * 用独立时钟，翻回旧板书暂停配音时，提示仍按时消失。
 */
import { useLayoutEffect } from 'react';
import { STAGE_SOURCE, type FromStage } from './protocol.ts';

export function usePaperFace(state: 'checking' | 'reply' | 'finished' | undefined) {
  useLayoutEffect(() => {
    if (!state || window.parent === window) return;
    const light = (active: boolean) => window.parent.postMessage({
      source: STAGE_SOURCE, type: 'paperFeedback', active,
      checking: active && state === 'checking', guideFinished: active && state === 'finished',
    } satisfies FromStage, location.origin);
    light(true);
    if (state !== 'finished') return () => light(false);
    let timer = window.setTimeout(hide, 5000);
    function hide() {
      if (!timer) return;
      window.clearTimeout(timer);
      timer = 0;
      light(false);
    }
    return hide;
  }, [state]);
}
