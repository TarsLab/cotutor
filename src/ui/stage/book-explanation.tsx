/** 原页回放的通用取景、描框、连线和板书。随题图层只接收当前方法已讲到的部分。 */
import { useEffect, useMemo, useState } from 'react';
import { exampleInput, type ViewPlay as Play } from '../../schema/book-view-input.ts';
import { BookView } from './book-view.tsx';
import type { StagePanels } from '../../schema/book-stage.ts';
import type { PageGuide } from './book-page-guides.ts';
import type { BookExplanation, Box } from '../../schema/index.ts';
import { guideLinks } from '../../schema/book-explanation.ts';
type Cue = BookExplanation['methods'][number]['steps'][number];
const lineHeight = 29;

type Method = BookExplanation['methods'][number];
export type ExampleView = { id: string; panels: NonNullable<StagePanels> };
function overlay(g: PageGuide) {
  const stage = g.script.follow?.entries[0]?.stage;
  return stage?.views?.example && stage.panels ? { id: stage.views.example, panels: stage.panels } : undefined;
}

const paperWidth = (s: string) => [...s].reduce((w, c) => w + (c.charCodeAt(0) < 128 ? 12 : 23), 0);
export function guideNotes(g: PageGuide, method: Method, from: number, end: number, view = overlay(g)) {
  const panel = view?.panels[g.script.methods.indexOf(method)]?.[end], { steps } = method;
  const rows: string[][] = [];
  for (const s of steps.slice(from, end + 1)) {
    if (!s.paper) continue;
    const last = rows.at(-1);
    if (last?.length === 1 && paperWidth(last[0]) < 390 && paperWidth(s.paper) < 390) last.push(s.paper);
    else rows.push([s.paper]);
  }
  const paperHeight = rows.length ? rows.length * lineHeight + 1 : 0;
  const demoHeight = panel?.height ?? 0;
  return { view, rows, paperHeight, demoHeight, focus: panel?.focus, height: demoHeight + paperHeight };
}
export function guideFrame(g: PageGuide, paperHeight: number): Box {
  return [g.box[0], g.top + g.box[1] * g.sy, g.box[2], g.top + g.box[3] * g.sy + paperHeight + 1];
}

/** 听描述时应能同时看到所有候选图。给上下的控制条和字幕留空，只在窄屏放大。 */
export function guideFit(g: PageGuide, method: BookExplanation['methods'][number] | undefined): Box | undefined {
  const b = method?.fit && g.script.targets?.[method.fit]?.[0];
  return b ? [b[0], g.top + b[1] * g.sy, b[2], g.top + b[3] * g.sy] : undefined;
}
export function guideFitScale(frame: Box, w: number, h: number) {
  const narrow = w <= 540, margin = narrow ? 176 : 94;
  return Math.min((narrow ? 2 : 1) * w / 1000, Math.max(1, w - 48) / (frame[2] - frame[0]),
    Math.max(h * .48, h - margin * 2) / (frame[3] - frame[1]));
}
/** 末页也要能把指定的取景框滚到窗中央，给多行字幕和底部安全区留空。窗高与框都用场景坐标。 */
export function guideFitBottom(frame: Box, viewHeight: number) {
  return (frame[1] + frame[3] + viewHeight) / 2;
}

/** 一整道例题比窗口高时，跟到本句正在写的空、接上的白纸或指着的图。 */
export function guideFocus(g: PageGuide, cue: Cue | undefined, notes: ReturnType<typeof guideNotes>): Box {
  const whole = guideFrame(g, notes.height);
  if (!cue) return whole;
  if (notes.demoHeight) return [0, g.top + g.box[3] * g.sy, 1000, whole[3]];
  if (cue.paper) return [g.box[0], whole[3] - lineHeight - 12, g.box[2], whole[3]];
  const written = new Set(cue.write?.map(w => w.at));
  const boxes = g.regions.filter(r => written.has(r.id)).map(r => r.box);
  if (!boxes.length) {
    const names = [...(cue.light ?? []), ...(cue.outline ? [cue.outline] : []), ...(cue.jump ? [cue.jump.to] : []), ...(cue.tint ?? [])];
    boxes.push(...names.flatMap(k => g.script.targets?.[k] ?? []));
  }
  for (const key of notes.focus ?? []) {
    const scene = g.script.targets?.[key]?.[0];
    if (scene && boxes.every(b => b[1] < scene[3])) boxes.push(scene);
  }
  if (!boxes.length) return whole;
  return [Math.min(...boxes.map(b => b[0])), g.top + Math.min(...boxes.map(b => b[1])) * g.sy,
    Math.max(...boxes.map(b => b[2])), g.top + Math.max(...boxes.map(b => b[3])) * g.sy];
}

function ease(fraction: number) {
  const t = Math.min(1, Math.max(0, fraction));
  return t * t * (3 - 2 * t);
}

/** 作业例题跟父页的语音走，暂停、重播都由同一帧还原。上句已有的保留，新框按讲稿顺序画。 */
function reveal<T>(items: T[], previous: T[], fraction?: number) {
  if (fraction === undefined) return (_item: T) => 1;
  const old = new Set(previous), added = items.filter(item => !old.has(item));
  const progress = fraction * added.length / .72;
  return (item: T) => old.has(item) ? 1 : ease(progress - added.indexOf(item));
}

