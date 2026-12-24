/**
 * 语文跟学挂在课本页上的部分：题首的播放标记、页边铅笔、勋章和印、画回书上的笔迹，以及打开跟学或答卷。
 * 哪里有标记、标记长什么样都由讲稿写，点原文还是点读。
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { blankSize, pageRegions, proseSteps, walkZones, zoneRegions, type BookProse, type Box, type ProsePosition, type ProseProgress, type ZonePage } from '../../schema/index.ts';
import type { GridVoice, VoiceClip } from './book-grid-voice.ts';
import { ProseGuide } from './book-prose-guide.tsx';
import { ProsePaper } from './book-prose-paper.tsx';
import { TIAN } from '../../shared/tian.ts';
import { KidInk, inkPath } from './tian.tsx';
import { useHanzi } from './book-prose-picture.tsx';
import { HanziChar, useGlyphs } from './hanzi.tsx';
import type { ProseStore } from './book-prose-progress.ts';
import './book-practice-page.css';
import './book-prose.css';

/** 一道有跟学的题在课里的位置。横向是整页千分比，纵向从 top 起乘 sy */
export interface ProsePlace { key: string; id: string; page: number; top: number; sy: number; box: Box; prose: BookProse; blanks: Map<string, ProseCell> }
/** 书上的一个空。印在下一页的空有自己的 top 和 sy */
export interface ProseCell { top: number; sy: number; box: Box; size: [number, number] }
/** cell 是孩子在书上点的那一格，答卷打开时白板就在这一格 */
export type ProseOpen = { key: string; phase: 'guide' | 'do'; from: number; cell?: string };

export function prosePlaces(zones: readonly ZonePage[], sheets: readonly { n: number; top: number; h: number; s: number }[]): ProsePlace[] {
  const out: ProsePlace[] = [];
  for (const p of zones) {
    const at = (n: number) => { const s = sheets.find(s => s.n === n); return s && { top: s.top, sy: s.h * s.s / 1000 }; };
    const sheet = at(p.page);
    if (sheet) walkZones(p.zones, z => {
      if (!z.prose) return;
      const t = z.prose.task, regions = zoneRegions(z);
      const blanks = new Map(t.kind === 'write' ? t.blanks.flatMap(b => {
        const on = b.page === undefined ? sheet : at(b.page);
        const r = (b.page === undefined ? regions : pageRegions(zones.find(p => p.page === b.page))).find(r => r.id === b.region);
        return on && r ? [[b.id, { ...on, box: r.box, size: blankSize(b) }] as const] : [];
      }) : []);
      out.push({ key: p.page + '.' + z.id, id: z.id, page: p.page, ...sheet, box: z.box, prose: z.prose, blanks });
    });
  }
  return out;
}

/** 书上印的空点一下就能写。点在哪一题的哪一格 */
export function proseBlank(places: readonly ProsePlace[], hit: (cell: ProseCell) => boolean): ProseOpen | undefined {
  for (const place of places) for (const [cell, at] of place.blanks) if (hit(at)) return { key: place.key, phase: 'do', from: 0, cell };
}

/** 接着上次的那一步。讲完了、又做过了的从头讲。 */
export function proseEntry(place: ProsePlace, progress: ProseProgress): ProseOpen {
  const { key, prose } = place;
  if (progress.step === 'do' && !progress.done) return { key, phase: 'do', from: 0 };
  return { key, phase: 'guide', from: Math.max(0, proseSteps(prose).findIndex(s => s.id === progress.step)) };
}

const Medal = () => <svg viewBox="0 0 60 72" aria-hidden="true">
  <path fill="#df7940" d="M15 44L9 69L20 64L25 71L30 51L36 71L41 64L52 69L45 44Z"/>
  <circle cx="30" cy="30" r="24" fill="#ffce52" stroke="#dd8b17" strokeWidth="3"/><circle cx="30" cy="30" r="18.5" fill="none" stroke="#fff0a7" strokeWidth="2.6"/>
  <path fill="#a35d0a" d="M30 18l3.6 7.7 8.4 1.2-6.2 6 1.6 8.4-7.4-4-7.4 4 1.6-8.4-6.2-6 8.4-1.2Z"/>
