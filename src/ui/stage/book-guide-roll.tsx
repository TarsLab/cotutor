/**
 * 数学跟学共用的连续纸面。只有末页有手势、进度和配音，旧页只排静态板书。
 * 翻回去看不换讲稿起点，老师同时知道孩子正在看哪一组、暂停在哪一步。
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GridVoice } from './book-grid-voice.ts';
import { usePaperFace } from './book-paper-face.ts';
import './book-guide-roll.css';

interface Props {
  voice: GridVoice;
  current: number;
  past: { start: number; content: ReactNode }[];
  children: ReactNode;
  overview?: ReactNode;
  ready: boolean;
  onNext?(): void;
  onReview(start?: number): void;
}

export function GuideRoll({ voice, current, past, children, overview, ready, onNext, onReview }: Props) {
  const view = useRef<HTMLDivElement>(null);
  const seen = useRef<number>();
  const [review, setReview] = useState<number>();
  const callbacks = useRef({ onNext, onReview });
  callbacks.current = { onNext, onReview };
  const more = !!onNext;
  // ready 已等到示范和配音都结束。从答格单独求助时，讲稿后面即使还有内容也不接讲。
  const finished = ready && !more;
  usePaperFace(finished ? 'finished' : undefined);
  useLayoutEffect(() => {
    if (!ready || !more) return;
    return voice.after(1600, () => callbacks.current.onNext?.());
  }, [ready, more, current, voice]);

  useLayoutEffect(() => {
    const el = view.current!;
    const pages = Array.from(el.querySelectorAll<HTMLElement>('.bk-roll-past'));
    const end = () => el.scrollHeight - el.clientHeight;
    const resumeAt = () => end() - Math.min(42, el.clientHeight * .06);
    let frame = 0;
    function focus(start?: number) {
      if (start !== seen.current) {
        setReview(start);
        seen.current = start;
        callbacks.current.onReview(start);
      }
      voice.pause(start !== undefined, 'review');
    }
    // 以上半屏靠近中线的板书为准，头尾留出的纸边也归相邻的那一组。
    const anchor = () => Math.min(.42 * el.clientHeight, pages[0].offsetTop + .55 * pages[0].offsetHeight);
    let height = el.clientHeight, width = el.clientWidth;
    const resized = () => height !== el.clientHeight || width !== el.clientWidth;
    function inspect() {
      // WebKit 缩短纸面时可能先滚到底，再通知尺寸变化。先保留正在看的板书。
      if (frame || !pages.length || resized()) return;
      if (el.scrollTop >= resumeAt()) return focus();
      const y = el.getBoundingClientRect().top + anchor();
      const page = pages.find(p => p.getBoundingClientRect().bottom > y) ?? pages.at(-1)!;
      focus(Number(page.dataset.start));
    }
    function interrupt() {
      if (!frame) return;
      cancelAnimationFrame(frame);
      frame = 0;
      inspect();
    }
    const resize = new ResizeObserver(() => {
      if (!resized()) return;
      height = el.clientHeight;
      width = el.clientWidth;
      cancelAnimationFrame(frame);
      frame = 0;
      const page = pages.find(p => Number(p.dataset.start) === seen.current);
      // 末张旧板书对齐后可能离底部太近。转屏时留在续讲线外，等孩子自己翻回来。
      el.scrollTop = page ? Math.min(page.offsetTop + page.offsetHeight / 2 - anchor(), resumeAt() - 1) : end();
      inspect();
    });
    resize.observe(el);
    el.addEventListener('scroll', inspect);
    // 原生滚动接管手势才打断进场。提前点一下纸面，不能把孩子留在两组之间。
    el.addEventListener('pointercancel', interrupt);
    el.addEventListener('wheel', interrupt, { passive: true });
    // 新页进场前先排好上一组。转屏、减少动态效果或从中间进入时不播放跳页动画。
    const distance = pages.length ? Math.min(end(), height * .5, pages.at(-1)!.offsetHeight) : 0;
    if (distance > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const from = end() - distance, started = performance.now();
      el.scrollTop = from;
      voice.pause(true, 'review');
      const turn = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - started) / 380));
        el.scrollTop = from + distance * t * t * (3 - 2 * t);
        frame = t < 1 ? requestAnimationFrame(turn) : 0;
        if (!frame) focus();
      };
      frame = requestAnimationFrame(turn);
    } else el.scrollTop = end();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      el.removeEventListener('scroll', inspect);
      el.removeEventListener('pointercancel', interrupt);
      el.removeEventListener('wheel', interrupt);
      if (frame || seen.current !== undefined) voice.stop();
      voice.pause(false, 'review');
    };
  }, [voice, current]);

  return <div ref={view} className="bk-guide-roll" data-review={review} data-finished={finished || undefined} aria-label="讲解与回看">
    {overview && <div className="bk-roll-overview">{overview}</div>}
    {past.map(item => <div className="bk-roll-past" key={item.start} data-start={item.start}
      data-reading={review === item.start || undefined}>{item.content}</div>)}
    <div className="bk-roll-current" key="current" data-start={current}>{children}</div>
  </div>;
}
