/**
 * 语文跟学的画板。讲稿给零件和手势，这里按做到哪一步画出来，并把孩子的手指换成进度。
 * 六种手势都在这里：划着读、点亮、连线、遮住、描、拖着走。没有哪一页哪一题的特例。
 * 起手区是盖在图上的一块透明按钮，只有它拦滑动，纸面其余地方照常上下翻。
 */
import { useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { BookProse, ProsePicture, ProseShape, ProseStep, ProseViews } from '../../schema/index.ts';
import { hanziOf, type Hanzi } from './cell-pad.tsx';
import { routeAt, routeBox, routeFollow, routeOf, routeRest, type Point, type Route } from './book-prose-path.ts';
import { TouchCue, TouchHand } from './book-touch-cue.tsx';
import './book-prose.css';

const INK = '#1d2f36', LIT = '#e45b0b', PALE = '#f8cfb4', READ = '#087a74';
const KAI = "'Kaiti SC',STKaiti,KaiTi,serif", SANS = "-apple-system,'PingFang SC',sans-serif";
const NS = 'http://www.w3.org/2000/svg';

let probe: SVGPathElement | undefined;
const routes = new Map<string, Route>();
/** 路径取成点，同一条只取一次 */
export function pathRoute(d: string): Route {
  const known = routes.get(d);
  if (known) return known;
  probe ??= document.createElementNS(NS, 'path');
  probe.setAttribute('d', d);
  const total = probe.getTotalLength(), count = Math.max(1, Math.min(160, Math.ceil(total / 5)));
  const route = routeOf(Array.from({ length: count + 1 }, (_, i) => {
    const p = probe!.getPointAtLength(total * i / count);
    return [p.x, p.y] as Point;
  }));
  if (routes.size > 400) routes.clear();
  routes.set(d, route);
  return route;
}
const line = (points: readonly Point[]) => 'M' + points.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

/** 笔画数据是 1024 见方、y 向上，落到图上的一格里 */
const glyphPoint = (at: readonly [number, number], size: number) => ([x, y]: readonly number[]): Point =>
  [at[0] + size * .04 + x * size * .92 / 1024, at[1] + size * .04 + (900 - y) * size * .92 / 1024];
const glyphTransform = ([x, y]: readonly [number, number], size: number) =>
  `translate(${x + size * .04} ${y + size * .04}) scale(${size * .92 / 1024}) translate(0 900) scale(1 -1)`;

export type HanziMap = ReadonlyMap<string, Hanzi | null>;
function glyphsOf(shapes: readonly ProseShape[], out: Set<string>) {
  for (const s of shapes) if (s.k === 'glyph') out.add(s.ch);
}
/** 一题里按笔画画的字。取不到就用楷体字代替 */
export function useHanzi(f: BookProse | undefined): HanziMap {
  const [, refresh] = useReducer(n => n + 1, 0);
  const chars = useMemo(() => {
    const out = new Set<string>();
    if (!f) return out;
    for (const part of Object.values(f.parts ?? {})) glyphsOf(part, out);
    for (const v of [f.map, f.task, ...f.boards]) if (v) for (const p of [v.wide, v.tall]) if (p) glyphsOf(p.art, out);
    return out;
  }, [f]);
  const map = useRef(new Map<string, Hanzi | null>());
  useEffect(() => {
    let live = true;
    for (const ch of chars) if (!map.current.has(ch)) void hanziOf(ch).then(d => { map.current.set(ch, d); if (live) refresh(); });
    return () => { live = false; };
  }, [chars]);
  return map.current;
}

/** 竖着拿时用竖排的一幅，没有就用横排的，并给出它的实际大小。按窗口看，免得新旧两张板书一横一竖。 */
export function useFit(views: ProseViews, reserve = 0, most = 1.7) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Point>([0, 0]);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setRoom(old => old[0] === el.clientWidth && old[1] === el.clientHeight ? old : [el.clientWidth, el.clientHeight]);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const fit = (p: ProsePicture) => Math.min(room[0] / p.size[0], Math.max(0, room[1] - reserve) / p.size[1], most);
  const picture = views.tall && innerHeight > innerWidth ? views.tall : views.wide;
  return { ref, picture, scale: fit(picture), room };
}

