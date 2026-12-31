/**
 * 语文跟学。一题一条主线，孩子的手做完一步，老师的话说完，停一拍就往下走。
 * 几步共用一张板书时图在原地长。换板书才往上滚，讲完的留在上面可以翻回去看。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type SyntheticEvent } from 'react';
import { proseSteps, type BookProse } from '../../schema/index.ts';
import type { GridVoice, VoiceClip } from './book-grid-voice.ts';
import { GuideRoll } from './book-guide-roll.tsx';
import { ProseBoard, ProseMap } from './book-prose-picture.tsx';
import type { HanziMap } from './hanzi.tsx';
import './book-paper.css';
import './book-lesson-guide.css';

const PAUSE = 1600;
const stop = (e: SyntheticEvent) => e.stopPropagation();
export const held = { onPointerDown: stop, onPointerMove: stop, onPointerUp: stop, onPointerCancel: stop, onWheel: stop };

export function ProseGuide({ id, prose, hanzi, voice, clips, from, heading, onStep, onEnd, onClose, onward }: {
  id: string; prose: BookProse; hanzi: HanziMap; voice: GridVoice; clips: VoiceClip[]; from: number; heading: ReactNode;
  onward?: { label: string; go(): void };
  onStep(step: string): void; onEnd?(): void; onClose(): void;
}) {
  const steps = useMemo(() => proseSteps(prose), [prose]);
  const [index, setIndex] = useState(from);
  const [acted, setActed] = useState(-1);
  const [spoken, setSpoken] = useState(-1);
  const [missing, setMissing] = useState(-1);
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const step = steps[index];
  const at = prose.boards.findIndex(b => b.steps.includes(step)), board = prose.boards[at];
  const call = useRef({ onStep, onEnd });
  call.current = { onStep, onEnd };
  const said = useRef(-1);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    voice.open(id, clips, from);
    return () => { alive.current = false; voice.stop(); };
  }, [voice, id]);
  useEffect(() => { call.current.onStep(step.id); }, [step.id]);

  const say = () => {
    if (said.current === index) return;
    said.current = index;
    void voice.speak(step.say, skipBeat => { setMissing(index); skipBeat(); })
      .then(() => { if (alive.current) setSpoken(index); });
  };
  const settled = acted === index && spoken === index && !paused;
  const last = step === board.steps.at(-1), final = index === steps.length - 1;
  const caption = settled && missing === index;
  useLayoutEffect(() => {
    if (settled && !last && !caption) return voice.after(PAUSE, () => setIndex(index + 1));
  }, [settled, last, caption, index, voice]);
  // 只有能和老师通话的口头题接着口述。其余跟学停在末页，下次从头讲。
  useEffect(() => { if (settled && final && !call.current.onEnd) call.current.onStep(''); }, [settled, final]);

  const before = useMemo(() => new Set(steps.slice(0, index).map(s => s.id)), [steps, index]);
  const done = useMemo(() => acted === index ? new Set([...before, step.id]) : before, [before, acted, index, step.id]);
  const past = useMemo(() => {
    if (prose.map) return [];
    // 每张旧板书停在自己讲完的样子，后面才讲到的不提前露出来
    const done = new Set<string>();
    return prose.boards.slice(0, at).map((b, i) => {
      for (const s of b.steps) done.add(s.id);
      return { start: i, content: <ProseBoard views={b} done={new Set(done)} parts={prose.parts} hanzi={hanzi} label={b.steps.at(-1)!.say}/> };
    });
  }, [prose, at, hanzi, hanzi.size]);
  const next = final ? onEnd : () => setIndex(index + 1);
  // 跟学末页让孩子自己选。不要把手动入口交给会定时翻页的 GuideRoll。
  const offer = settled && final && !onEnd && onward;
  return <section className="bk-page-guide bk-answer-paper bk-prose" data-roll data-map={!!prose.map || undefined} data-paused={paused}
    data-step={step.id} data-done={acted === index || undefined} aria-label="跟老师做"
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()} {...held}>
    <div className="bk-roll-heading">
      {caption ? <span role="status" className="bk-prose-caption">{step.say}</span> : heading}
      {offer ? <button type="button" className="bk-prose-continue" onClick={offer.go}>{offer.label}</button>
        : caption && <button type="button" className="bk-prose-continue" onClick={next ?? onClose}>{final ? onEnd ? '自己说' : '回课本' : '继续'}</button>}
    </div>
    <GuideRoll current={at} voice={voice} past={past} onReview={() => {}} ready={settled && last && !caption} onNext={next}
      overview={prose.map && <ProseMap views={prose.map} scene={{ done, now: step.id, at: 0 }} parts={prose.parts} hanzi={hanzi}/>}>
      <ProseBoard key={at} views={board} step={step} done={done} acted={acted === index} told={acted === index && spoken === index} paused={paused} parts={prose.parts} hanzi={hanzi}
        label={step.say} onMotion={say} onDone={() => { setActed(index); say(); }}/>
    </GuideRoll>
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={onClose}>
      {offer || (settled && final && !caption && !onEnd && prose.task.kind === 'oral') ? '回课本' : '收起'}
    </button>
  </section>;
}
