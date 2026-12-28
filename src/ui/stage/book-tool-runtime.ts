/** 逐问教具的离散事件入口，随 QuickJS 按需加载。跟学每拍从空局面开始，试做只接上帧开放的动作。 */
import type { TeachingToolRef } from '../../schema/book-teaching-tool.ts';
import { TeachingFrameSchema, teachingActionAllowed, type TeachingAction, type TeachingInput, type TeachingFrame } from '../../schema/teaching-frame.ts';
import { isolatedRuntime } from './book-program-runtime.ts';

export type Display = { beat: number; step: number };
export function toolRuntime(source: string, spec: TeachingToolRef, mode: TeachingInput['mode'],
  show: (frame: TeachingFrame, display?: Display) => void, fail: (invalid: boolean) => void) {
  let current: TeachingFrame | undefined, next: Display | undefined, pending = false, first = true;
  const runtime = isolatedRuntime<TeachingInput, TeachingFrame>(source, raw => {
    const frame = TeachingFrameSchema.parse(raw);
    if (mode === 'guide' && frame.controls.length) throw Error('跟学画面不能接管操作');
    return frame;
  }, (frame, { event }) => {
    pending = false;
    current = frame;
    if (next) {
      const target = next;
      next = undefined;
      display(target);
    } else show(frame, event.type === 'show' ? event : undefined);
  }, fail);
  function run(event: TeachingInput['event']) {
    const state = mode === 'paper' && current ? current.state : {};
    pending = runtime.step({ api: 1, mode, params: spec.params, seed: 17, state, event }, first);
    first = false;
    return pending;
  }
  function display(position: Display) {
    if (mode !== 'guide') return;
    if (pending) next = position;
    else run({ type: 'show', beat: position.beat, step: position.step, fraction: 0 });
  }
  if (mode === 'paper') run({ type: 'open' });
  return {
    close: runtime.close, display,
    act(action: TeachingAction) {
      return mode === 'paper' && !!current && !pending && teachingActionAllowed(current, action) && run(action);
    },
  };
}