/** 放到哪种讲法的哪一步。时间由例题、审稿页的声音或无声字幕钟给出，fraction 是本步的进度。 */
function Drawing({ guide, play, step, example, id, ready, fail }: {
  guide: PageGuide; play: Play; step: number; example: boolean; id: string; ready?(): void; fail?(): void;
}) {
  const { methods } = guide.script;
  const method = methods.find(m => m.id === play.method)!;
  const textureId = method.steps[step]?.grid?.id;
  const [detail, setDetail] = useState<{ key: string; image: string }>();
  useEffect(() => {
    if (!textureId) return;
    let live = true;
    void guide.detail(textureId).then(image => { if (live && image) setDetail({ key: textureId, image }); });
    return () => { live = false; };
  }, [guide, textureId]);
  const paper = guide.paper;
  const page = useMemo(() => paper?.toDataURL(), [paper]);
  const texture = textureId && (detail?.key === textureId ? detail.image : guide.images[textureId]);
  return <BookView id={id} slot="example" start={0} samples={{ page, texture }} onState={ready} onFailure={fail}
    data={exampleInput(guide, play, step, example, !!texture)}/>;
}

export function BookExplanationLayer({ guide, play, step, notes, example = false, ready, fail }: {
  guide: PageGuide; play: Play; step: number; notes: ReturnType<typeof guideNotes>;
  example?: boolean; ready?(): void; fail?(): void;
}) {
  const method = guide.script.methods.find(m => m.id === play.method);
  const cue = method?.steps[step];
  if (!method || !cue) return null;
  const shown = method.steps.slice(play.from, step + 1), writes = new Map<string, string>();
  for (const s of shown) for (const w of s.write ?? []) writes.set(w.at, w.text);
  const paperTop = guide.box[3] * guide.sy + 1 + notes.demoHeight;
  const boxes = (keys?: string[]) => keys?.flatMap(k => guide.script.targets?.[k] ?? []) ?? [];
  const lights = boxes(cue.light), light = reveal(lights, boxes(shown.at(-2)?.light), example ? play.fraction : undefined);
  return <g className="bk-guide" transform={`translate(0 ${guide.top})`} pointerEvents="none" data-zone={guide.id} data-method={method.id} data-step={step} data-from={play.from} data-fraction={play.fraction}>
    {guideLinks(method.steps, play.from, step, play.clip)?.map(([from, to]) => {
      const a = guide.script.targets![from][0], b = guide.script.targets![to][0];
      const start = [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2], end = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      const dx = end[0] - start[0], dy = end[1] - start[1];
      // 两端停在框边，字和算式保持清楚。
      const edge = (box: Box) => 1 / Math.max(1, 2 * Math.abs(dx) / (box[2] - box[0]), 2 * Math.abs(dy) / (box[3] - box[1]));
      const sa = edge(a), sb = edge(b);
      return <line className="bk-guide-link" key={from + '.' + to} x1={start[0] + dx * sa} y1={(start[1] + dy * sa) * guide.sy}
        x2={end[0] - dx * sb} y2={(end[1] - dy * sb) * guide.sy} stroke="#a44a23" strokeWidth="2.8" strokeLinecap="round" />;
    })}
    {notes.view ? <Drawing guide={guide} play={play} step={step} example={example} id={notes.view.id} ready={ready} fail={fail}/> : <>
    {lights.map((b, i) => {
      const width = b[2] - b[0], height = (b[3] - b[1]) * guide.sy, length = 2 * (width + height), t = light(b);
      return <rect className="bk-guide-light" key={i} x={b[0]} y={b[1] * guide.sy} width={width} height={height}
        fill="#ffc04d" fillOpacity={.24 * t} stroke="#c56a22" strokeWidth="2" rx="2"
        strokeDasharray={t < 1 ? `${length * t} ${length}` : undefined} />;
    })}
    {cue.outline && guide.script.targets?.[cue.outline]?.map(([l, t, r, b], i) =>
      <rect className="bk-guide-outline" key={i} x={l - 3} y={t * guide.sy - 3} width={r - l + 6} height={(b - t) * guide.sy + 6}
        fill="none" stroke="#c56a22" strokeWidth="4" rx="4" />)}
    {[...writes].map(([at, text]) => {
      const region = guide.regions.find(r => r.id === at);
      if (!region) return null;
      const b = region.box, h = (b[3] - b[1]) * guide.sy;
      const size = Math.min(h * .86, (b[2] - b[0]) * 1.4 / [...text].length);
      return <text key={at} data-region={at} x={(b[0] + b[2]) / 2} y={b[1] * guide.sy + h * .78}
        fill="#a44a23" fontSize={size} textAnchor="middle">{text}</text>;
    })}
    </>}
    {notes.rows.length > 0 && <g className="bk-guide-paper">
      <rect x={0} y={paperTop} width={1000} height={notes.paperHeight} fill="white" />
      {notes.rows.flatMap((row, i) => row.map((text, j) => <text key={i + '-' + j} x={Math.max(24, Math.min(guide.box[0] + 32, 976 - (row.length - 1) * 405 - paperWidth(row.at(-1)!))) + j * 405} y={paperTop + 22 + i * lineHeight}
        fill="#8c4020" fontSize={23}>{text}</text>))}
    </g>}
  </g>;
}