</svg>;
/** 口头题的印。只写做过什么 */
function Seal({ word }: { word: string }) {
  const glyphs = useGlyphs(word);
  return <svg viewBox="0 0 60 72" aria-hidden="true"><g transform="rotate(-4 30 36)">
    <rect x="4" y="4" width="52" height="64" rx="8" fill="#c23a2b"/><rect x="8.5" y="8.5" width="43" height="55" rx="5" fill="none" stroke="#fbe3da" strokeWidth="2"/>
    {[...word].map((ch, i) => <HanziChar key={i} ch={ch} data={glyphs.get(ch)} x={30} y={33 + i * 25} size={25} fill="#fff7f0" bold/>)}
  </g></svg>;
}
export function ProseBadge({ prose: { task }, fresh }: { prose: BookProse; fresh?: boolean }) {
  const oral = task.kind === 'oral';
  return <span className="bk-prose-badge" role="img" data-fresh={fresh || undefined} aria-label={oral ? '已' + task.seal : '已得勋章'}>{oral ? <Seal word={task.seal}/> : <Medal/>}</span>;
}
/** 书上没有圆标的题，勋章和印跟在栏目名后面 */
const heading = (prose: BookProse) => (badge: boolean, fresh?: boolean): ReactNode => <>
  {prose.mark === 'number' && badge && <ProseBadge prose={prose} fresh={fresh}/>}<span>{prose.title}</span>
  {prose.mark === 'column' && badge && <ProseBadge prose={prose} fresh={fresh}/>}
</>;