/** 做到哪了：做完的几步、正在的一步（或孩子刚划过的词）和这一步走了几成 */
export interface Scene { done: ReadonlySet<string>; now?: string; at: number; stroke?: number }
interface Art { scene: Scene; parts: NonNullable<BookProse['parts']>; hanzi: HanziMap; route(step: string): Route | undefined; reading?: string; tracing?: string }

const progress = ({ done, now, at }: Scene, step: string) => done.has(step) ? 1 : now === step ? at : 0;
function moved(s: Extract<ProseShape, { k: 'path' | 'use' }>, a: Art) {
  const w = s.with;
  if (!w || w.do === 'draw') return;
  const f = progress(a.scene, w.step);
  if (w.do === 'turn') return `rotate(${w.swing ? w.degrees * Math.sin(2 * Math.PI * f) : w.degrees * f} ${w.at[0]} ${w.at[1]})`;
  const route = a.route(w.step);
  if (!route) return;
  const from = routeAt(route, 0), to = routeAt(route, f), k = w.k ?? 1;
  return `translate(${(to[0] - from[0]) * k} ${(to[1] - from[1]) * k})`;
}

function Text({ s, a }: { s: Extract<ProseShape, { k: 'text' }>; a: Art }) {
  const { size, at: [x, y] } = s, chars = [...s.s];
  const mine = !!s.name && a.reading === s.name && !!a.scene.now;
  const lit = mine ? progress(a.scene, a.scene.now!) * chars.length : 0;
  const color = (i: number) => i < Math.floor(lit + .001) ? READ : s.color ?? INK;
  // 说明文字按字体自己的字距排，要逐字指认的词才拆开
  if (s.face === 'sans' && !s.gap && !s.dots) return <text x={x} y={y} fontSize={size} fontFamily={SANS} fontWeight={s.bold ? 700 : 500}
    fill={s.color ?? INK} textAnchor={s.align ?? 'middle'}>{s.s}</text>;
  const step = size * (s.gap ?? 1.08), start = s.align === 'start' ? x + size / 2 : x - step * (chars.length - 1) / 2;
  return <g fontSize={size} fontFamily={s.face === 'sans' ? SANS : KAI} fontWeight={s.bold ? 700 : 400} textAnchor="middle">
    {chars.map((ch, i) => <text key={i} x={start + i * step} y={y} fill={color(i)}>{ch}</text>)}
    {s.dots?.map(i => <circle key={i} cx={start + i * step} cy={y + size * .3} r={Math.max(2, size * .05)} fill={INK}/>)}
  </g>;
}

function Glyph({ s, a }: { s: Extract<ProseShape, { k: 'glyph' }>; a: Art }) {
  const clip = useId(), data = a.hanzi.get(s.ch), color = s.color ?? INK;
  const [x, y] = s.at;
  if (data === null) return <text x={x + s.size / 2} y={y + s.size * .86} fontSize={s.size * .94} fontFamily={KAI} textAnchor="middle" fill={color}>{s.ch}</text>;
  if (!data) return null;
  const done = !!s.lit && a.scene.done.has(s.lit.step);
  const tracing = !!s.name && a.tracing === s.name && !done, stroke = a.scene.stroke ?? 0;
  const fill = (i: number) => {
    const n = s.lit?.strokes.indexOf(i) ?? -1;
    return n < 0 ? color : done || (tracing && n < stroke) ? LIT : tracing ? PALE : color;
  };
  const now = tracing ? s.lit!.strokes[stroke] : undefined;
  return <g transform={glyphTransform(s.at, s.size)} role="img" aria-label={s.ch}>
    {data.strokes.map((d, i) => <path key={i} d={d} fill={fill(i)}/>)}
    {now !== undefined && data.medians[now] && a.scene.at > 0 && <>
      <clipPath id={clip}><path d={data.strokes[now]}/></clipPath>
      <path d={line(data.medians[now] as Point[])} clipPath={`url(#${clip})`} fill="none" stroke={LIT} strokeWidth="190" strokeLinejoin="round"
        pathLength={1} strokeDasharray={`${a.scene.at} 2`}/>
    </>}
  </g>;
}

