/**
 * 逐问教具和 QuickJS 一起按需加载。跟学按空局面重画，滑动只留最新位置。
 * 试做的动作逐个以最新局面复核，同一控件连续移动时可以合并，但不能吞掉按下和松开。
 */
import type { TeachingToolRef } from '../../schema/book-teaching-tool.ts';
import type { MathPart } from '../../schema/book-lesson-part.ts';
import { TeachingFrameSchema, teachingActionAllowed, type TeachingAction, type TeachingInput, type TeachingFrame } from '../../schema/teaching-frame.ts';
import { teachingTreeAllows, validateTeachingTree, type TeachingTreeEvent, type TeachingTreeInput,
  type TeachingTreeFrame, type TeachingView } from '../../schema/teaching-tree.ts';
import { isolatedRuntime } from './book-program-runtime.ts';
import { paperSession } from './book-paper-workers.ts';

export type Display = { beat: number; step: number; fraction: number; demo?: string[]; finished?: boolean };
export type ToolFrame = TeachingFrame | TeachingTreeFrame;
export type ToolAction = TeachingAction | TeachingTreeEvent;
type Input = TeachingInput | TeachingTreeInput;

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

export function toolRuntime(source: string, spec: TeachingToolRef, mode: TeachingInput['mode'],
  show: (frame: ToolFrame, display?: Display) => void, fail: (invalid: boolean) => void, picture?: TeachingView, part?: MathPart) {
  let current: ToolFrame | undefined, next: Display | undefined, pending = false, first = true;
  const queue: TeachingTreeEvent[] = [];
  const tree = spec.api === 2;
  if (tree && !picture) throw Error('缺少题面');
  const start = mode === 'paper' ? trialRuntime : isolatedRuntime<Input, ToolFrame>;
  const runtime = start(source, raw => {
    if (tree) {
      validateTeachingTree(raw, mode);
      return raw;
    }
    const frame = TeachingFrameSchema.parse(raw);
    if (mode === 'guide' && frame.controls.length) throw Error('跟学画面不能接管操作');
    return frame;
  }, (frame, { event }) => {
    pending = false;
    current = frame;
    if (!next || event.type === 'show' && next.beat === event.beat && next.step === event.step)
      show(frame, event.type === 'show' ? event : undefined);
    if (next) {
      const target = next;
      next = undefined;
      display(target);
    }
    while (!pending && queue.length) act(queue.shift()!);
  }, fail, tree ? 524288 : 32768);

  function run(event: Input['event']) {
    const base = { mode, params: spec.params, seed: 17 };
    const state = mode === 'paper' && current ? current.state : {};
    if (tree) {
      if (event.type === 'tap' || event.type === 'commit') return false;
      const trial = mode === 'paper' && part?.sheet?.params.tool;
      pending = runtime.step({ ...base, api: 2, state, event, picture: trial ? { tool: trial } : picture!, part }, first);
    } else {
      if (event.type !== 'tap' && event.type !== 'commit' && event.type !== 'open' && event.type !== 'show') return false;
      const flat = current && 'controls' in current ? current.state : {};
      pending = runtime.step({ ...base, api: 1, state: mode === 'paper' ? flat : {}, event }, first);
    }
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
    if (action.type === 'tap' || action.type === 'commit')
      return 'controls' in current && !pending && teachingActionAllowed(current, action) && run(action);
    if (!('tree' in current) || !teachingTreeAllows(current, action)) return false;
    if (!pending) return run(action);
    const last = queue.at(-1);
    if ((action.type === 'change' || action.type === 'pointermove') && action.type === last?.type && action.target === last.target)
      queue.pop();
    if (queue.length >= 16) return false;
    queue.push(action);
    return true;
  }
  if (mode === 'paper') run({ type: 'open' });
  return { close: runtime.close, display, act };
}
