/**
 * 逐问教具和 QuickJS 一起按需加载。跟学按空局面重画，滑动只留最新位置。
 * 试做的动作逐个以最新局面复核，同一控件连续移动时可以合并，但不能吞掉按下和松开。
 */
import type { StageViews } from '../../schema/book-stage.ts';
import type { TeachingToolRef } from '../../schema/book-teaching-tool.ts';
import type { MathPart } from '../../schema/book-lesson-part.ts';
import { teachingTreeAllows, validateTeachingTree, type TeachingTreeEvent, type TeachingTreeInput,
  type TeachingTreeFrame } from '../../schema/teaching-tree.ts';
import { isolatedRuntime } from './book-program-runtime.ts';
import { paperSession } from './book-paper-workers.ts';

export type Display = { beat: number; step: number; fraction: number; demo?: string[]; finished?: boolean };
export type ToolFrame = TeachingTreeFrame;
export type ToolAction = TeachingTreeEvent;
type Input = Omit<TeachingTreeInput, 'picture'> & { picture: object };

// 跟学同一时刻只有当前一问。整卷的试做可同时出现多份，随同正式答卷排队。
// 每个入口仍有独立的局面、动作队列和撤销信号。只在首次打开时允许补开。
function trialRuntime(source: string, parse: (raw: unknown) => ToolFrame,
  show: (frame: ToolFrame, input: Input) => void, fail: (invalid: boolean) => void, limit: number) {
  const abort = new AbortController();
  const run = paperSession<Input, ToolFrame>(source, abort.signal, parse, limit);
  const close = () => abort.abort();
  return {
    close,
    step(input: Input, opening: boolean) {
      return run(input, opening && input.event.type === 'open', (frame, invalid) => {
        if (frame) show(frame, input);
        else { close(); fail(!!invalid); }
      });
    },
  };
}

export function toolRuntime(source: string, spec: Pick<TeachingToolRef, 'params'> & { view?: keyof NonNullable<StageViews> }, mode: Input['mode'],
  show: (frame: ToolFrame, display?: Display) => void, fail: (invalid: boolean) => void, picture: object,
  part?: MathPart, initialState: ToolFrame['state'] = {}) {
  let update: object | undefined;
  let current: ToolFrame | undefined, next: Display | undefined, pending = false, first = true;
  const queue: TeachingTreeEvent[] = [];
  const start = mode === 'paper' ? trialRuntime : isolatedRuntime<Input, ToolFrame>;
  const runtime = start(source, raw => {
    validateTeachingTree(raw, mode, spec.view);
    return raw;
  }, (frame, { event }) => {
    pending = false;
    current = frame;
    if (update) {
      show(frame);
      picture = update;
      update = undefined;
      run({ type: 'open' });
      return;
    }
    if (!next || event.type === 'show' && next.beat === event.beat && next.step === event.step)
      show(frame, event.type === 'show' ? event : undefined);
    if (next) {
      const target = next;
      next = undefined;
      display(target);
    }
    while (!pending && queue.length) act(queue.shift()!);
  }, fail, 524288);

  function run(event: Input['event']) {
    const base = { mode, params: spec.params, seed: 17 };
    const state = mode === 'paper' ? current?.state ?? initialState : {};
    pending = runtime.step({ ...base, api: 2, state, event, picture, part }, first);
    first = false;
    return pending;
  }
  function display(position: Display) {
    if (mode !== 'guide') return;
    if (pending) next = position;
    else run({ type: 'show', ...position });
  }
  function act(action: ToolAction) {
    if (mode !== 'paper' || !current) return false;
    if (!teachingTreeAllows(current, action)) return false;
    if (!pending) return run(action);
    const last = queue.at(-1);
    if ((action.type === 'change' || action.type === 'pointermove') && action.type === last?.type && action.target === last.target)
      queue.pop();
    if (queue.length >= 16) return false;
    queue.push(action);
    return true;
  }
  if (mode === 'paper') run({ type: 'open' });
  function refresh(data: object) {
    if (mode !== 'paper') return;
    if (pending) update = data;
    else {
      picture = data;
      run({ type: 'open' });
    }
  }
  return { close: runtime.close, display, act, refresh };
}