export function ProseMarks({ places, store, onLearn, onWrite }: {
  places: ProsePlace[]; store: ProseStore; onLearn(place: ProsePlace): void; onWrite(place: ProsePlace): void;
}) {
  return <>{places.map(place => {
    const { key, prose, top, sy, blanks } = place, [x, y] = prose.entry, t = prose.task;
    const p = store.of(key), at = (y: number) => top + sy * y;
    const used = p.links.length > 0;
    return <div key={key} className="bk-prose-marks" data-zone={place.id}>
      {[...blanks].map(([id, { top, sy, box: [l, t, r, b], size: [w, h] }]) => p.cells[id]?.length ? <svg key={id} className="bk-prose-written" viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none" aria-hidden="true" style={{ left: l, top: top + sy * t, width: r - l, height: sy * (b - t) }}><KidInk strokes={p.cells[id]} {...(h < w && { width: h * .06 })}/></svg> : null)}
      {(t.kind === 'link' || t.kind === 'order') && p.links.length > 0 && <svg className="bk-prose-written" viewBox={`0 0 1000 ${1000 * sy}`} aria-hidden="true"
        style={{ left: 0, top, width: 1000, height: 1000 * sy }}>
        {p.links.map(([a, b]) => { const [p, q] = [t.ends[a]?.on, t.ends[b]?.on]; return p && q &&
          <path key={a + b} d={`M${p[0]} ${p[1] * sy}L${q[0]} ${q[1] * sy}`} stroke={TIAN.kid} strokeWidth="3" strokeLinecap="round"/>; })}
      </svg>}
      <button type="button" className="bk-page-number bk-prose-entry" data-column={(prose.mark === 'column' && !p.done) || undefined} data-done={p.done || undefined}
        aria-label={prose.title + (p.done ? '，再听一遍' : '，跟着学')} style={{ left: x, top: at(y) }}
        onPointerDown={e => e.stopPropagation()} onClick={() => onLearn(place)}>
        {p.done ? <ProseBadge prose={prose}/> : <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="white"/><path fill="#0b83af" d="M7 5L15 10L7 15Z"/></svg>}
      </button>
      {prose.pencil !== undefined && <button type="button" className="bk-page-pencil" data-written={used}
        aria-label={prose.title + (p.done ? '，看答卷' : used ? '，接着写' : '，自己做')} style={{ top: at(prose.pencil) }}
        onPointerDown={e => e.stopPropagation()} onClick={() => onWrite(place)}>
        <svg viewBox="0 0 48 50" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <g transform="translate(8 38) rotate(40)" stroke="currentColor" strokeWidth="1.65">
            <path d="M-6-34H6V-7L0 3-6-7Z" fill="#ffe4b5"/><path d="M-6-34H6V-7l-3-2-3 2-3-2-3 2Z" fill="#f7bb49"/>
            <path d="M-3-31v20" stroke="#ffe798" strokeWidth="3"/><path d="M-6-31v-6q0-4 4-4h4q4 0 4 4v6" fill="#f28974"/>
            <path d="M-6-34H6v4H-6Z" fill="#d6e0e6"/><path d="M-2 0H2L0 3Z" fill="currentColor"/>
          </g>
          {used && <path d="M7 44q11-5 21-4t-2 4q-7 3 14-1" stroke="#235eaf" strokeWidth="2.3"/>}
        </svg>
      </button>}
    </div>;
  })}</>;
}

/** 交给老师的窗图上也要有孩子写在答卷里的字和线 */
export function drawProseInk(ctx: CanvasRenderingContext2D, places: readonly ProsePlace[], store: ProseStore) {
  ctx.save();
  ctx.strokeStyle = TIAN.kid;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const { key, top, sy, blanks, prose: { task } } of places) {
    const p = store.of(key);
    for (const [id, { top, sy, box: [l, t, r, b], size: [w, h] }] of blanks) for (const st of p.cells[id] ?? []) {
      ctx.save();
      ctx.translate(l, top + sy * t);
      ctx.scale((r - l) / w, sy * (b - t) / h);
      ctx.lineWidth = h < w ? h * .06 : w * TIAN.pen;
      ctx.stroke(new Path2D(inkPath(st)));
      ctx.restore();
    }
    if (task.kind !== 'link' && task.kind !== 'order') continue;
    ctx.lineWidth = 3;
    for (const [a, b] of p.links) {
      const [from, to] = [task.ends[a]?.on, task.ends[b]?.on];
      if (from && to) ctx.stroke(new Path2D(`M${from[0]} ${top + sy * from[1]}L${to[0]} ${top + sy * to[1]}`));
    }
  }
  ctx.restore();
}

/** 打开的一题。口头题讲完接着交给孩子，写在纸上的题讲完停在末页。 */
export function ProseSheet({ place, open, store, query, voice, paused, onOpen, onPosition, onDesk, onClose }: {
  place: ProsePlace; open: ProseOpen; store: ProseStore; query: string; voice?: GridVoice; paused: boolean;
  onOpen(open: ProseOpen): void; onPosition(position: ProsePosition): void; onDesk(open: boolean): void; onClose(): void;
}) {
  const { key, id, page, prose } = place, t = prose.task;
  const hanzi = useHanzi(prose), progress = store.of(key);
  const clips = useMemo(() => {
    const clip = (line: string, text: string): VoiceClip => ({ text, query: { ...Object.fromEntries(new URLSearchParams(query)), page: String(page), zone: id, line } });
    return { guide: proseSteps(prose).map(s => clip(s.id, s.say)),
      do: t.kind === 'oral' ? [clip('ask', t.ask), ...(t.words ?? []).map(w => clip(w.id, w.say))] : [] };
  }, [prose, query, page, id]);
  const report = useRef(onPosition);
  report.current = onPosition;
  useEffect(() => { if (open.phase === 'do') report.current({ zone: id, phase: 'do' }); }, [open.phase, id]);
  // 口头题的印在孩子说完那一轮就盖好了，等老师说完话再落到眼前
  const was = useRef(paused);
  useEffect(() => {
    if (was.current && !paused && t.kind === 'oral') void store.load();
    was.current = paused;
  }, [paused, store]);
  const title = heading(prose);
  if (open.phase === 'do') return <ProsePaper key="do" id={key} cell={open.cell} prose={prose} hanzi={hanzi} voice={voice} progress={progress} clips={clips.do}
    heading={title} onSave={change => store.save(key, change)} onSubmit={() => store.submit(key)} onDesk={onDesk} onClose={onClose}/>;
  return voice ? <ProseGuide key={'guide' + open.from} id={key} prose={prose} hanzi={hanzi} voice={voice} clips={clips.guide} from={open.from}
    heading={title(progress.done)} onClose={onClose}
    onStep={step => {
      store.save(key, { step });
      if (step) report.current({ zone: id, phase: 'guide', step });
    }}
    onEnd={t.kind === 'oral' ? () => { store.save(key, { step: 'do' }); onOpen({ key, phase: 'do', from: 0 }); } : undefined}/> : null;
}
