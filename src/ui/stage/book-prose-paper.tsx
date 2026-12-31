/**
 * 语文的「自己做」。写字留原笔，连线和排序由家庭电脑核对，口头题收不到声音时可以说给家人听。
 * 不画对错，也不替孩子改。勋章和印都由家庭服务认定，这里只负责落下来的那一下。
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type HTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { blankSize, proseParts, type BookProse, type ProseProgress, type ProseTask } from '../../schema/index.ts';
import type { GradeResult } from './book-square-grade.ts';
import type { GridVoice, VoiceClip } from './book-grid-voice.ts';
import { BlankZoom } from './book-blank.tsx';
import { PaperActions } from './book-paper-actions.tsx';
import { usePaperDesk } from './book-paper-desk.ts';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { ProseChange } from './book-prose-progress.ts';
import { held } from './book-prose-guide.tsx';
import { joined } from './book-prose-path.ts';
import { ProseArt, useFit, type Scene } from './book-prose-picture.tsx';
import type { HanziMap } from './hanzi.tsx';
import { usePaperPen } from './paper-pen.ts';
import { usePencil } from './pencil.tsx';
import { TIAN } from '../../shared/tian.ts';
import { KidInk, TianCross } from './tian.tsx';
import './book-paper.css';
import './book-lesson-guide.css';
import './book-lesson-paper.css';
import './book-page-pad.css';
import './cell-desk.css';

type Task<K extends ProseTask['kind']> = Extract<ProseTask, { kind: K }>;
/** 连线和口头题给讲评或老师的话留的高度，说话前后题面不挪动 */
const ROOM = 104;
const still: Scene = { done: new Set(), at: 0 };

interface Common {
  prose: BookProse; hanzi: HanziMap; voice?: GridVoice; progress: ProseProgress;
  oral?: boolean; vision?: boolean;
  heading(badge: boolean, fresh?: boolean): ReactNode; onClose(): void;
  /** 写字的白板开了、收了 */
  onDesk?(open: boolean): void;
}

export function ProsePaper(p: Common & { id: string; cell?: string; clips: VoiceClip[]; onSave(change: ProseChange): Promise<boolean>; onSubmit(): Promise<GradeResult> }) {
  const t = p.prose.task;
  return t.kind === 'write' ? <WritePaper {...p} task={t}/> : t.kind === 'oral' ? <OralPaper {...p} task={t}/> : <LinkPaper {...p} task={t}/>;
}

/** 几种答卷同一个外框。返回固定在左上角，和数学答卷一样。 */
function Sheet({ kind, heading, state, voice, onClose, children, ...root }: Omit<HTMLAttributes<HTMLDivElement>, 'onClose'> & {
  kind: string; heading: ReactNode; state?: string; voice?: GridVoice; onClose(): void; children: ReactNode;
}) {
  return <div className="bk-page-pad bk-answer-paper bk-prose-paper" data-kind={kind} data-feedback={state} role="group" aria-label="自己做"
    {...root} onPointerDownCapture={e => { voice?.unlock(); root.onPointerDownCapture?.(e); }} onTouchEndCapture={() => voice?.unlock()} {...held}>
    <div className="bk-roll-heading">{heading}</div>
    {children}
    <button type="button" className="bk-page-close" aria-label="返回课本" onClick={onClose}>返回</button>
  </div>;
}

/** 题里的小格最大画这么宽，填词的长一些。小格只用来选和看，写字在大格里 */
const SMALL = 140, SMALL_WORDS = 260;
/** 题面上下留的空，格子不贴着标题和白板 */
const AIR = 28;

/**
 * 写字题。题里的小格只负责选和显示，字写在下面的大田字格里（标点没有十字线，填词是一长条），开合、换格和订正照数学答卷（./book-paper-desk.ts）。
 * 题面的大小按白板打开时剩下的地方定，白板收起也不变，孩子的眼睛不用重新找格子。
 */
