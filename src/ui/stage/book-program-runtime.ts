/**
 * 随题程序的舞台适配器。只有打开这类题才下发含 WASM 的分片。
 * Worker 里另有执行预算，这里防止初始化、内存不足或意外卡住锁住记录页。
 */
import { programActions, ProgramFrameSchema, type ProgramBundle, type ProgramFrame, type ProgramInput } from '../../schema/book-program.ts';

declare const __BOOK_WORKER__: string;

// 只在家庭舞台绑定，独立预览和 Worker 都拿不到回调和票据。
const reports = new WeakMap<ProgramBundle, () => void>();
export function onInvalidFrame(bundle: ProgramBundle, report: () => void) {
  reports.set(bundle, report);
}

export function programRuntime(bundle: ProgramBundle, show: (frame: ProgramFrame, input: ProgramInput) => void, fallback: () => void) {
  const url = URL.createObjectURL(new Blob([__BOOK_WORKER__], { type: 'text/javascript' }));
  let worker: Worker;
  // WebKit 可能到下一轮才读取 Blob，不能在构造器返回时立即撤销。
  try { worker = new Worker(url); } catch (error) { URL.revokeObjectURL(url); throw error; }
  let timer: number | undefined, input: ProgramInput | undefined, closed = false;
  let actions: string[] = [];
  function close() {
    if (closed) return;
    closed = true;
    input = undefined;
    window.clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(url);
  }
  function fail() { if (closed) return; close(); fallback(); }
  worker.onerror = e => { console.warn('随题程序未启动', e.message); fail(); };
  worker.onmessageerror = fail;
  worker.onmessage = ({ data }) => {
    if (!input) return;
    const sent = input;
    input = undefined;
    window.clearTimeout(timer);
    let frame: ProgramFrame;
    try {
      frame = ProgramFrameSchema.parse(JSON.parse(data));
      if (!bundle.clips.some(c => c.id === frame.cue)) throw new Error();
    } catch {
      fail();
      // 空串是引擎初始化、资源不足或执行异常。只有拿到不合约定的画面才报告。
      if (typeof data === 'string' && data.length) {
        const report = reports.get(bundle);
        reports.delete(bundle);
        report?.();
      }
      return;
    }
    actions = programActions(frame);
    show(frame, sent);
  };
  return {
    close,
    allows(action: string) { return !closed && actions.includes(action); },
    step(action: string, state: string, random = Math.random()) {
      if (closed || input || !Number.isFinite(random) || random < 0 || random >= 1) return false;
      input = { action, state, random };
      timer = window.setTimeout(fail, action === 'open' ? 4500 : 1200);
      worker.postMessage({ source: bundle.source, input });
      return true;
    },
  };
}
