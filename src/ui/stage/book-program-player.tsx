/**
 * 讲稿小游戏的公共播放器。舞台和独立 HTML 使用这一份，落点先保存再播放动画，
 * 画面只取校验过的图元。没有题型表，讲稿只能选择本题按钮、状态、图形和录音。
 */
import { useEffect, useRef, useState } from 'react';
import type { ProgramBundle, ProgramFrame, ProgramInput } from '../../schema/book-program.ts';
import type { programRuntime } from './book-program-runtime.ts';
import { GridVoice } from './book-grid-voice.ts';
import './book-program.css';

function shapes(items: ProgramFrame['shapes']) {
  return items.map((item, i) => {
    const paint = { fill: item.fill, stroke: item.stroke, strokeWidth: item.strokeWidth };
    switch (item.kind) {
      case 'path': return <path key={i} {...paint} d={item.d}/>;
      case 'circle': return <circle key={i} {...paint} cx={item.cx} cy={item.cy} r={item.r}/>;
      case 'rect': return <rect key={i} {...paint} x={item.x} y={item.y} width={item.width} height={item.height} rx={item.rx}/>;
      case 'text': return <text key={i} {...paint} x={item.x} y={item.y} fontSize={item.size}
        fontWeight="700" textAnchor="middle" dominantBaseline="central">{item.text}</text>;
    }
  });
}

/** 制稿端可指定一次落点、重放已开放的动作，收取的是停稳后的副本。家庭舞台不传入。 */
type Inspect = {
  random?(action: string, state: string): number | undefined;
  frame?(input: ProgramInput, frame: ProgramFrame): void;
  ready?(act: ((action: string, random?: number) => void) | undefined, stop?: () => void): void;
  busy?(busy: boolean): void;
};

export function ProgramPlayer({ bundle, saved, save, fallback, inspect }: {
  bundle: ProgramBundle; saved: string; save(state: string): void; fallback(): void; inspect?: Inspect;
}) {
  const [frame, show] = useState<ProgramFrame>();
  const [busy, lock] = useState(true);
  const [turn, rotate] = useState({ angle: 0, ms: 0 });
  const [speaking, caption] = useState('');
  const controls = useRef<{ act(id: string): void; listen(): void }>();
  const callbacks = useRef({ saved, save, fallback, inspect });
  callbacks.current = { saved, save, fallback, inspect };
  useEffect(() => {
    let runtime: ReturnType<typeof programRuntime> | undefined;
    let current: ProgramFrame | undefined, angle = 0, timer: number | undefined, request = 0;
    let alive = true, pending = true;
    const voice = new GridVoice('');
    const stop = () => { if (alive) { request++; caption(''); voice.stop(); } };
    const listen = () => {
      if (pending || !current) return;
      stop();
      const clip = bundle.clips.find(c => c.id === current!.cue)!;
      const id = request;
      caption(clip.text);
      voice.open(clip.id, [clip]);
      void voice.speak(clip.text).then(() => { if (alive && id === request) caption(''); });
    };
    const act = (id: string, random?: number) => {
      if (!alive || pending || !current || !current.buttons.some(b => b.id === id)) return;
      const sample = random === undefined ? callbacks.current.inspect?.random?.(id, current.state) : random;
      if (!runtime?.step(id, current.state, sample)) return;
      pending = true;
      stop();
      voice.unlock();
      lock(true);
      callbacks.current.inspect?.busy?.(true);
    };
    const next = (f: ProgramFrame, input: ProgramInput) => {
      if (!alive) return;
      if (current && f.state !== current.state) callbacks.current.save(f.state);
      const ms = current && !matchMedia('(prefers-reduced-motion: reduce)').matches ? f.duration ?? 0 : 0;
      const end = f.spin?.angle ?? 0;
      angle = ms ? angle + 360 + (end - angle % 360 + 360) % 360 : end;
      rotate({ angle, ms });
      const finish = () => {
        const first = !current;
        current = f;
        show(f);
        pending = false;
        lock(false);
        if (f.speak) listen();
        const inspector = callbacks.current.inspect;
        inspector?.busy?.(false);
        if (first) inspector?.ready?.(act, stop);
        inspector?.frame?.(input, JSON.parse(JSON.stringify(f)));
      };
      if (ms) timer = window.setTimeout(finish, ms);
      else finish();
    };
    const close = () => {
      if (!alive) return;
      alive = false;
      controls.current = undefined;
      window.clearTimeout(timer);
      runtime?.close();
      voice.dispose();
      callbacks.current.inspect?.ready?.(undefined);
      if (pending) callbacks.current.inspect?.busy?.(false);
    };
    const fail = () => {
      if (!alive) return;
      close();
      callbacks.current.fallback();
    };
    callbacks.current.inspect?.busy?.(true);
    void import('./book-program-runtime.ts').then(({ programRuntime }) => {
      if (!alive) return;
      runtime = programRuntime(bundle, next, fail);
      const { saved } = callbacks.current;
      runtime.step('open', /^[A-Za-z0-9._,-]{0,120}$/.test(saved) ? saved : '');
      controls.current = { listen, act };
    }).catch(fail);
    return close;
  }, [bundle]);
  if (!frame) return <div role="status">正在打开…</div>;
  const { spin } = frame;
  return <div className="bk-program" data-state={frame.state} aria-busy={busy}>
    <svg viewBox="0 0 800 390" role="img" aria-label={frame.message}>
      {shapes(frame.shapes)}
      {spin && <g style={{ transformOrigin: spin.cx + 'px ' + spin.cy + 'px', transform: 'rotate(' + turn.angle + 'deg)',
        transition: turn.ms ? 'transform ' + turn.ms + 'ms cubic-bezier(.16,.64,.24,1)' : 'none' }}>{shapes(spin.items)}</g>}
    </svg>
    <p aria-live="polite">{speaking || frame.message}</p>
    <div>
      {frame.buttons.map(b => <button key={b.id} type="button" disabled={busy} data-action={b.id}
        onClick={() => controls.current?.act(b.id)}>{b.label}</button>)}
      <button type="button" disabled={busy} data-action="listen" onClick={() => controls.current?.listen()}>
        {speaking ? '再听一遍' : '听一听'}</button>
    </div>
  </div>;
}
