/**
 * 独立探究与跟学分别独占 Worker。试做和答卷另行排队。
 * Worker 里另有执行预算，这里防止初始化、内存不足或意外卡住锁住记录页。
 */
import { programActions, ProgramFrameSchema, type ProgramBundle, type ProgramFrame, type ProgramInput } from '../../schema/book-program.ts';

declare const __BOOK_WORKER__: string;
// 内置解释器固定不变，同一舞台首次需要时才创建地址，离页时统一撤销。
// Blob 不含题稿、程序输入和局面。独占 Worker 和答卷池各自负责终止执行器。
let runner: string | undefined;
export function programWorker() {
  if (runner) return new Worker(runner);
  const url = URL.createObjectURL(new Blob([__BOOK_WORKER__], { type: 'text/javascript' }));
  let worker: Worker;
  try { worker = new Worker(url); } catch (error) { URL.revokeObjectURL(url); throw error; }
  runner = url;
  window.addEventListener('pagehide', () => {
    URL.revokeObjectURL(url);
    runner = undefined;
  }, { once: true });
  return worker;
}

// 只在家庭舞台绑定，独立预览和 Worker 都拿不到回调和票据。
const reports = new WeakMap<ProgramBundle, () => void>();
export function onInvalidFrame(bundle: ProgramBundle, report: () => void) {
  reports.set(bundle, report);
}

export function isolatedRuntime<Input extends object, Frame>(source: string,
  parse: (raw: unknown) => Frame, show: (frame: Frame, input: Input) => void, fallback: (invalid: boolean) => void, limit = 32768) {
  const worker = programWorker();
  // 独占 Worker 只有这一份程序。首帧传源码，之后只传编号和当帧输入，关掉再开仍从头传。
  let sent = false;
  let timer: number | undefined, input: Input | undefined, closed = false;
  function close() {
    if (closed) return;
    closed = true;
    input = undefined;
    window.clearTimeout(timer);
    worker.terminate();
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
      try {
        worker.postMessage(sent ? { program: 0, input } : { program: 0, source, input });
        sent = true;
      } catch { fail(); return false; }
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
