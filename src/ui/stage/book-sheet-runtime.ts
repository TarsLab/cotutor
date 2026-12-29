/**
 * 每次打开答卷按需借用至多两个隔离 Worker，避免几十个小问各自常驻一套 WASM。
 * 每步新建上下文，每行串行提交。最后一行收起后丢弃队列、Worker 和临时地址。
 */
import { validateSheetFrame, type SheetInput, type SheetFrame } from '../../schema/book-sheet-frame.ts';

import { programWorkerUrl } from './book-program-runtime.ts';
type Job = { source: string; input: SheetInput; signal: AbortSignal; retried?: boolean;
  done(frame?: SheetFrame, invalid?: boolean): void };
type Lane = { worker: Worker; job?: Job; timer?: number; started?: boolean };
const lanes = new Set<Lane>();
let queue: Job[] = [], url = '', users = 0;

function retire(lane: Lane) {
  lanes.delete(lane);
  window.clearTimeout(lane.timer);
  lane.worker.terminate();
  lane.job = undefined;
}
function laneForSheet() {
  if (!url) url = programWorkerUrl();
  const worker = new Worker(url);
  const lane: Lane = { worker };
  lanes.add(lane);
  worker.onmessage = ({ data }) => {
    const job = lane.job;
    if (!job) return;
    lane.started = true;
    lane.job = undefined;
    window.clearTimeout(lane.timer);
    // 首帧不允许写笔。设备同时初始化多个 WASM 时，调度超时可在热 Worker 上补开一次。
    // 不重试交互、非法输出或已离开的行，保证一次操作最多落笔一次。
    if (data === '' && !job.retried && !job.input.event && !job.signal.aborted) {
      queue.unshift({ ...job, retried: true });
    } else if (!job.signal.aborted) {
      let frame: SheetFrame | undefined;
      try {
        if (typeof data === 'string' && data.length <= 524288)
          frame = validateSheetFrame(JSON.parse(data), job.input);
      } catch { /* 无效帧不挂载、不执行任何写入。 */ }
      job.done(frame, !frame && !!data);
    }
    drain();
  };
  worker.onerror = worker.onmessageerror = () => failed(lane);
  return lane;
}
function failed(lane: Lane) {
  const job = lane.job;
  retire(lane);
  if (job && !job.signal.aborted) job.done();
  drain();
}
function drain() {
  while (queue.length && users) {
    let lane = [...lanes].find(l => !l.job);
    if (!lane && lanes.size >= 2) return;
    const job = queue.shift()!;
    if (job.signal.aborted) continue;
    try {
      lane ??= laneForSheet();
      lane.job = job;
      lane.timer = window.setTimeout(() => failed(lane!), lane.started ? 1500 : 5000);
      lane.worker.postMessage({ source: job.source, input: job.input });
    } catch {
      if (lane) retire(lane);
      job.done();
    }
  }
}

export function sheetSession(source: string, signal: AbortSignal) {
  signal.throwIfAborted();
  ++users;
  signal.addEventListener('abort', () => {
    queue = queue.filter(j => j.signal !== signal);
    if (--users) return;
    for (const lane of lanes) retire(lane);
    if (url) URL.revokeObjectURL(url);
    url = '';
  }, { once: true });
  return (input: SheetInput, done: Job['done']) => {
    if (signal.aborted) return;
    if (queue.length > 256) return done();
    queue.push({ source, input, signal, done });
    drain();
  };
}
