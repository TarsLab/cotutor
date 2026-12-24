/**
 * 语文的「自己做」。页上只有书上的题，没有提示。写字和连线交给老师看，口头题按住老师说。
 * 不画对错，也不替孩子改。勋章和印都由家庭服务认定，这里只负责落下来的那一下。
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { proseParts, type BookProse, type ProseProgress, type ProseTask } from '../../schema/index.ts';
import type { GradeResult } from './book-square-grade.ts';
import type { GridVoice, VoiceClip } from './book-grid-voice.ts';
import { PaperActions } from './book-paper-actions.tsx';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { ProseChange } from './book-prose-progress.ts';
import { held } from './book-prose-guide.tsx';
import { ProseArt, useFit, type HanziMap, type Scene } from './book-prose-picture.tsx';
import { usePaperPen } from './paper-pen.ts';
import { usePencil } from './pencil.tsx';
import './book-page-guide.css';
import './book-paper.css';
import './book-lesson-guide.css';
import './book-page-pad.css';

type Task<K extends ProseTask['kind']> = Extract<ProseTask, { kind: K }>;
type Strokes = [number, number][][];
export const KID_PEN = '#1b5ca7';
/** 给讲评或老师的话留的高度，说话前后题面不挪动 */
const ROOM = 104;
const still: Scene = { done: new Set(), at: 0 };

export const inkPath = (st: readonly (readonly [number, number])[]) => st.length === 1 ? `M${st[0][0]} ${st[0][1]}l.1 0` : 'M' + st.map(p => p.join(' ')).join('L');
export const ProseInk = ({ strokes, width = 38 }: { strokes: Strokes; width?: number }) =>
  <>{strokes.map((st, i) => <path key={i} d={inkPath(st)} fill="none" stroke={KID_PEN} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>)}</>;

interface Common {
  prose: BookProse; hanzi: HanziMap; voice?: GridVoice; progress: ProseProgress;
  heading(badge: boolean, fresh?: boolean): ReactNode; onClose(): void;
}

export function ProsePaper(p: Common & { id: string; clips: VoiceClip[]; onSave(change: ProseChange): void; onSubmit(): Promise<GradeResult> }) {
  const t = p.prose.task;
  return t.kind === 'write' ? <WritePaper {...p} task={t}/> : t.kind === 'link' ? <LinkPaper {...p} task={t}/> : <OralPaper {...p} task={t}/>;
}

function Sheet({ kind, heading, state, voice, onClose, children }: { kind: string; heading: ReactNode; state?: string; voice?: GridVoice; onClose(): void; children: ReactNode }) {
  return <div className="bk-page-pad bk-answer-paper bk-prose-paper" data-kind={kind} data-feedback={state} role="group" aria-label="自己做"
    onPointerDownCapture={() => voice?.unlock()} onTouchEndCapture={() => voice?.unlock()} {...held}>
    <div className="bk-roll-heading">{heading}</div>
    {children}
    <button type="button" className="bk-page-close" onClick={onClose}>收起</button>
  </div>;
}

function WritePaper({ prose, hanzi, voice, progress, heading, onClose, onSave, onSubmit, task }: Common & {
  task: Task<'write'>; onSave(change: ProseChange): void; onSubmit(): Promise<GradeResult>;
}) {
  const { reply, pending, dismiss, submit, showMedal } = usePaperFeedback(voice, progress.done);
  const ids = useMemo(() => proseParts(prose), [prose]);
  const input = usePaperPen({
    written: progress.cells, pending, targets: ids, onActive: dismiss, onFull() {},
    onSave: (cell, strokes) => onSave({ cell, strokes: strokes.map(st => st.map(([x, y]): [number, number] =>
      [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1000, y))])) }),
  });
  const { ref, picture, scale } = useFit(task, ROOM);
  // 交过没过的那一处不改笔迹就不用再交
  const tried = useRef(new Map<string, string>());
  const now = (id: string) => JSON.stringify(input.stored(id));
  const ready = !pending && ids.some(id => !progress.passed.includes(id) && input.stored(id).length && tried.current.get(id) !== now(id));
  const send = () => {
    const sent = ids.map(id => [id, now(id)] as const);
    void submit('我看看你写的字。', onSubmit).then(r => {
      if (r && r.verdict !== 'unavailable') for (const [id, ink] of sent) tried.current.set(id, ink);
    });
  };
  return <Sheet kind="write" heading={heading(showMedal, reply?.state === 'complete')} state={reply?.state} voice={voice} onClose={onClose}>
    <div ref={ref} className="bk-prose-room">
      <div className="bk-prose-picture" style={{ width: picture.size[0] * scale, height: picture.size[1] * scale }}>
        <ProseArt picture={picture} scale={scale} scene={still} parts={prose.parts} hanzi={hanzi} label={prose.title}/>
        {task.blanks.map(b => {
          const s = picture.spots?.[b.id];
          if (s?.length !== 4) return null;
          return <svg key={b.id} className="bk-prose-blank" viewBox="0 0 1000 1000" preserveAspectRatio="none" data-cell={b.id} data-paper-ink role="img" aria-label={b.label}
            data-checking={pending && !progress.passed.includes(b.id) && !!input.stored(b.id).length || undefined}
            style={{ left: s[0] * scale, top: s[1] * scale, width: s[2] * scale, height: s[3] * scale }}
            onPointerDown={e => input.down(e, b.id)} onPointerMove={input.move} onPointerUp={input.end} onPointerCancel={input.end}>
            <rect width="1000" height="1000" fill="transparent"/>
            <ProseInk strokes={input.ink[b.id] ?? progress.cells[b.id] ?? []}/>
          </svg>;
        })}
      </div>
      <PaperReply reply={reply} resume={dismiss} send={send}/>
    </div>
    {!pending && <PaperActions ready={ready} pencil={input.pencil} onSubmit={showMedal ? undefined : send}/>}
  </Sheet>;
}

