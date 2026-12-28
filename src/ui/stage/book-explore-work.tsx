/**
 * 孩子的数学作品页。按课本原笔逐笔保存，实测读数另存。没有提交、判定和勋章。
 * 计时用单调时钟，界面刷新只负责显示。估时不出现进度条和提前结束的提示。
 */
import { useEffect, useRef, useState } from 'react';
import type { BookInk } from '../../schema/index.ts';
import type { ExplorePart } from '../../schema/book-explore-source.ts';
import { measuredTime, showSeconds, workCells } from '../../schema/book-explore-work.ts';
import { decodeOral, encodeOral } from '../../schema/book-squares.ts';
import { PaperCrop, type PaperImage } from './lesson-paper-tools.tsx';
import { Play, GameNumbers } from './book-explore-play.tsx';
import { ProgramPlayer } from './book-program-player.tsx';
import { Coloring } from './book-explore-paint.tsx';
import { KidInk } from './tian.tsx';
import { PencilButton } from './pencil.tsx';
import { usePaperPen } from './paper-pen.ts';
import './book-explore-work.css';

export interface WorkProps {
  ink?: BookInk['cells'];
  image?: PaperImage;
  save(id: string, strokes: BookInk['ink']): void;
}
type Work = NonNullable<ExplorePart['work']>;

function Timer({ work, before, onTime, lock }: {
  work: Work; before?: string; onTime(label: string): void; lock(running: boolean): void;
}) {
  const seconds = work.seconds!;
  const [ms, setMs] = useState(0);
  const [running, setRunning] = useState(false);
  const started = useRef<number>();
  const handlers = useRef({ onTime, lock });
  handlers.current = { onTime, lock };
  const update = (stop = false) => {
    if (started.current === undefined) return;
    const time = measuredTime(started.current, performance.now(), seconds, work.blind);
    if (time.done || stop) {
      started.current = undefined;
      setRunning(false);
      handlers.current.lock(false);
      handlers.current.onTime(showSeconds(time.elapsed));
    } else if (!work.blind) setMs(time.elapsed);
  };
  useEffect(() => {
    if (!running || work.blind) return;
    const tick = window.setInterval(() => update(), 40);
    return () => window.clearInterval(tick);
  }, [running, work.blind]);
  const toggle = () => {
    if (running) { update(true); return; }
    setMs(0);
    started.current = performance.now();
    setRunning(true);
    handlers.current.lock(true);
  };
  const display = running ? work.blind ? '心里数，想好就按停' : showSeconds(ms) :
    before ? '本次 ' + before : (work.blind ? '估一估 ' : '计时 ') + seconds + ' 秒';
  return <div className="bk-work-timer">
    {!work.blind && <svg viewBox="-55 -55 110 110" aria-label="秒针">
      <circle r="49" fill="#fff" stroke="#a2d3cf" strokeWidth="6"/>
      {Array.from({ length: 60 }, (_, i) => <path key={i} d={'M0-48V' + (i % 5 ? -44 : -40)}
        transform={'rotate(' + 6 * i + ')'} stroke="#205870" strokeWidth={i % 5 ? 1 : 2.2}/>)}
      <path d="M0 6V-43" transform={'rotate(' + (running ? ms / 1000 : parseFloat(before ?? '0')) * 6 + ')'}
        stroke="#c2433f" strokeWidth="3.5" strokeLinecap="round"/>
      <circle r="4.5" fill="#205870"/>
    </svg>}
    <output data-running={running}>{display}</output>
    <button type="button" onClick={toggle}>{running ? '按停' : before ? '再计一次' : '开始计时'}</button>
  </div>;
}

