/**
 * 答卷、示范草稿与试做按需借用至多两个 Worker。整卷的几十个小问同时打开时，
 * 各自建立 WASM 会互相抢占首帧预算。每步仍由 Worker 新建独立上下文。
 * 同一行的输入次序由调用方管理。收卷立即停止未完成的工作，空闲解释器短暂保留，
 * 避免连续切题反复装载 WASM。只复用已核准的静态源码，不保留题目参数、局面和回调。
 */
import { programWorker } from './book-program-runtime.ts';

type Job = {
  source: string; input: object; signal: AbortSignal; retry: boolean;
  finish(data?: unknown): void;
};
type Lane = { worker: Worker; sources: string[]; cursor: number; job?: Job; timer?: number; started?: boolean };
const lanes = new Set<Lane>();
let queue: Job[] = [], users = 0;
let idleTimer: number | undefined;

function cancelExpiry() {
  if (idleTimer === undefined) return;
  window.clearTimeout(idleTimer);
  idleTimer = undefined;
}
function expire() {
  cancelExpiry();
  if (!users) for (const lane of lanes) retire(lane);
}

function retire(lane: Lane) {
  if (!lanes.delete(lane)) return;
  window.clearTimeout(lane.timer);
  lane.job = undefined;
  lane.sources.length = 0;
  lane.worker.terminate();
  if (!lanes.size) {
    cancelExpiry();
    window.removeEventListener('pagehide', expire);
  }
}
function failed(lane: Lane) {
  const job = lane.job;
  retire(lane);
  if (job && !job.signal.aborted) job.finish();
  drain();
}
function newLane() {
  const worker = programWorker();
  const lane: Lane = { worker, sources: [], cursor: 0 };
  // 退课时 React 在 pagehide 内收起最后一行。此时才开始监听会错过同一次离场。
  if (!lanes.size) window.addEventListener('pagehide', expire);
  lanes.add(lane);
  worker.onmessage = ({ data }) => {
    const job = lane.job;
    if (!job) return;
    lane.started = true;
    lane.job = undefined;
    window.clearTimeout(lane.timer);
    // 空串代表运行失败。只有不会写笔的初始帧能在已启动的 Worker 上补开一次。
    // 任何交互、非法输出或已离开的行都不重试。
    if (!job.signal.aborted) {
      if (data === '' && job.retry) queue.unshift({ ...job, retry: false });
      else job.finish(data);
    }
    drain();
  };
  worker.onerror = worker.onmessageerror = () => failed(lane);
  return lane;
}
function drain() {
  while (queue.length && users) {
    let lane = [...lanes].find(l => !l.job);
    if (!lane && lanes.size >= 2) return;
    const job = queue.shift()!;
    if (job.signal.aborted) continue;
    try {
      lane ??= newLane();
      lane.job = job;
      lane.timer = window.setTimeout(() => failed(lane!), lane.started ? 1500 : 5000);
      // 每台执行器独立编号。先按本次授权拿到的源码逐字比较，换版或换执行器时必须重发。
      // 每次只有一个在途任务，发送失败直接退役，编号不会被另一个任务提前覆盖。
      const hit = lane.sources.indexOf(job.source);
      if (hit >= 0) lane.worker.postMessage({ program: hit, input: job.input });
      else {
        const program = lane.cursor;
        lane.worker.postMessage({ program, source: job.source, input: job.input });
        lane.sources[program] = job.source;
        lane.cursor = (program + 1) % 4;
      }
    } catch {
      if (lane) retire(lane);
      job.finish();
    }
  }
}

export function paperSession<Input extends object, Frame extends object>(
  source: string, signal: AbortSignal, parse: (raw: unknown, input: Input) => Frame, limit: number,
) {
  signal.throwIfAborted();
  cancelExpiry();
  ++users;
  signal.addEventListener('abort', () => {
    queue = queue.filter(j => j.signal !== signal);
    if (--users) return;
    for (const lane of lanes) if (lane.job) retire(lane);
    if (!lanes.size) return;
    idleTimer = window.setTimeout(expire, 8000);
  }, { once: true });
  return (input: Input, opening: boolean, done: (frame?: Frame, invalid?: boolean) => void) => {
    if (signal.aborted) return false;
    if (queue.length >= 256) { done(); return false; }
    queue.push({
      source, input, signal, retry: opening,
      finish(data) {
        let frame: Frame | undefined;
        try {
          if (typeof data === 'string' && data.length <= limit) frame = parse(JSON.parse(data), input);
        } catch { /* 无效帧不挂载、不写笔。 */ }
        done(frame, !frame && !!data);
      },
    });
    drain();
    return true;
  };
}
