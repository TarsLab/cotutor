/**
 * 「自己写」只翻同题的作答组。上半页接手指，白板、圈画笔和拖动物品各自捕获指针。
 * 自动翻组只由刚批完的这一卷触发，翻回去看已通过的组不会再次跳走。
 */
import { useLayoutEffect, useRef } from 'react';
import type { GridVoice } from './book-grid-voice.ts';

export type GroupMemory = Map<number, { active: string; retry: string[] }>;

export function usePaperTurns({ groups, group, active, retry, memory, disabled, busy, voice, passed, onFlip }: {
  groups: string[][]; group: number; active: string; retry: string[]; memory: GroupMemory;
  disabled: boolean; busy(): boolean; voice?: GridVoice; passed: string[]; onFlip(id: string): void;
}) {
  const question = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number; moving: boolean }>();
  const stopAuto = useRef<() => void>();
  const cancel = () => { stopAuto.current?.(); stopAuto.current = undefined; };
  const multiple = groups.length > 1;
  const unfinished = (done: string[], after: number) =>
    groups.findIndex((ids, i) => i > after && ids.some(id => !done.includes(id)));
  const earlier = unfinished(passed, -1);
  const turn = (to: number, cell?: string) => {
    const ids = groups[to];
    if (busy() || disabled || !ids || to === group) return;
    cancel();
    memory.set(group, { active, retry });
    const target = cell ?? memory.get(to)?.active;
    onFlip(target && ids.includes(target) ? target : ids.find(id => !passed.includes(id)) ?? ids[0]);
  };
  // 先让孩子看清结论，能听到讲评时等它说完。网络迟缓不让孩子停在已完成的组。
  const advance = (done: string[], spoken?: Promise<void>) => {
    const to = unfinished(done, group);
    if (to < 0 || !multiple) return;
    const after = (ms: number, run: () => void) => {
      if (voice) return voice.after(ms, run);
      const timer = window.setTimeout(run, ms);
      return () => window.clearTimeout(timer);
    };
    let ready = !spoken, waited = false;
    const go = () => {
      if (stopAuto.current !== stop) return;
      cancel();
      turn(to, groups[to].find(id => !done.includes(id)));
    };
    const minimum = after(950, () => { waited = true; if (ready) go(); });
    const limit = after(3200, go);
    const stop = () => { minimum(); limit(); };
    stopAuto.current = stop;
    void spoken?.then(() => { ready = true; if (waited) go(); });
  };
  useLayoutEffect(() => {
    if (!multiple) return;
    const el = question.current!;
    // 小屏本身需要上下滚动时保留浏览器滚动，仍可以点相邻组。
    const measure = () => {
      // 入场平移会短暂改变 scrollHeight，用两块题面自身的高度判断能否整页翻。
      const height = Array.from(el.children).reduce((sum, child) => sum + child.getBoundingClientRect().height,
        parseFloat(getComputedStyle(el).paddingTop));
      el.dataset.swipe = String(height <= el.clientHeight + 2);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => { observer.disconnect(); cancel(); };
  }, [multiple]);

  const handlers: React.HTMLAttributes<HTMLDivElement> = !multiple ? {} : {
    onPointerDown(e) {
      if (disabled || busy() || e.button !== 0 || e.pointerType === 'pen' || !e.isPrimary ||
          e.currentTarget.dataset.swipe !== 'true' ||
          (e.target as Element).closest('.bk-paper-number,.bk-lesson-share,.bk-share-board,input')) return;
      swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moving: false };
    },
    onPointerMove(e) {
      const start = swipe.current;
      if (!start || start.id !== e.pointerId || start.moving) return;
      const dy = Math.abs(e.clientY - start.y);
      if (dy < 10 || dy < Math.abs(e.clientX - start.x) * 1.2) return;
      start.moving = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerUp(e) {
      const start = swipe.current;
      if (!start || start.id !== e.pointerId) return;
      swipe.current = undefined;
      const dy = e.clientY - start.y;
      if (start.moving && Math.abs(dy) >= Math.min(48, e.currentTarget.clientHeight * .14) &&
          Math.abs(dy) > Math.abs(e.clientX - start.x)) turn(group - Math.sign(dy));
    },
    onPointerCancel() { swipe.current = undefined; },
    onLostPointerCapture(e) { if (e.target === e.currentTarget) swipe.current = undefined; },
    onPointerLeave(e) { if (!swipe.current?.moving && e.pointerId === swipe.current?.id) swipe.current = undefined; },
  };
  const resume = earlier >= 0 && earlier < group && unfinished(passed, group) < 0
    ? () => turn(earlier, groups[earlier].find(id => !passed.includes(id))) : undefined;
  return { question, handlers, multiple, turn, advance, cancel, resume };
}

/** 题图或题干随组变化时用紧凑的翻组键。口诀表直接点相邻的两行。 */
export function GroupArrows({ group, count, disabled, turn }: {
  group: number; count: number; disabled: boolean; turn(index: number): void;
}) {
  return <div className="bk-group-nav" data-paper-nav="">
    {[-1, 1].map(d => <button key={d} type="button" aria-label={d < 0 ? '上一组' : '下一组'}
      className={d < 0 ? 'bk-group-prev' : 'bk-group-next'}
      disabled={disabled || group + d < 0 || group + d >= count} onClick={() => turn(group + d)}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path d={d < 0 ? 'M5 15L12 8L19 15' : 'M5 9L12 16L19 9'} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"/>
      </svg>
    </button>)}
  </div>;
}