export function ExploreWork({ page, zone, part, work, ink, save, close, image }: WorkProps & {
  page: number; zone: string; part: number; work: Work; close(): void;
}) {
  const ids = workCells(page, zone, part, work);
  const project = work.project;
  const [index, choose] = useState(() => project ? Math.max(0, project.sheets.indexOf(project.open)) : 0);
  function turn(to: number) {
    if (input.pen.current || busy || to < 0 || to >= ids.length) return;
    setFull(false);
    choose(to);
  }
  const [busy, lock] = useState(false);
  const [full, setFull] = useState(false);
  const { drawing, timer, play } = ids[index];
  const [failed, fail] = useState(false);
  const bundle = !failed && work.program?.bundle;
  const [playing, setPlaying] = useState(!!play && !!(bundle || work.play));
  const input = usePaperPen({ written: ink, pending: false, targets: [drawing], onActive() { setFull(false); },
    onFull() { setFull(true); }, onSave: save });
  const strokes = input.ink[drawing] ?? ink?.[drawing] ?? [];
  const paint = work.paint && page + '.' + work.paint.cell;
  const [label, l, t, r, b] = work.background ?? ['', 0, 0, 0, 0];
  const game = play ? decodeOral(input.stored(play)) : '';
  const stored = timer && decodeOral(input.stored(timer));
  return <section className="bk-explore-work" aria-label="我的记录" data-zone={zone}>
    <div className="bk-work-bar">
      <button type="button" disabled={busy} onClick={() => { if (!input.pen.current) close(); }}>回到讲解</button>
      {project ? <select className="bk-project-page" aria-label="选作品页" disabled={busy} value={index}
        onChange={e => turn(Number(e.currentTarget.value))}>
        {work.pages.map((label, i) => <option key={project.sheets[i]} value={i}>{i + 1} · {label}</option>)}
      </select> : <strong>{work.pages[index]}</strong>}
      {play && (bundle || work.play) && <button type="button" disabled={busy} onClick={() => {
        if (!input.pen.current) setPlaying(!playing);
      }}>{playing ? '记一记' : '回到游戏'}</button>}
      {!playing && <PencilButton pencil={input.pencil}/>}
    </div>
    {play && bundle && playing ? <ProgramPlayer bundle={bundle} saved={game}
      save={s => input.save(play, encodeOral(s))} fallback={() => { fail(true); setPlaying(false); }}/>
      : play && work.play && playing ? <Play kind={work.play} saved={game} busy={busy} lock={lock}
      save={s => input.save(play, encodeOral(s))}/> : <>
    {work.play && <GameNumbers kind={work.play} saved={game}/>}
    {timer && <Timer key={timer} work={work} before={stored || undefined} lock={lock}
      onTime={text => input.save(timer, encodeOral(text))}/>}
    {paint && work.paint && <Coloring count={work.paint.count} stored={input.stored(paint)}
      save={value => input.save(paint, value)}/>}
    <div className="bk-work-paper"><div className="bk-work-surface">
      {label && image && <PaperCrop {...image} label={label} box={[l, t, r, b]}/>}
      <svg viewBox="0 0 1000 600" aria-label="写一写，画一画" data-drawing={drawing}
        onPointerDown={e => input.down(e, drawing)} onPointerMove={input.move} onPointerUp={input.end}
        onLostPointerCapture={input.end} onPointerCancel={input.end}>
        <KidInk strokes={strokes} width={4.8}/>
      </svg>
    </div></div>
    <div className="bk-work-bar">
      <button type="button" disabled={!strokes.length} onClick={() => {
        if (!input.pen.current) input.save(drawing, strokes.slice(0, -1));
      }}>撤回一笔</button>
      <span>{full ? '可以擦一擦再写' : strokes.length ? '我的记录' : '在白纸上写一写，画一画'}</span>
      {ids.length > 1 && <div className="bk-work-tabs">
        <button type="button" disabled={busy || !index} onClick={() => turn(index - 1)}>上一页</button>
        <span>{index + 1} / {ids.length}</span>
        <button type="button" disabled={busy || index === ids.length - 1} onClick={() => turn(index + 1)}>下一页</button>
      </div>}
    </div>
    </>}
  </section>;
}