function LinkPaper({ prose, hanzi, voice, progress, heading, onClose, onSave, onSubmit, task }: Common & {
  task: Task<'link'>; onSave(change: ProseChange): void; onSubmit(): Promise<GradeResult>;
}) {
  const { reply, pending, dismiss, submit, showMedal } = usePaperFeedback(voice, progress.done);
  const { ref, picture, scale } = useFit(task, ROOM);
  const pencil = usePencil(undefined, () => false);
  const printed = useMemo(() => new Set(task.given?.flat()), [task]);
  const [live, setLive] = useState<{ from: string; x: number; y: number }>();
  const pointer = useRef<number>();
  const tried = useRef('');
  const links = progress.links, now = JSON.stringify(links);
  const end = (id: string) => { const s = picture.spots?.[id]; return s?.length === 2 ? s : undefined; };
  const mates = (id: string) => {
    for (const { left, right } of task.columns) { if (left.includes(id)) return right; if (right.includes(id)) return left; }
    return [];
  };
  const near = (x: number, y: number, ids: readonly string[], reach: number) => {
    let best: string | undefined, dist = reach / scale;
    for (const id of ids) {
      const s = !printed.has(id) && end(id), d = s ? Math.hypot(s[0] - x, s[1] - y) : Infinity;
      if (d < dist) { best = id; dist = d; }
    }
    return best;
  };
  const point = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - box.left) / scale, (e.clientY - box.top) / scale] as const;
  };
  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (pending || pointer.current !== undefined || e.button !== 0) return;
    const [x, y] = point(e), from = near(x, y, Object.keys(task.ends), 56);
    if (!from) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成事件没有实际指针 */ }
    pointer.current = e.pointerId;
    dismiss();
    setLive({ from, x, y });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId || !live) return;
    const [x, y] = point(e);
    setLive({ ...live, x, y });
  };
  const finish = (e: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId || !live) return;
    pointer.current = undefined;
    const [x, y] = point(e), to = e.type === 'pointerup' ? near(x, y, mates(live.from), 60) : undefined;
    setLive(undefined);
    if (!to) return;
    const left = task.columns.some(c => c.left.includes(live.from)), pair: [string, string] = left ? [live.from, to] : [to, live.from];
    // 一头只有一条线，再拖一次就换掉旧的
    const kept = links.filter(([a, b]) => a !== pair[0] && b !== pair[1]);
    if (links.some(([a, b]) => a === pair[0] && b === pair[1])) return;
    onSave({ links: [...kept, pair] });
  };
  const send = () => {
    void submit('我看看你连的线。', onSubmit).then(r => { if (r && r.verdict !== 'unavailable') tried.current = now; });
  };
  const draw = (a: string, b: string, color: string, width: number) => {
    const [p, q] = [end(a), end(b)];
    return p && q && <path key={a + b + color} d={`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`} stroke={color} strokeWidth={width} strokeLinecap="round"/>;
  };
  const from = live && end(live.from);
  const ready = !pending && tried.current !== now && links.some(([a]) => !progress.passed.includes(a));
  return <Sheet kind="link" heading={heading(showMedal, reply?.state === 'complete')} state={reply?.state} voice={voice} onClose={onClose}>
    <div ref={ref} className="bk-prose-room">
      <div className="bk-prose-picture bk-prose-links" style={{ width: picture.size[0] * scale, height: picture.size[1] * scale }}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}>
        <ProseArt picture={picture} scale={scale} scene={still} parts={prose.parts} hanzi={hanzi} label={prose.title}>
          {task.given?.map(([a, b]) => draw(a, b, '#1d2f36', 3.4))}
          {links.map(([a, b]) => draw(a, b, KID_PEN, 5))}
          {live && from && <path d={`M${from[0]} ${from[1]}L${live.x} ${live.y}`} stroke={KID_PEN} strokeWidth="5" strokeLinecap="round"/>}
          {Object.keys(task.ends).map(id => {
            const s = end(id);
            return s && (live?.from === id || links.some(l => l.includes(id))) && <circle key={id} cx={s[0]} cy={s[1]} r="5.5" fill={KID_PEN}/>;
          })}
        </ProseArt>
      </div>
      <PaperReply reply={reply} resume={dismiss} send={send}/>
    </div>
    {!pending && <PaperActions ready={ready} pencil={pencil} onSubmit={showMedal ? undefined : send}/>}
  </Sheet>;
}