function Shape({ s, a }: { s: ProseShape; a: Art }): JSX.Element | null {
  const clip = useId();
  const { done, now } = a.scene;
  if ((s.after && !done.has(s.after)) || (s.until && done.has(s.until)) || (s.during && now !== s.during)) return null;
  const paint = 'fill' in s || 'stroke' in s || 'width' in s || 'dash' in s
    ? { fill: s.fill ?? 'none', stroke: s.stroke, strokeWidth: s.width, strokeDasharray: s.dash?.join(' ') } : { fill: 'none' };
  let el: JSX.Element | null = null;
  if (s.k === 'text') el = <Text s={s} a={a}/>;
  else if (s.k === 'glyph') el = <Glyph s={s} a={a}/>;
  else if (s.k === 'circle') el = <circle cx={s.at[0]} cy={s.at[1]} r={s.r} {...paint} strokeLinecap="round"/>;
  else if (s.k === 'ellipse') el = <ellipse cx={s.at[0]} cy={s.at[1]} rx={s.r[0]} ry={s.r[1]} {...paint}/>;
  else if (s.k === 'rect') el = <rect x={s.at[0]} y={s.at[1]} width={s.size[0]} height={s.size[1]} rx={s.r} {...paint} strokeLinecap="round"/>;
  else if (s.k === 'path') {
    const drawn = s.with?.do === 'draw' ? progress(a.scene, s.with.step) : 1;
    if (!drawn) return null;
    el = <path d={s.d} {...paint} strokeLinecap={s.butt ? 'butt' : 'round'} strokeLinejoin="round" transform={moved(s, a)}
      {...(drawn < 1 ? { pathLength: 1, strokeDasharray: `${drawn} 2` } : {})}/>;
  } else {
    const [kx, ky] = Array.isArray(s.scale) ? s.scale : [s.scale ?? 1, s.scale ?? 1];
    const inner = (a.parts[s.part] ?? []).map((p, i) => <Shape key={i} s={p} a={a}/>);
    el = <g transform={moved(s, a)}>
      <g transform={`translate(${(s.at ?? [0, 0]).join(' ')}) rotate(${s.rotate ?? 0}) scale(${kx} ${ky})`}>
        {s.clip ? <><clipPath id={clip}><rect width={s.clip[0]} height={s.clip[1]} rx={s.clip[2]}/></clipPath><g clipPath={`url(#${clip})`}>{inner}</g></> : inner}
      </g>
    </g>;
  }
  return s.opacity === undefined ? el : <g opacity={s.opacity}>{el}</g>;
}