function WritePaper({ cell, prose, hanzi, voice, progress, heading, onClose, onDesk, onSave, onSubmit, task, vision }: Common & {
  cell?: string; task: Task<'write'>; onSave(change: ProseChange): void; onSubmit(): Promise<GradeResult>;
}) {
  const { reply, pending, dismiss, remind, submit, showMedal } = usePaperFeedback(voice, progress.done);
  const words = task.blanks[0].as === 'words';
  const ids = useMemo(() => proseParts(prose), [prose]);
  // 得了勋章再点书上的格，先看整张答卷
  const desk = usePaperDesk(progress.done ? undefined : cell, () => !!input.pen.current, dismiss);
  // 交过、还要改的几处，不改笔迹就不用再交
  const [retry, setRetry] = useState<string[]>([]);
  const [correction, setCorrection] = useState<string>();
  const input = usePaperPen({
    written: progress.cells, pending, targets: desk.zoom ? ids : [], onFull() {},
    replace: id => progress.passed.includes(id) || retry.includes(id),
    onActive() { dismiss(); setCorrection(undefined); },
    onSave(id, strokes) {
      dismiss();
      setCorrection(undefined);
      setRetry(old => old.filter(c => c !== id));
      onSave({ cell: id, strokes });
    },
  });
  const { ref, picture, scale, room } = useFit(task, AIR, (words ? SMALL_WORDS : SMALL) / Math.max(...Object.values(task.wide.spots ?? {}).map(s => s[2] ?? 0)));
  const open = !!desk.zoom;
  useEffect(() => {
    if (!open) return;
    onDesk?.(true);
    return () => onDesk?.(false);
  }, [open, onDesk]);
  const written = ids.filter(id => input.stored(id).length), missing = ids.filter(id => !written.includes(id));
  const saved = vision === false ? progress.saved : undefined;
  const fresh = written.filter(id => !progress.passed.includes(id) && !retry.includes(id) && !saved?.includes(id));
  const pick = (id: string) => {
    if (input.pen.current || pending) return;
    dismiss();
    setCorrection(undefined);
    if (desk.zoom === id) desk.reveal(id); else desk.open(id);
  };
  const send = async () => {
    if (pending || input.pen.current || !fresh.length) return;
    const result = await submit(vision === false ? '正在保存。' : words ? '我看看你写的词。' : task.blanks[0].as ? '我看看你填的标点。' : '我看看你写的字。', onSubmit);
    if (!result?.verdict || result.verdict === 'unavailable' || result.verdict === 'saved') return;
    const again = written.filter(id => !result.passed.includes(id));
    setRetry(again);
    setCorrection(again[0] ?? missing[0]);
  };
  const check = () => {
    if (pending || input.pen.current || !fresh.length) return;
    input.pencil.write();
    desk.close();
    if (missing.length && vision !== false) remind('还有 ' + missing.length + ' 处没写，可以先交。', true);
    else void send();
  };
  // 往后找还没写的，写过又没过的也算
  const next = desk.zoom && ids.slice(ids.indexOf(desk.zoom) + 1).find(id => !written.includes(id) || retry.includes(id));
  const zoom = task.blanks.find(b => b.id === desk.zoom), high = picture.size[1] * scale;
  const strokes = (id: string) => input.ink[id] ?? progress.cells[id] ?? [];
  const [wide, tall] = blankSize(task.blanks[0]), pen = words ? { width: tall * .06 } : {};
  return <Sheet kind="write" data-shape={words ? 'wide' : 'square'} heading={heading(showMedal, reply?.state === 'complete')} state={reply?.state} voice={voice}
    onClose={() => { if (!input.pen.current) onClose(); }} data-zoom={!!zoom} data-readonly={false} {...desk.handlers}>
    <div ref={ref} className="bk-prose-above" aria-hidden="true"/>
    <div className="bk-prose-room">
      <div ref={desk.question} className="bk-prose-question" style={{ maxHeight: room[1], paddingTop: Math.max(10, (room[1] - high) / 3) }}>
        <div className="bk-prose-picture" style={{ width: picture.size[0] * scale, height: high }}>
          <ProseArt picture={picture} scale={scale} scene={still} parts={prose.parts} hanzi={hanzi} label={prose.title}/>
          {task.blanks.map(b => {
            const s = picture.spots?.[b.id];
            if (s?.length !== 4) return null;
            return <button key={b.id} type="button" className="bk-blank-target" aria-label={b.label} aria-pressed={(desk.zoom ?? correction) === b.id}
              data-checking={pending && fresh.includes(b.id)} disabled={pending} onClick={() => pick(b.id)}
              style={{ left: s[0] * scale, top: s[1] * scale, width: s[2] * scale, height: s[3] * scale }}>
              <svg data-cell={b.id} viewBox={`0 0 ${wide} ${tall}`} preserveAspectRatio="none" aria-hidden="true"><KidInk strokes={strokes(b.id)} {...pen}/></svg>
              {/* 手机上印的小方框不到一指宽，看着不变，能点的范围放到 44 */}
              <i aria-hidden="true" style={{ position: 'absolute', inset: `${Math.min(0, (s[3] * scale - 44) / 2)}px ${Math.min(0, (s[2] * scale - 44) / 2)}px` }}/>
            </button>;
          })}
        </div>
      </div>
      <PaperReply reply={reply} resume={() => { if (missing[0]) pick(missing[0]); }} send={() => void send()}/>
      {zoom && <BlankZoom cell={{ id: zoom.id, box: [0, 0, wide, tall], kind: 'empty' }} label={zoom.label} size={words ? 'long' : 'square'} ratio={wide / tall} strokes={strokes(zoom.id)} input={input} pending={pending}
        onNext={next ? () => pick(next) : undefined}>
        {!zoom.as && <TianCross/>}
        <KidInk strokes={strokes(zoom.id)} {...pen}/>
      </BlankZoom>}
    </div>
    {!pending && reply?.state !== 'confirm' && <PaperActions ready={fresh.length > 0} pencil={input.pencil} label={vision === false ? '写好了' : undefined}
      onSubmit={progress.done || reply?.state === 'saved' || (saved?.length && !fresh.length) ? undefined : check}/>}
  </Sheet>;
}