function OralPaper({ id, clips, prose, hanzi, voice, progress, heading, onClose, task }: Common & { id: string; clips: VoiceClip[]; task: Task<'oral'> }) {
  const { ref, picture, scale } = useFit(task, ROOM);
  const paused = useSyncExternalStore(voice?.subscribe ?? none, voice?.isPaused ?? no);
  const [asking, setAsking] = useState(true);
  const [word, setWord] = useState<string>();
  const [swipe, setSwipe] = useState<{ id: string; at: number }>();
  const touch = useRef<{ id: number; x: number }>();
  const [fresh, setFresh] = useState(false);
  const was = useRef(progress.done);
  const turn = useRef(0);
  useEffect(() => {
    voice?.open(id + '/ask', clips.filter(c => c.query?.line === 'ask'));
    void voice?.speak(task.ask);
    return () => voice?.stop();
  }, [voice, id]);
  // 孩子一开口，老师的字幕就接手，不再重复开场的一句
  useEffect(() => { if (paused) { voice?.stop(); setAsking(false); setWord(undefined); } }, [paused]);
  useEffect(() => {
    if (progress.done && !was.current) { setFresh(true); voice?.award(); }
    was.current = progress.done;
  }, [progress.done, voice]);
  const read = (w: NonNullable<typeof task.words>[number]) => {
    if (!voice || voice.isPaused()) return;
    const mine = ++turn.current;
    voice.open(id + '/' + w.id, clips.filter(c => c.query?.line === w.id));
    setAsking(false);
    setWord(w.id);
    void voice.speak(w.say).then(() => { if (turn.current === mine) voice.after(1500, () => { if (turn.current === mine) setWord(undefined); }); });
  };
  const scene = useMemo((): Scene => ({ done: new Set(), now: word, at: 1 }), [word]);
  return <Sheet kind="oral" heading={heading(progress.done, fresh)} voice={voice} onClose={onClose}>
    <div ref={ref} className="bk-prose-room">
      <div className="bk-prose-picture" style={{ width: picture.size[0] * scale, height: picture.size[1] * scale }}>
        <ProseArt picture={picture} scale={scale} scene={scene} parts={prose.parts} hanzi={hanzi} label={prose.title}/>
        {task.words?.map(w => {
          const s = picture.spots?.[w.id];
          if (s?.length !== 4) return null;
          return <button key={w.id} type="button" className="bk-prose-word" aria-label={'听「' + w.say + '」'} data-on={word === w.id || undefined}
            style={{ left: s[0] * scale, top: s[1] * scale, width: s[2] * scale, height: s[3] * scale, '--swiped': swipe?.id === w.id ? swipe.at : 0 } as React.CSSProperties}
            onClick={e => { if (e.detail === 0) read(w); }}
            onPointerDown={e => {
              if (touch.current || e.button !== 0) return;
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成事件没有实际指针 */ }
              touch.current = { id: e.pointerId, x: e.clientX };
              setSwipe({ id: w.id, at: 0 });
            }}
            onPointerMove={e => { if (touch.current?.id === e.pointerId) setSwipe({ id: w.id, at: Math.min(1, Math.abs(e.clientX - touch.current.x) / (s[2] * scale * .7)) }); }}
            onPointerUp={e => { if (touch.current?.id !== e.pointerId) return; touch.current = undefined; setSwipe(undefined); read(w); }}
            onPointerCancel={() => { touch.current = undefined; setSwipe(undefined); }}/>;
        })}
      </div>
      {asking && <div className="bk-paper-line bk-paper-feedback" role="status"><span>{task.ask}</span></div>}
    </div>
  </Sheet>;
}
const none = () => () => {}, no = () => false;