/** 橙色路线和小手。手沿路线走一遍，减少动态效果时停在起点。 */
function PathCue({ points, scale }: { points: Point[]; scale: number }) {
  const hand = useRef<SVGGElement>(null);
  const route = useMemo(() => routeOf(points), [points]);
  const size = Math.min(1, Math.max(.76, innerWidth / 760), Math.max(.7, innerHeight / 580)) / scale;
  const u = Math.min(size, route.length / 32);
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const home = points[0], move = (f: number) => {
      const [x, y] = routeAt(route, f);
      return `translate(${x - home[0]}px,${y - home[1]}px)`;
    };
    const frames: Keyframe[] = [{ transform: move(0), opacity: 1, offset: 0 }, { transform: move(0), opacity: 1, offset: .24 }];
    for (let i = 1; i <= 16; i++) frames.push({ transform: move(i / 16), opacity: 1, offset: .24 + .5 * i / 16 });
    frames.push({ transform: move(1), opacity: 0, offset: .82 }, { transform: move(0), opacity: 0, offset: .83 }, { transform: move(0), opacity: 1, offset: .94 }, { transform: move(0), opacity: 1, offset: 1 });
    const play = hand.current!.animate(frames, { duration: 2500, iterations: Infinity });
    return () => play.cancel();
  }, [route, points]);
  const end = points.at(-1)!, back = routeAt(route, 1 - Math.min(.5, 12 * u / route.length));
  const angle = Math.atan2(end[1] - back[1], end[0] - back[0]) * 180 / Math.PI, d = line(points);
  return <g className="bk-prose-cue" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke="white" strokeWidth={10 * u}/><path d={d} stroke={LIT} strokeWidth={4.8 * u}/>
    <g transform={`translate(${end[0]} ${end[1]}) rotate(${angle}) scale(${u})`}>
      <path d="M-14 -10 L0 0 -14 10" stroke="white" strokeWidth="10"/><path d="M-14 -10 L0 0 -14 10" stroke={LIT} strokeWidth="5.2"/>
    </g>
    <circle cx={points[0][0]} cy={points[0][1]} r={10 * u} fill={LIT} stroke="white" strokeWidth={3 * u}/>
    <g ref={hand}><g transform={`translate(${points[0][0]} ${points[0][1]}) scale(${size}) rotate(-16)`}><TouchHand/></g></g>
  </g>;
}

const Strip = ({ box: [x, y, w, h] }: { box: readonly [number, number, number, number] }) => <>
  <rect x={x + 4} y={y + 6} width={w} height={h} rx="6" fill="#183e51" opacity=".13"/>
  <rect x={x} y={y} width={w} height={h} rx="6" fill="#ffedc2" stroke="#d9b978" strokeWidth="2.5"/>
</>;

/** 静止的一幅图：旧板书、总图和答卷 */
export function ProseArt({ picture, scale, scene, parts, hanzi, reading, tracing, label, children }: {
  picture: ProsePicture; scale: number; scene: Scene; parts?: BookProse['parts']; hanzi: HanziMap;
  reading?: string; tracing?: string; label?: string; children?: ReactNode;
}) {
  const a: Art = { scene, parts: parts ?? {}, hanzi, reading, tracing, route: step => { const d = picture.hands?.[step]?.path; return d ? pathRoute(d) : undefined; } };
  return <svg viewBox={`0 0 ${picture.size[0]} ${picture.size[1]}`} width={picture.size[0] * scale} height={picture.size[1] * scale}
    role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {picture.art.map((s, i) => <Shape key={i} s={s} a={a}/>)}
    {children}
  </svg>;
}

/** 一直留在上面的总图，只跟着进度变，不接手势 */
export function ProseMap({ views, scene, parts, hanzi }: { views: ProseViews; scene: Scene; parts?: BookProse['parts']; hanzi: HanziMap }) {
  const { ref, picture, scale } = useFit(views);
  return <div ref={ref} className="bk-prose-fit"><ProseArt picture={picture} scale={scale} scene={scene} parts={parts} hanzi={hanzi} label="整题"/></div>;
}