/** 连线和排序。排序不分左右，每样都能连到别的任何一样。 */
function LinkPaper({ prose, hanzi, voice, progress, heading, onClose, onSave, onSubmit, task, oral }: Common & {
  task: Task<'link' | 'order'>; onSave(change: ProseChange): void; onSubmit(): Promise<GradeResult>;
}) {
  const { reply, pending, dismiss, submit, showMedal } = usePaperFeedback(voice, progress.done);
  const { ref, picture, scale } = useFit(task, ROOM);
  const pencil = usePencil(undefined, () => false);
  const chain = task.kind === 'order', printed = useMemo(() => new Set(task.kind === 'link' ? task.given?.flat() : []), [task]);
  const [live, setLive] = useState<{ from: string; x: number; y: number }>();
  const pointer = useRef<number>();
  const tried = useRef('');
  const links = progress.links, now = JSON.stringify(links);
  const end = (id: string) => { const s = picture.spots?.[id]; return s?.length === 2 ? s : undefined; };
  const mates = (id: string) => {
    if (task.kind === 'order') return Object.keys(task.ends).filter(e => e !== id);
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
    const [x, y] = point(e), from = near(x, y, Object.keys(task.ends), chain ? 90 : 56);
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
    const [x, y] = point(e), to = e.type === 'pointerup' ? near(x, y, mates(live.from), chain ? 90 : 60) : undefined;
    setLive(undefined);
    if (!to) return;
    const left = task.kind === 'order' || task.columns.some(c => c.left.includes(live.from)), pair: [string, string] = left ? [live.from, to] : [to, live.from];
    if (!chain && links.some(([a, b]) => a === pair[0] && b === pair[1])) return;
    onSave({ links: joined(links, pair, chain) });
  };
  const send = () => {
    void submit('正在核对连线。', onSubmit).then(r => { if (r && r.verdict !== 'unavailable') tried.current = now; });
  };
  const draw = (a: string, b: string, color: string, width: number) => {
    const [p, q] = [end(a), end(b)];
    return p && q && <path key={a + b + color} d={`M${p[0]} ${p[1]}L${q[0]} ${q[1]}`} stroke={color} strokeWidth={width} strokeLinecap="round"/>;
  };
  const from = live && end(live.from);
  const ready = !pending && tried.current !== now && (chain ? links.length > 0 : links.some(([a]) => !progress.passed.includes(a)));
  return <Sheet kind={task.kind} heading={heading(showMedal, reply?.state === 'complete')} state={reply?.state} voice={voice} onClose={onClose}>
    <div ref={ref} className="bk-prose-room">
      <div className="bk-prose-picture bk-prose-links" style={{ width: picture.size[0] * scale, height: picture.size[1] * scale }}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}>
        <ProseArt picture={picture} scale={scale} scene={still} parts={prose.parts} hanzi={hanzi} label={prose.title}>
          {task.kind === 'link' && task.given?.map(([a, b]) => draw(a, b, '#1d2f36', 3.4))}
          {links.map(([a, b]) => draw(a, b, TIAN.kid, 5))}
          {live && from && <path d={`M${from[0]} ${from[1]}L${live.x} ${live.y}`} stroke={TIAN.kid} strokeWidth="5" strokeLinecap="round"/>}
          {Object.keys(task.ends).map(id => {
            const s = end(id);
            return s && (live?.from === id || links.some(l => l.includes(id))) && <circle key={id} cx={s[0]} cy={s[1]} r="5.5" fill={TIAN.kid}/>;
          })}
        </ProseArt>
      </div>
      <PaperReply reply={reply} resume={dismiss} send={send}/>
    </div>
    {!pending && <PaperActions ready={ready} pencil={pencil} label={oral === false ? '核对一下' : undefined} onSubmit={showMedal ? undefined : send}/>}
  </Sheet>;
}

