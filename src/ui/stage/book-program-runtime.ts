/**
 * 独立探究和逐问教具按需共用含 WASM 的分片。每个实例独占 Worker，每次只收一帧。
 * Worker 里另有执行预算，这里防止初始化、内存不足或意外卡住锁住记录页。
 */
import { programActions, ProgramFrameSchema, type ProgramBundle, type ProgramFrame, type ProgramInput } from '../../schema/book-program.ts';

declare const __BOOK_WORKER__: string;
export function programWorkerUrl() {
  return URL.createObjectURL(new Blob([__BOOK_WORKER__], { type: 'text/javascript' }));
}

// 只在家庭舞台绑定，独立预览和 Worker 都拿不到回调和票据。
const reports = new WeakMap<ProgramBundle, () => void>();
export function onInvalidFrame(bundle: ProgramBundle, report: () => void) {
  reports.set(bundle, report);
}

export function isolatedRuntime<Input extends object, Frame>(source: string,
  parse: (raw: unknown) => Frame, show: (frame: Frame, input: Input) => void, fallback: (invalid: boolean) => void, limit = 32768) {
  const url = programWorkerUrl();
  let worker: Worker;
  // WebKit 可能到下一轮才读取 Blob，不能在构造器返回时立即撤销。
  try { worker = new Worker(url); } catch (error) { URL.revokeObjectURL(url); throw error; }
  let timer: number | undefined, input: Input | undefined, closed = false;
  function close() {
    if (closed) return;
    closed = true;
    input = undefined;
    window.clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(url);
  }
  function fail() { if (closed) return; close(); fallback(false); }
  worker.onerror = e => { console.warn('随题程序未启动', e.message); fail(); };
  worker.onmessageerror = fail;
  worker.onmessage = ({ data }) => {
    if (!input) return;
    const sent = input;
    input = undefined;
    window.clearTimeout(timer);
    let frame: Frame;
    try {
      if (typeof data !== 'string' || data.length > limit) throw new Error();
      frame = parse(JSON.parse(data));
    } catch {
      close();
      // 空串是引擎初始化、资源不足或执行异常。只有拿到不合约定的画面才报告。
      fallback(typeof data === 'string' && !!data.length);
      return;
    }
    show(frame, sent);
  };
  return {
    close,
    step(next: Input, opening: boolean) {
      if (closed || input) return false;
      input = next;
      timer = window.setTimeout(fail, opening ? 4500 : 1200);
      try { worker.postMessage({ source, input }); } catch { fail(); return false; }
      return true;
    },
  };
}

export function programRuntime(bundle: ProgramBundle, show: (frame: ProgramFrame, input: ProgramInput) => void, fallback: () => void) {
  let actions: string[] = [];
  const runtime = isolatedRuntime<ProgramInput, ProgramFrame>(bundle.source, raw => {
    const frame = ProgramFrameSchema.parse(raw);
    if (!bundle.clips.some(c => c.id === frame.cue)) throw new Error();
    return frame;
  }, (frame, sent) => {
    actions = programActions(frame);
    show(frame, sent);
  }, invalid => {
    actions = [];
    fallback();
    if (invalid) {
      const report = reports.get(bundle);
      reports.delete(bundle);
      report?.();
    }
  });
  return {
    close() { actions = []; runtime.close(); },
    allows(action: string) { return actions.includes(action); },
    step(action: string, state: string, random = Math.random()) {
      if (!Number.isFinite(random) || random < 0 || random >= 1) return false;
      return runtime.step({ action, state, random }, action === 'open');
    },
  };
}