/** 一张板书。step 是正在做的一步，没有就是讲完的旧板书。 */
export function ProseBoard({ views, step, done, acted, told, paused, parts, hanzi, label, onMotion, onDone }: {
  views: ProseViews; step?: ProseStep; done: ReadonlySet<string>; acted?: boolean; told?: boolean; paused?: boolean;
  parts?: BookProse['parts']; hanzi: HanziMap; label?: string; onMotion?(): void; onDone?(): void;
}) {
  const { ref, picture, scale } = useFit(views);
  const [move, setMove] = useState({ step: '', stroke: 0, at: 0 });
  const mine = step && move.step === step.id ? move : { step: step?.id ?? '', stroke: 0, at: 0 };
  const state = useRef(mine);
  state.current = mine;
  const animation = useRef(0);
  const touch = useRef<{ id: number; off: Point; x: number; y: number; gone: number }>();
  const [held, setHeld] = useState(false);
  const call = useRef({ onMotion, onDone });
  call.current = { onMotion, onDone };
  const set = (at: number, stroke = state.current.stroke) => {
    const next = { step: step?.id ?? '', stroke, at };
    state.current = next;
    setMove(next);
  };

  const hand = step && picture.hands?.[step.id];
  const glyph = step?.do === 'trace' ? picture.art.find(s => s.k === 'glyph' && s.name === step.of) : undefined;
  const word = step?.do === 'read' ? picture.art.find(s => s.k === 'text' && s.name === step.of) : undefined;
  const data = glyph?.k === 'glyph' ? hanzi.get(glyph.ch) : undefined;
  const strokes = glyph?.k === 'glyph' ? glyph.lit?.strokes ?? [] : [];
  const route = useMemo(() => {
    if (hand?.path) return pathRoute(hand.path);
    const median = glyph?.k === 'glyph' && data?.medians[strokes[mine.stroke]];
    return median ? routeOf(median.map(glyphPoint(glyph.at, glyph.size))) : undefined;
  }, [hand?.path, glyph, data, mine.stroke]);
  // 笔画没取到时描不了，改成点一下就往下走
  const tap = step && (step.do === 'light' ? hand?.at : !route && glyph?.k === 'glyph' && data === null
    ? [glyph.at[0] + glyph.size / 2, glyph.at[1] + glyph.size / 2] as Point : undefined);
  const active = !!step && !acted && !paused && !!(route || tap) && scale > 0;

  const stopLanding = () => { cancelAnimationFrame(animation.current); animation.current = 0; };
  const drop = () => { touch.current = undefined; setHeld(false); };
  useLayoutEffect(() => {
    if (!active) { stopLanding(); drop(); }
    return stopLanding;
  }, [active, step?.id]);

  const finish = () => {
    stopLanding();
    drop();
    if (step?.do === 'trace' && state.current.stroke < strokes.length - 1 && data) { set(0, state.current.stroke + 1); return; }
    set(1);
    call.current.onDone?.();
  };
  /** 补到终点，或退回起点 */
  const land = (to: 0 | 1) => {
    const from = state.current.at, started = performance.now();
    const end = () => { animation.current = 0; if (to) finish(); else set(0); };
    if (Math.abs(to - from) < .01 || matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
    const turn = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - started) / 200));
      set(from + (to - from) * (1 - (1 - t) ** 2));
      if (t < 1) animation.current = requestAnimationFrame(turn); else end();
    };
    animation.current = requestAnimationFrame(turn);
  };

  const point = (e: PointerEvent<HTMLElement>): Point => {
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    return [(e.clientX - box.left) / scale, (e.clientY - box.top) / scale];
  };
  const start = (e: PointerEvent<HTMLButtonElement>) => {
    if (!active || tap || !route || touch.current || animation.current || !e.isPrimary || e.button !== 0) return;
    const p = point(e), at = routeAt(route, state.current.at);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成事件没有实际指针 */ }
    // 划着读时字跟着指尖亮，其余手势从手按下的地方算起，不用正好按中起点
    touch.current = { id: e.pointerId, off: step!.do === 'read' ? [0, 0] : [at[0] - p[0], at[1] - p[1]], x: e.clientX, y: e.clientY, gone: 0 };
    setHeld(true);
  };
  const track = (e: PointerEvent<HTMLButtonElement>) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId || !route) return;
    const [x, y] = point(e);
    t.gone += Math.hypot(e.clientX - t.x, e.clientY - t.y);
    t.x = e.clientX; t.y = e.clientY;
    if (t.gone < 6) return;
    const f = routeFollow(route, state.current.at, [x + t.off[0], y + t.off[1]]);
    if (f !== state.current.at) set(f);
    if (step!.do === 'drag' && f > .03) call.current.onMotion?.();
    // 走满了就算做完，不用等松手。只在终点点一下不算划过
    if (f > .985 && t.gone > .25 * route.length * scale) finish();
  };
  const release = (e: PointerEvent<HTMLButtonElement>) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId || !route) return;
    const cancelled = e.type !== 'pointerup', length = route.length * scale, f = state.current.at;
    drop();
    // 描歪了也往下走，只要手真的动过
    const enough = step!.do === 'trace' ? t.gone > Math.max(14, .4 * length) : f >= .85 && t.gone > .25 * length;
    if (!cancelled && enough) land(1);
    else if (step!.do === 'link' || step!.do === 'trace') land(0);
  };

  const area = useMemo(() => {
    if (!step || !(scale > 0)) return;
    const pad = 40 / scale;
    if (tap) { const r = Math.max(46, 44 / scale); return [tap[0] - r, tap[1] - r, tap[0] + r, tap[1] + r]; }
    const box = route ? routeBox(route.points, pad) : undefined;
    const add = (l: number, t: number, w: number, h: number) => {
      if (!box) return;
      box[0] = Math.min(box[0], l); box[1] = Math.min(box[1], t); box[2] = Math.max(box[2], l + w); box[3] = Math.max(box[3], t + h);
    };
    if (hand?.strip) add(...hand.strip);
    if (hand?.grab) add(...hand.grab);
    if (glyph?.k === 'glyph') add(...glyph.at, glyph.size, glyph.size);
    if (word?.k === 'text') {
      const w = word.size * (word.gap ?? 1.08) * [...word.s].length, l = word.align === 'start' ? word.at[0] : word.at[0] - w / 2;
      add(l - pad / 2, word.at[1] - word.size, w + pad, word.size * 1.4);
    }
    return box;
  }, [step, scale, route, tap?.[0], tap?.[1], hand, glyph, word]);

  const scene: Scene = { done, now: step?.id, at: mine.at, stroke: mine.stroke };
  const rest = useMemo(() => route && routeRest(route, mine.at), [route, held ? 0 : mine.at]);
  // 纸条盖着听老师讲，讲完收走
  const strip = step?.do === 'cover' && !told && hand?.strip;
  const shift = strip && route ? [routeAt(route, acted ? 1 : mine.at), routeAt(route, 0)] : undefined;
  return <div ref={ref} className="bk-prose-fit">
    <div className="bk-prose-picture" style={{ width: picture.size[0] * scale, height: picture.size[1] * scale }}>
      <ProseArt picture={picture} scale={scale} scene={scene} parts={parts} hanzi={hanzi} label={label}
        reading={word?.k === 'text' ? word.name : undefined} tracing={glyph?.k === 'glyph' && data ? glyph.name : undefined}>
        {strip && shift && <g transform={`translate(${shift[0][0] - shift[1][0]} ${shift[0][1] - shift[1][1]})`}><Strip box={strip}/></g>}
        {active && !held && !animation.current && (tap ? <>
          <circle cx={tap[0]} cy={tap[1]} r="46" fill={LIT} fillOpacity=".13" stroke={LIT} strokeWidth="5"/>
          <TouchCue gesture="tap" from={tap}/>
        </> : rest && <PathCue key={step.id + '/' + mine.stroke} points={rest} scale={scale}/>)}
      </ProseArt>
      {active && area && <button type="button" className="bk-prose-hand" data-do={step.do} data-tap={!!tap || undefined}
        aria-label={{ read: '划着读', light: '点一下', link: '连起来', cover: '盖住', trace: '跟着描', drag: '拖过去' }[step.do]}
        style={{ left: area[0] * scale, top: area[1] * scale, width: (area[2] - area[0]) * scale, height: (area[3] - area[1]) * scale }}
        // 键盘和读屏软件触发的点按没有路线可走，直接算做完
        onClick={e => { if (tap || e.detail === 0) finish(); }}
        onPointerDown={start} onPointerMove={track} onPointerUp={release} onPointerCancel={release}/>}
    </div>
  </div>;
}