function OralPaper({ id, clips, prose, hanzi, voice, progress, heading, onClose, task, oral, onSave }: Common & {
  id: string; clips: VoiceClip[]; task: Task<'oral'>; onSave(change: ProseChange): Promise<boolean>;
}) {
  const { ref, picture, scale } = useFit(task, ROOM);
  const paused = useSyncExternalStore(voice?.subscribe ?? none, voice?.isPaused ?? no);
  const [asking, setAsking] = useState(true);
  const [word, setWord] = useState<string>();
  const [swipe, setSwipe] = useState<{ id: string; at: number }>();
  const touch = useRef<{ id: number; x: number }>();
  const [fresh, setFresh] = useState(false);
  const [saving, setSaving] = useState(false);
  const [silent, setSilent] = useState<string>();
  const family = oral === false;
  // 保留原题的具体要求。不能开麦时，不播放催孩子按住老师说话的那句。
  const ask = family ? task.ask.replace(/按住我[，。]?/g, '').replace(/给我听/g, '给家人听').replace(/告诉我/g, '告诉家人') : task.ask;
  const was = useRef(progress.done);
  const turn = useRef(0);
  useEffect(() => {
    if (family && task.ask.includes('按住我')) return;
    voice?.open(id + '/ask', clips.filter(c => c.query?.line === 'ask'));
    void voice?.speak(task.ask);
  }, [voice, id, family]);
  useEffect(() => () => { turn.current++; voice?.stop(); }, [voice, family]);
  // 孩子一开口，老师的字幕就接手，不再重复开场的一句
  useEffect(() => { if (paused) { voice?.stop(); setAsking(false); setWord(undefined); } }, [paused]);
  useEffect(() => {
    if (progress.done && !was.current) { setFresh(true); voice?.award(); }
    was.current = progress.done;
  }, [progress.done, voice]);
  const read = (w: NonNullable<typeof task.words>[number]) => {
    if (!voice || voice.isPaused()) return;
    const mine = ++turn.current;
    setSilent(undefined);
    voice.open(id + '/' + w.id, clips.filter(c => c.query?.line === w.id));
    setAsking(false);
    setWord(w.id);
    void voice.speak(w.say, () => setSilent(w.say)).then(() => {
      if (turn.current === mine) voice.after(1500, () => {
        if (turn.current === mine) { setWord(undefined); setSilent(undefined); }
      });
    });
  };
  const scene = useMemo((): Scene => ({ done: new Set(), now: word, at: 1 }), [word]);
  return <Sheet kind="oral" heading={family && !progress.done ? '说给家人听' : heading(progress.done, fresh)} voice={voice} onClose={onClose}>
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
      {(family || asking || silent) && <div className="bk-paper-line bk-paper-feedback" role="status">
        <span>{silent ?? (family && progress.told ? '说过啦，还可以再说一遍。' : ask || '说给家人听吧。')}</span>
      </div>}
    </div>
    {family && !progress.done && !progress.told && <footer className="bk-paper-actions">
      <button type="button" disabled={saving} onClick={async () => {
        setSaving(true);
        await onSave({ told: true });
        setSaving(false);
      }}>{saving ? '记一下' : '我说完了'}</button>
    </footer>}
  </Sheet>;
}
const none = () => () => {}, no = () => false;
