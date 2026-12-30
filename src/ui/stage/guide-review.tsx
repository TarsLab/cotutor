/** 讲稿预览：制作端审稿（textbook-zone guide-review）和家长「试听讲稿」共用一个页面，两种身份。
 *  左栏按印刷页列题，中间原页 + 播放条 + 时间轴，右栏是整种讲法的剧本。原页示范层、取景和整条配音都照孩子端：
 *  画面用舞台的 BookExplanationLayer、guideFrame、guideFocus，家长端的配音和孩子端同一条合成（GET /api/parent/books/guide-read）。
 *  只有制作端审稿能对照老师备课和小问绑定，按孩子可选的观察、提示、示范片段单独复核停点。
 *  家长看不到备课、体检、意见、对照上版和全部标注。设备框只用来看：不接通话、不写记录、不算话题。
 *  「已核」「意见」存在本机浏览器，按提案提交号分开；提交审核经 textbook-zone 的 POST /review 用本机 gh 交成 PR 评审。 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { bookSheets, type BookSheet } from '../../chalk/kit/book.ts';
import { guideHit } from '../../chalk/kit/book-guide.ts';
import { interactionReview } from '../../chalk/kit/guide-interaction.ts';
import {
  askedThenAnswered,
  clock,
  estimateTimes,
  methodChecks,
  SAY_RATE,
  pendingSteps,
  prepChanged,
  practiceChanged,
  practiceCovers,
  questionChecks,
  sayDiff,
  scriptCheckCount,
  shortLabel,
  stepChange,
  stepWords,
  type GuideMethod,
  type GuideStep,
} from '../../chalk/kit/guide-script.ts';
import { guidePracticeRows, walkZones, type Box, type Zone, type ZonePage } from '../../schema/index.ts';
import { BookResources } from './book-resources.tsx';
import { BookExplanationLayer, guideFit, guideFitBottom, guideFitScale, guideFocus, guideFrame, guideNotes } from './book-explanation.tsx';
import { pageGuides } from './book-page-guides.ts';
import { GuidePlayer, stepAt, type Segment, type Track } from './guide-player.ts';
import { ClipButtons, CoachingPanel, InteractionPanel, PrepPanel, clipsAt, clipLabel, useReviewLocation, type Clip } from './guide-review-parts.tsx';
import { openPdf } from './pdf.ts';
import './guide-review.css';
import './guide-review-parts.css';

type ReviewPage = ZonePage & { printed: number | null };
interface Review {
  title: string;
  pdf: string;
  pages: ReviewPage[];
  previous?: ReviewPage[];
  revision?: number;
  previousRevision?: number;
  commit?: string;
  base?: string;
  number?: number;
  pr?: string;
  status?: string;
  unit?: string;
  units?: { id: string; title: string }[];
  family?: boolean;
  version?: string;
  generation?: string;
  file?: string;
  lesson?: string;
}
type Version = 'now' | 'before';
type Device = 'ipad-l' | 'ipad-p' | 'phone';
const DEVICES: Record<Device, { name: string; w: number; h: number }> = {
  'ipad-l': { name: 'iPad 横', w: 1180, h: 820 },
  'ipad-p': { name: 'iPad 竖', w: 820, h: 1180 },
  phone: { name: '手机', w: 390, h: 844 },
};
/** 和孩子端读得快慢的档位一样 */
const RATES = [1.25, 1, 0.75, 0.5];
/** 孩子端取景时页顶留的边（book.tsx 的 LOOK_TOP_PX） */
const LOOK_TOP = 64;
interface Spot {
  step: number;
  from: number;
  fraction: number;
  version: Version;
  ms?: number;
  /** 调速、暂停再放时仍要按这个小问取画面、到约定的步停下。 */
  clip?: Clip;
  /** 放到了这次试听的最后 */
  ended?: boolean;
}
interface Note {
  page: number;
  zone: string;
  method: string;
  step: number;
  text: string;
}

/** 能播放、能跟学或只给老师备了课，都算有稿 */
const written = (z: Zone) => !!(z.explanation || z.prose || z.teacher?.cues?.length);
function questionsOf(page?: ZonePage) {
  const items: Zone[] = [];
  if (page)
    walkZones(page.zones, (z) => {
      if (written(z) || z.kind === 'problem') items.push(z);
    });
  return items;
}
function zoneIn(page: ZonePage | undefined, id: string) {
  let found: Zone | undefined;
  if (page)
    walkZones(page.zones, (z) => {
      if (z.id === id) found = z;
    });
  return found;
}
const pageName = (p: ReviewPage) => (p.printed == null ? 'PDF 第 ' + p.page + ' 张' : '第 ' + p.printed + ' 页');
const stepKey = (zone: string, method: string, step: number) => zone + '|' + method + '|' + step;
const seconds = (ms: number) => Math.max(1, Math.round(ms / 1000)) + ' 秒';

/* ---------- 原页 ---------- */
interface Paper {
  image: HTMLCanvasElement;
  height: number;
  sheet: BookSheet & { h: number };
  words: { x: number; y: number; end: number; text: string }[];
}
const papers = new Map<number, Promise<Paper>>();
function loadPaper(doc: PDFDocumentProxy, n: number) {
  let job = papers.get(n);
  if (!job) {
    job = (async () => {
      const pg = await doc.getPage(n);
      const base = pg.getViewport({ scale: 1 });
      const sheet = { ...bookSheets([{ n, w: base.width, h: base.height }])[0], h: base.height };
      const image = document.createElement('canvas');
      const vp = pg.getViewport({ scale: sheet.s * Math.min(2, window.devicePixelRatio || 1) });
      image.width = Math.ceil(vp.width);
      image.height = Math.ceil(vp.height);
      await pg.render({ canvas: image, viewport: vp, annotationMode: 0 }).promise;
      const text = await pg.getTextContent().catch(() => null);
      const words = (text?.items ?? []).flatMap((it) =>
        'str' in it && it.str.trim()
          ? [{ x: (it.transform[4] / base.width) * 1000, end: ((it.transform[4] + it.width) / base.width) * 1000, y: ((base.height - it.transform[5]) / base.height) * 1000, text: it.str }]
          : []
      );
      return { image, height: sheet.height, sheet, words };
    })();
    papers.set(n, job);
    job.catch(() => papers.delete(n));
  }
  return job;
}
function usePaper(doc: PDFDocumentProxy, n: number) {
  const [paper, setPaper] = useState<{ n: number; paper: Paper }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    loadPaper(doc, n).then(
      (p) => live && setPaper({ n, paper: p }),
      () => live && setFailed(true)
    );
    return () => {
      live = false;
    };
  }, [doc, n]);
  return { paper: paper?.n === n ? paper.paper : undefined, failed };
}
/** 原题字：PDF 文字层里落在题区里的字，按行排。 */
function questionText(paper: Paper | undefined, box: Box | undefined) {
  if (!paper || !box) return '';
  const inside = paper.words.filter((w) => w.x >= box[0] - 4 && w.x <= box[2] && w.y >= box[1] && w.y <= box[3] + 8);
  inside.sort((a, b) => (Math.abs(a.y - b.y) < 6 ? a.x - b.x : a.y - b.y));
  let out = '',
    lastY = -1,
    lastEnd = 0;
  for (const w of inside) {
    if (lastY >= 0 && Math.abs(w.y - lastY) >= 6) out += '\n';
    else if (lastY >= 0 && w.x - lastEnd > 8) out += ' ';
    out += w.text;
    lastY = w.y;
    lastEnd = w.end;
  }
  return out.replace(/[ \t]+/g, ' ').trim();
}
function Sheet({ image }: { image: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = image.width;
    c.height = image.height;
    c.getContext('2d')?.drawImage(image, 0, 0);
  }, [image]);
  return <canvas ref={ref} className="sheet" />;
}
type Guides = ReturnType<typeof pageGuides>;
function useGuides(doc: PDFDocumentProxy, paper: Paper | undefined, page: ZonePage | undefined) {
  return useMemo(
    () => (paper && page ? pageGuides([page], [paper.sheet], new Map([[page.page, paper.image]]), doc) : []),
    [doc, paper, page]
  );
}

function PageView(props: {
  paper: Paper;
  guides: Guides;
  page: ReviewPage;
  zone?: Zone;
  method?: GuideMethod;
  spot: Spot;
  annotate?: Map<string, string>;
  onTap?(x: number, y: number): void;
}) {
  const { paper, guides, zone, method, spot } = props;
  const guide = guides.find((g) => g.id === zone?.id);
  const step = method ? Math.min(spot.step, method.steps.length - 1) : 0;
  const cue = method?.steps[step];
  const sy = paper.height / 1000;
  const covers = zone && method ? practiceCovers(zone, method, spot.clip) : [];
  const edges = spot.clip && spot.clip.kind !== 'part'
    ? covers.map(([a, b]) => a === zone?.box[1] ? b : a)
    : [zone?.explanation?.practiceBottom];
  return (
    <div className="page">
      <Sheet image={paper.image} />
      <svg
        viewBox={'0 0 1000 ' + paper.height}
        onClick={
          props.onTap &&
          ((e) => {
            const b = e.currentTarget.getBoundingClientRect();
            props.onTap!(((e.clientX - b.left) * 1000) / b.width, ((e.clientY - b.top) * paper.height) / b.height);
          })
        }
      >
        {covers.map(([a, b]) => (
          <rect key={a} className="practice-cover" y={a * sy} width={1000} height={(b - a) * sy} fill="#fffcf4" />
        ))}
        {zone && <rect className="zone-frame" x={zone.box[0]} y={zone.box[1] * sy} width={zone.box[2] - zone.box[0]} height={(zone.box[3] - zone.box[1]) * sy} fill="none" />}
        {props.annotate && edges.map(y => y !== undefined && (
          <line key={y} x1={0} x2={1000} y1={y * sy} y2={y * sy} stroke="#1f6b5c" strokeWidth={2} strokeDasharray="8 4" />
        ))}
        {props.annotate &&
          questionsOf(props.page).map((z) => (
            <g key={z.id} className={'ann ' + (props.annotate!.get(z.id) ?? '')}>
              <rect x={z.box[0]} y={z.box[1] * sy} width={z.box[2] - z.box[0]} height={(z.box[3] - z.box[1]) * sy} />
              <text x={z.box[0] + 4} y={z.box[1] * sy + 14}>
                {z.id}
              </text>
            </g>
          ))}
        {props.annotate && guide && (
          <g className="ann-targets">
            {Object.entries(guide.script.targets ?? {}).flatMap(([name, boxes]) =>
              boxes.map((b, i) => (
                <g key={name + i}>
                  <rect x={b[0]} y={b[1] * sy} width={b[2] - b[0]} height={(b[3] - b[1]) * sy} />
                  {i === 0 && (
                    <text x={b[0] + 2} y={b[1] * sy - 3}>
                      {name}
                    </text>
                  )}
                </g>
              ))
            )}
            {guide.regions.map((r) => (
              <rect key={r.id} className="ann-region" x={r.box[0]} y={r.box[1] * sy} width={r.box[2] - r.box[0]} height={(r.box[3] - r.box[1]) * sy} />
            ))}
          </g>
        )}
        {guide && method && cue && (
          <BookExplanationLayer
            guide={guide}
            step={step}
            play={{ id: guide.id, method: method.id, from: Math.min(spot.from, step), fraction: spot.fraction, clip: spot.clip?.kind }}
            notes={guideNotes(guide, method, Math.min(spot.from, step), step)}
          />
        )}
      </svg>
    </div>
  );
}

/* ---------- 设备框 ---------- */
interface Shot {
  k: number;
  x0: number;
  y0: number;
}
/** 照孩子端取景：页宽铺满；窄屏（≤540）讲到方格时放大两倍对准方格；整题放得下就居中，放不下跟着这一步。 */
function deviceShot(kind: Device, guide: Guides[number] | undefined, method: GuideMethod | undefined, spot: Spot, height: number): Shot {
  const d = DEVICES[kind];
  let k = d.w / 1000;
  if (!guide || !method) return { k, x0: 0, y0: 0 };
  const step = Math.min(spot.step, method.steps.length - 1),
    cue = method.steps[step];
  const notes = guideNotes(guide, method, Math.min(spot.from, step), step);
  const grid = cue?.grid && guide.script.grids?.[cue.grid.id];
  let frame: Box;
  const fit = guideFit(guide, method);
  // 下方追问没有高亮时，按整道例题取景会让横屏停在遮住的上半页。
  const rows = spot.clip && spot.clip.kind !== 'part' && guidePracticeRows(guide.script, method, spot.clip.from);
  if (rows) {
    frame = [guide.box[0], guide.top + rows[0] * guide.sy, guide.box[2], guide.top + rows[1] * guide.sy];
  } else if (fit) {
    frame = fit;
    k = guideFitScale(frame, d.w, d.h);
  } else if (d.w <= 540 && grid) {
    k *= 2;
    frame = [grid.box[0], guide.top + grid.box[1] * guide.sy, grid.box[2], guide.top + grid.box[3] * guide.sy + 42];
  } else {
    const whole = guideFrame(guide, notes.height);
    frame = whole[3] - whole[1] > d.h / k - (2 * LOOK_TOP) / k ? guideFocus(guide, cue, notes) : whole;
  }
  const vw = d.w / k,
    vh = d.h / k;
  const fits = frame[3] - frame[1] <= vh - (2 * LOOK_TOP) / k;
  const cx = (frame[0] + frame[2]) / 2,
    cy = fits ? (frame[1] + frame[3]) / 2 : frame[1] - LOOK_TOP / k + vh / 2;
  const x0 = vw >= 1000 ? (1000 - vw) / 2 : Math.max(0, Math.min(1000 - vw, cx - vw / 2));
  const bottom = fit && !rows ? Math.max(height + 200, guideFitBottom(fit, vh)) : height + 200;
  const y0 = Math.max(Math.min(0, height - vh), Math.min(Math.max(0, bottom - vh), cy - vh / 2));
  return { k, x0, y0 };
}
/** 孩子端字幕条（kid-page.ts 的 #cv-cap）的位置和大小，按字数估。 */
function captionRect(kind: Device, text: string) {
  const d = DEVICES[kind],
    narrow = d.w <= 540;
  const font = narrow ? 18 : 20,
    padX = narrow ? 14 : 22,
    padY = narrow ? 9 : 12;
  const maxW = narrow ? d.w - 28 : Math.min(720, d.w - 200);
  const textW = [...text].length * font;
  const lines = Math.max(1, Math.ceil(textW / (maxW - 2 * padX)));
  const w = Math.min(maxW, textW + 2 * padX),
    h = lines * font * 1.45 + 2 * padY;
  const bottom = narrow ? 64 : 20;
  return { x: (d.w - w) / 2, y: d.h - bottom - h, w, h, font, padX, padY, maxW };
}
/** 这一步亮的、写的、指的地方 */
function litBoxes(guide: Guides[number], cue: GuideStep): Box[] {
  const names = [...(cue.light ?? []), ...(cue.outline ? [cue.outline] : []), ...(cue.tint ?? []), ...(cue.jump ? [cue.jump.to] : [])];
  const boxes = names.flatMap((n) => guide.script.targets?.[n] ?? []);
  const written = new Set(cue.write?.map((w) => w.at));
  boxes.push(...guide.regions.filter((r) => written.has(r.id)).map((r) => r.box));
  const grid = cue.grid && guide.script.grids?.[cue.grid.id];
  if (grid && (cue.grid?.lit?.length || cue.grid?.moves?.length || cue.grid?.cut)) boxes.push(grid.box);
  return boxes;
}
/** 字幕挡住这一步亮的框 */
function captionCovers(kind: Device, guide: Guides[number] | undefined, method: GuideMethod, step: number, height: number) {
  if (!guide) return false;
  const cue = method.steps[step];
  const shot = deviceShot(kind, guide, method, { step, from: 0, fraction: 1, version: 'now' }, height);
  const cap = captionRect(kind, cue.caption ?? cue.say);
  return litBoxes(guide, cue).some((b) => {
    const x1 = (b[0] - shot.x0) * shot.k,
      x2 = (b[2] - shot.x0) * shot.k;
    const y1 = (guide.top + b[1] * guide.sy - shot.y0) * shot.k,
      y2 = (guide.top + b[3] * guide.sy - shot.y0) * shot.k;
    return x1 < cap.x + cap.w && x2 > cap.x && y1 < cap.y + cap.h && y2 > cap.y;
  });
}
function DeviceFrame(props: {
  kind: Device;
  width: number;
  paper: Paper;
  guides: Guides;
  page: ReviewPage;
  zone?: Zone;
  method?: GuideMethod;
  spot: Spot;
  title: string;
}) {
  const d = DEVICES[props.kind];
  const scale = Math.min(1, props.width / d.w);
  const guide = props.guides.find((g) => g.id === props.zone?.id);
  const shot = deviceShot(props.kind, guide, props.method, props.spot, props.paper.height);
  const cue = props.method?.steps[Math.min(props.spot.step, props.method.steps.length - 1)];
  const text = cue ? (cue.caption ?? cue.say) : '';
  const cap = captionRect(props.kind, text);
  return (
    <figure className="device" style={{ width: d.w * scale, height: d.h * scale }}>
      <div className={'screen' + (d.w <= 540 ? ' narrow' : '')} style={{ width: d.w, height: d.h, transform: 'scale(' + scale + ')' }}>
        <div className="cam" style={{ transform: 'scale(' + shot.k + ') translate(' + -shot.x0 + 'px,' + -shot.y0 + 'px)' }}>
          <PageView paper={props.paper} guides={props.guides} page={props.page} zone={props.zone} method={props.method} spot={props.spot} />
        </div>
        <div className="kid-top">
          <span className="kid-back">‹ {props.title}</span>
          <span className="kid-chip">目录</span>
        </div>
        {text && (
          <div className="kid-cap" style={{ left: cap.x, top: cap.y, maxWidth: cap.maxW, fontSize: cap.font, padding: cap.padY + 'px ' + cap.padX + 'px' }}>
            {text}
          </div>
        )}
      </div>
      <figcaption>
        {d.name} {d.w}×{d.h}
      </figcaption>
    </figure>
  );
}

/* ---------- 时间轴 ---------- */
function Timeline(props: { track: Track; steps: readonly GuideStep[]; asked: boolean[]; spot: Spot; onSeek(ms: number): void }) {
  const { track } = props;
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef(false);
  const seek = (x: number) => {
    const b = ref.current!.getBoundingClientRect();
    props.onSeek(Math.max(0, Math.min(1, (x - b.left) / b.width)) * track.end);
  };
  const here = props.spot.ms ?? track.times[props.spot.step] + props.spot.fraction * ((track.times[props.spot.step + 1] ?? track.end) - track.times[props.spot.step]);
  return (
    <div
      className={props.steps.length > 32 ? 'timeline dense' : 'timeline'}
      ref={ref}
      role="slider"
      aria-label="时间轴"
      aria-valuemin={0}
      aria-valuemax={Math.round(track.end / 1000)}
      aria-valuenow={Math.round(here / 1000)}
      onPointerDown={(e) => {
        drag.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        seek(e.clientX);
      }}
      onPointerMove={(e) => drag.current && seek(e.clientX)}
      onPointerUp={() => (drag.current = false)}
    >
      {props.steps.map((_, i) => {
        const len = (track.times[i + 1] ?? track.end) - track.times[i];
        return (
          <span key={i} className={'seg' + (i === props.spot.step ? ' cur' : '') + (i < props.spot.step ? ' past' : '')} style={{ flexGrow: Math.max(1, len) }}>
            {props.asked[i] && <i title="问了孩子，下一句马上接上">？</i>}
          </span>
        );
      })}
      <b className="head" style={{ left: (100 * here) / Math.max(1, track.end) + '%' }} />
    </div>
  );
}

function Diff({ before, after }: { before: string; after: string }) {
  return (
    <>
      {sayDiff(before, after).map((p, i) =>
        p.op === '=' ? <span key={i}>{p.text}</span> : p.op === '+' ? <ins key={i}>{p.text}</ins> : <del key={i}>{p.text}</del>
      )}
    </>
  );
}
const phrase = (s: GuideStep | undefined, zone: Zone | undefined) => (s ? stepWords(s, zone?.explanation?.grids).join('；') || '无动作' : '无');

/* ---------- 页面 ---------- */
function App({ model, doc, draft }: { model: Review; doc: PDFDocumentProxy; draft?: string }) {
  const family = !!model.family;
  const q0 = useMemo(() => new URLSearchParams(location.search), []);
  const [pageNo, setPageNo] = useState(() => {
    const n = Number(q0.get('page'));
    return model.pages.some((p) => p.page === n) ? n : (model.pages.find((p) => questionsOf(p).some((z) => z.explanation || z.prose)) ?? model.pages[0]).page;
  });
  const [zoneId, setZoneId] = useState(() => q0.get('zone') ?? '');
  const [methodId, setMethodId] = useState(() => q0.get('method') ?? '');
  const [spot, setSpot] = useState<Spot>(() => {
    const n = Number(q0.get('step'));
    return { step: Number.isSafeInteger(n) && n > 0 ? n - 1 : 0, from: 0, fraction: 1, version: 'now' };
  });
  const [playing, setPlaying] = useState<Version | null>(null);
  const [rate, setRate] = useState(1);
  const [status, setStatus] = useState('');
  const [annotate, setAnnotate] = useState(false);
  const [device, setDevice] = useState<Device | 'both' | null>(null);
  const [compare, setCompare] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [composer, setComposer] = useState<{ step: number; text: string } | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [exact, setExact] = useState<Record<string, Track | 'none'>>({});
  const store = 'guide-review:' + (model.commit ?? model.file ?? model.title) + ':' + (model.unit ?? '');
  const checkStore = store + ':checked';
  const [checked, setChecked] = useState<Set<string>>(() => {
    const saved = JSON.parse(localStorage.getItem(checkStore) ?? 'null');
    return new Set(draft && saved?.draft === draft ? saved.items : []);
  });
  const [notes, setNotes] = useState<Note[]>(() => JSON.parse(localStorage.getItem(store + ':notes') ?? '[]'));
  useEffect(() => {
    if (draft) localStorage.setItem(checkStore, JSON.stringify({ draft, items: [...checked] }));
  }, [checked, checkStore, draft]);
  useEffect(() => localStorage.setItem(store + ':notes', JSON.stringify(notes)), [notes, store]);
  const player = useRef<GuidePlayer | null>(null);
  player.current ??= new GuidePlayer({
    end: () => {
      setPlaying(null);
      setSpot((p) => ({ ...p, version: 'now', fraction: 1, ended: true }));
    },
    status: setStatus,
  });
  const centerRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = centerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(240, el.clientWidth - 32)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /** 家长端点了题但配音的时刻还没取到：取到再放（声音已在手势里解锁） */
  const [autoplay, setAutoplay] = useState<{ key: string; from: number; clip?: Clip } | null>(null);
  useEffect(() => () => player.current?.stop(), []);

  const page = model.pages.find((p) => p.page === pageNo)!;
  const qs = questionsOf(page);
  const zone = qs.find((z) => z.id === zoneId) ?? qs.find((z) => z.explanation || z.prose) ?? qs[0];
  const methods = zone?.explanation?.methods ?? [];
  const method = methods.find((m) => m.id === methodId) ?? methods[0];
  const prevPage = model.previous?.find((p) => p.page === pageNo);
  const prevZone = zone && zoneIn(prevPage, zone.id);
  const prevMethod = method && prevZone?.explanation?.methods.find((m) => m.id === method.id);
  const step = method ? Math.min(spot.step, method.steps.length - 1) : 0;
  const cue = method?.steps[step];
  const { paper, failed } = usePaper(doc, pageNo);
  const guides = useGuides(doc, paper, page);
  const prevGuides = useGuides(doc, paper, prevPage);
  const reviewing = !family;
  const comparing = reviewing && compare && !!model.previous;

  // 地址跟着走，复制出去能回到同一步
  const reviewSearch = useMemo(() => {
    const q = new URLSearchParams(location.search);
    q.set('page', String(pageNo));
    if (zone) q.set('zone', zone.id);
    else q.delete('zone');
    if (method) q.set('method', method.id);
    else q.delete('method');
    q.set('step', String(step + 1));
    return '?' + q;
  }, [pageNo, zone, method, step]);
  useReviewLocation(reviewSearch);

  // 家长端：取这种讲法整条配音的每一步时刻
  const trackKey = method && zone ? zone.id + '|' + method.id : '';
  const audioFor = (z?: Zone, m?: GuideMethod) =>
    family && model.file && model.lesson && z && m ? new URLSearchParams({
      file: model.file, lesson: model.lesson, zone: z.id, method: m.id, ...(model.version && { version: model.version }),
    }) : null;
  const recorded = family && !!zone?.explanation?.audio;
  const audioQuery = audioFor(zone, method);
  useEffect(() => {
    if (!audioQuery || exact[trackKey]) return;
    let live = true;
    fetch('/api/parent/books/guide-read?' + audioQuery)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(
        (j: { times: number[]; end: number }) =>
          live &&
          setExact((x) => ({
            ...x,
            [trackKey]: { times: j.times, end: j.end, exact: true, recorded, src: '/api/parent/books/guide-read?' + audioQuery + '&audio=1' },
          })),
        () => live && setExact((x) => ({ ...x, [trackKey]: 'none' }))
      );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackKey, family]);
  const got = exact[trackKey];
  const track: Track | null = method ? (got && got !== 'none' ? got : { ...estimateTimes(method.steps), exact: false, recorded }) : null;
  const prevTrack: Track | null = prevMethod ? { ...estimateTimes(prevMethod.steps), exact: false } : null;
  const about = track && !track.exact ? '约' : '';

  // 体检、待复核、目录颜色
  const pending = useMemo(() => {
    const out = new Map<string, { steps: Map<string, number[]>; interactions: ReturnType<typeof interactionReview> }>();
    if (!model.previous) return out;
    for (const p of model.pages)
      for (const z of questionsOf(p)) {
        if (!z.explanation && !z.prose) continue;
        const was = zoneIn(model.previous.find((o) => o.page === p.page), z.id);
        const steps = pendingSteps(was, z);
        const interactions = interactionReview(z, was).filter(r => r.changed);
        if (steps.size || interactions.length) out.set(z.id, { steps, interactions });
      }
    return out;
  }, [model]);
  const waiting = (id: string) => {
    const changes = pending.get(id)!;
    let n = changes.interactions.filter(r => !checked.has(r.key)).length;
    for (const [m, steps] of changes.steps) for (const s of steps) if (!checked.has(stepKey(id, m, s))) n++;
    return n;
  };
  const totalWaiting = [...pending.keys()].reduce((n, id) => n + waiting(id), 0);
  const stateOf = (z: Zone) =>
    !(family ? z.explanation : written(z)) ? 'missing' : reviewing && pending.has(z.id) ? 'changed' : reviewing && z.explanation && scriptCheckCount(z.explanation) ? 'warn' : 'ok';
  const all = model.pages.flatMap(questionsOf);
  const covered = all.filter(written).length;
  const checks = method && track ? methodChecks(method, track.end) : null;
  const asked = method ? askedThenAnswered(method.steps) : [];
  const deviceKinds: Device[] = device === 'both' ? ['ipad-l', 'phone'] : device ? [device] : [];
  const guide = guides.find((g) => g.id === zone?.id);
  const covers = (s: number) =>
    reviewing && method && paper ? deviceKinds.filter((k) => captionCovers(k, guide, method, s, paper.height)).map((k) => DEVICES[k].name) : [];

  function select(n: number, id: string, m = '', s = 0) {
    player.current?.stop();
    setAutoplay(null);
    setPlaying(null);
    setStatus('');
    setComposer(null);
    setPageNo(n);
    setZoneId(id);
    setMethodId(m);
    setSpot({ step: s, from: 0, fraction: 1, version: 'now' });
  }
  function park(s: number) {
    player.current?.stop();
    setAutoplay(null);
    setPlaying(null);
    setSpot({ step: s, from: 0, fraction: 1, version: 'now' });
  }
  function segment(v: Version, z: string, m: GuideMethod, t: Track, from: number, to: number, at?: number, clip?: Clip): Segment {
    return {
      steps: m.steps,
      track: t,
      from,
      to,
      at,
      onStep: (s, fraction, ms) => setSpot({ step: s, from: clip?.from ?? from, clip, fraction, version: v, ms }),
      onDone: (s) => {
        if (v === 'now') setChecked((c) => (c.has(stepKey(z, m.id, s)) ? c : new Set(c).add(stepKey(z, m.id, s))));
        if (clip && s === to - 1) setSpot({ step: s, from: clip.from, clip, fraction: 1, version: v, ms: t.times[to] ?? t.end });
      },
    };
  }
  /** 普通试听到讲法末尾。审稿人点片段时，朗读、画面和已核范围都止于这个停点。 */
  function playFrom(s: number, at?: number, z = zone, m = method, clip?: Clip) {
    if (!z || !m) return;
    const key = z.id + '|' + m.id,
      have = exact[key];
    setStatus('');
    if (family && audioFor(z, m) && have === undefined) {
      player.current!.unlock();
      setAutoplay({ key, from: s, clip });
      setPlaying('now');
      setSpot({ step: s, from: s, fraction: 0, version: 'now' });
      return;
    }
    const t = have && have !== 'none' ? have : { ...estimateTimes(m.steps), exact: false, recorded: family && !!z.explanation?.audio };
    setPlaying('now');
    setSpot({ step: s, from: clip?.from ?? s, clip, fraction: 0, version: 'now', ms: at ?? t.times[s] });
    player.current!.setRate(rate);
    player.current!.play([segment('now', z.id, m, t, s, clip?.to ?? m.steps.length, at, clip)]);
  }
  useEffect(() => {
    if (!autoplay || exact[autoplay.key] === undefined || autoplay.key !== trackKey) return;
    setAutoplay(null);
    playFrom(autoplay.from, undefined, zone, method, autoplay.clip);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, exact, trackKey]);
  function playStep(which: Version[]) {
    const queue = which.flatMap((v) => {
      const m = v === 'now' ? method : prevMethod,
        t = v === 'now' ? track : prevTrack;
      return zone && m && t && step < m.steps.length ? [segment(v, zone.id, m, t, step, step + 1)] : [];
    });
    if (!queue.length) return;
    setPlaying(which[0]);
    player.current!.setRate(rate);
    player.current!.play(queue);
  }
  function toggle() {
    if (playing) {
      player.current!.stop();
      setAutoplay(null);
      setPlaying(null);
      setSpot((p) => ({ ...p, version: 'now' }));
      return;
    }
    if (!method || !track) return;
    // 上一遍放完了就从头放；暂停在半句就从那一刻接着放
    if (spot.ended) playFrom(spot.clip?.from ?? 0, undefined, zone, method, spot.clip);
    else playFrom(step, track.exact && spot.fraction < 1 ? spot.ms : undefined, zone, method, spot.clip);
  }
  function seek(ms: number) {
    if (!method || !track) return;
    const s = stepAt(track, ms);
    // 拖出片段时只定位，不能从提示越过停点继续念答案。
    if (spot.clip && (s < spot.clip.from || s >= spot.clip.to)) return park(s);
    if (playing) playFrom(s, track.exact ? ms : undefined, zone, method, spot.clip);
    else setSpot({ step: s, from: spot.clip?.from ?? 0, clip: spot.clip, fraction: 1, version: 'now' });
  }
  function tap(x: number, y: number) {
    const hit = guideHit(guides, x, y);
    const z = hit && zoneIn(page, hit.id);
    const m = hit && z?.explanation?.methods.find((mm) => mm.id === hit.method);
    if (hit && z && m) {
      select(pageNo, hit.id, hit.method, hit.start);
      playFrom(hit.start, undefined, z, m, reviewing ? clipsAt(m, hit.start).find(c => c.kind === 'part') : undefined);
      return;
    }
    const yp = (y * 1000) / paper!.height;
    const under = qs.filter((q) => x >= q.box[0] && x <= q.box[2] && yp >= q.box[1] && yp <= q.box[3]);
    under.sort((a, b) => (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]) - (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]));
    if (under.length) select(pageNo, under[0].id);
  }
  function changeRate() {
    const r = RATES[(RATES.indexOf(rate) + RATES.length - 1) % RATES.length];
    setRate(r);
    player.current!.setRate(r);
    if (playing === 'now' && track && !track.exact) playFrom(step, undefined, zone, method, spot.clip);
  }

  const where = (s: number) =>
    [model.title, page.printed != null ? '第 ' + page.printed + ' 页' : 'PDF 第 ' + page.page + ' 张', zone?.label, method && method.name + '第 ' + (s + 1) + ' 步', model.revision != null && '修订 ' + model.revision]
      .filter(Boolean)
      .join(' · ');
  const noteKey = (n: Note) => n.zone + '|' + n.method + '|' + n.step;
  const notesHere = (s: number) => notes.filter((n) => method && zone && noteKey(n) === stepKey(zone.id, method.id, s));
  const saveNote = (s: number, text: string) => {
    if (!zone || !method || !text.trim()) return;
    setNotes((ns) => [...ns, { page: pageNo, zone: zone.id, method: method.id, step: s, text: text.trim() }]);
    setComposer(null);
  };
  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(done);
    } catch {
      setStatus(text);
    }
  }

  /* ---- 头 ---- */
  const header = (
    <header className="top">
      {family && (
        <a className="back" href="/parent/books" onClick={(e) => {
          if (document.referrer.startsWith(location.origin)) {
            e.preventDefault();
            history.back();
          }
        }}>
          ‹ 看一课
        </a>
      )}
      <h1>{family ? [pageName(page), zone?.label, '试听讲稿'].filter(Boolean).join(' · ') : model.title}</h1>
      {model.units && model.units.length > 1 && (
        <select aria-label="单元" value={model.unit} onChange={(e) => (location.search = new URLSearchParams({ unit: e.target.value }).toString())}>
          {model.units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.title}
            </option>
          ))}
        </select>
      )}
      <span className="pill">
        {reviewing
          ? [model.number && '提案 #' + model.number, model.revision != null && '修订 ' + model.revision, model.status].filter(Boolean).join(' · ')
          : model.revision != null
            ? '修订 ' + model.revision
            : '已安装的讲稿'}
      </span>
      {reviewing && (
        <span className="cover">
          {covered} / {all.length} 题有稿
        </span>
      )}
      <span className="grow" />
      {reviewing && (
        <span className="seg-btn" role="group" aria-label="原页标注">
          <button aria-pressed={!annotate} onClick={() => setAnnotate(false)}>
            孩子看到的
          </button>
          <button aria-pressed={annotate} onClick={() => setAnnotate(true)}>
            全部标注
          </button>
        </span>
      )}
      <label className="device-pick">
        <span>设备框</span>
        <select aria-label="设备框" value={device ?? ''} onChange={(e) => setDevice((e.target.value || null) as Device | 'both' | null)}>
          <option value="">不用</option>
          <option value="ipad-l">iPad 横屏</option>
          <option value="ipad-p">iPad 竖屏</option>
          <option value="phone">手机</option>
          <option value="both">并排</option>
        </select>
      </label>
      {reviewing && model.previous && (
        <button aria-pressed={compare} onClick={() => setCompare(!compare)}>
          对照上版
        </button>
      )}
      {reviewing && (
        <button className="primary" onClick={() => setSubmitOpen(true)}>
          {model.pr ? '提交审核' : '复制意见'} · {notes.length} 条意见
        </button>
      )}
    </header>
  );

  /* ---- 左栏 ---- */
  const changedList = [...pending.keys()].map((id) => {
    const p = model.pages.find((pp) => questionsOf(pp).some((z) => z.id === id))!;
    const z = zoneIn(p, id)!;
    const was = zoneIn(model.previous?.find((o) => o.page === p.page), id);
    const changes = pending.get(id)!;
    const lines = [...changes.steps].map(([m, steps]) => {
      const current = z.explanation!.methods.find((mm) => mm.id === m)!;
      const name = current.name;
      const old = was?.explanation?.methods.find((mm) => mm.id === m);
      if (!old) return name + ' · 新增讲法';
      const changes = [
        old.steps.length !== current.steps.length && '步数',
        old.name !== name && '名称',
        (old.forHit !== current.forHit || old.startsByHit !== current.startsByHit || old.topic !== current.topic) && '小问',
        old.fit !== current.fit && '取景',
        prepChanged(was, z, m) && '备课',
      ].filter(Boolean);
      if (changes.length) return name + ' · ' + changes.join('、') + '改了';
      return name + ' · ' + (steps.length === current.steps.length ? '整种讲法' : '第 ' + steps.map(s => s + 1).join('、') + ' 步') + '待复核';
    });
    if (changes.interactions.length) lines.push('互动改动 · ' + changes.interactions.map(r => r.title).join('、'));
    if (practiceChanged(was?.explanation, z.explanation)) lines.push('露出范围改了');
    for (const old of was?.explanation?.methods ?? []) {
      if (!z.explanation?.methods.some(m => m.id === old.id)) lines.push('移除讲法 · ' + old.name);
    }
    const actions = [...changes.steps].some(([m, steps]) => {
      const old = was?.explanation?.methods.find((mm) => mm.id === m);
      return steps.some((s) => stepChange(old?.steps[s], z.explanation!.methods.find((mm) => mm.id === m)!.steps[s]).action);
    });
    const total = [...changes.steps.values()].reduce((n, s) => n + s.length, changes.interactions.length);
    return { id, page: p, zone: z, lines, actions, total, left: waiting(id) };
  });
  const rail = comparing ? (
    <nav className="rail">
      <h2>本次改动 · {changedList.length} 题</h2>
      {changedList.map((c) => (
        <button key={c.id} className={'change' + (c.id === zone?.id ? ' cur' : '')} onClick={() => select(c.page.page, c.id)}>
          <b>
            {pageName(c.page)} · {c.zone.label}
          </b>
          {c.lines.map((l, index) => (
            <span key={index}>{l}</span>
          ))}
          {c.actions && <span>讲解动作、触点或停点改了</span>}
          <span className={c.left ? 'warn' : 'ok'}>
            待复核 {c.left} 项 · 已核 {c.total - c.left}
          </span>
        </button>
      ))}
      {!changedList.length && <p className="muted">和上版相比，讲稿没有改动。</p>}
      <div className="rules">
        <h3>怎样算「待复核」</h3>
        <p>改了讲词、动作或停点，复核这一步。</p>
        <p>增删讲法、换顺序、改备课或小问绑定，复核受影响的整种讲法。</p>
        <p>改了题区、格子或露出范围，复核整题。</p>
        <p>讲解每一步放到结束，才算「已核」。跟学和讲评另看右栏，逐项核对后勾选。全部核过才能点「通过」。</p>
      </div>
    </nav>
  ) : (
    <nav className="rail" aria-label="按页看题">
      <h2>按页看题</h2>
      {model.pages.map((p) => {
        const items = questionsOf(p);
        return (
          <div key={p.page} className={'rail-page' + (p.page === pageNo ? ' cur' : '')}>
            <button className="pg" onClick={() => select(p.page, '')}>
              {p.printed ?? 'PDF ' + p.page}
            </button>
            <span className="chips">
              {items.map((z) => (
                <button
                  key={z.id}
                  className={'chip ' + stateOf(z) + (z.id === zone?.id && p.page === pageNo ? ' cur' : '')}
                  aria-label={pageName(p) + ' ' + z.label + (z.explanation ? '' : z.prose ? '（跟学）' : family ? '（没有讲解）' : z.teacher?.cues ? '（老师备课）' : '（缺稿）')}
                  title={z.label}
                  onClick={() => select(p.page, z.id)}
                >
                  {shortLabel(z.label)}
                </button>
              ))}
              {!items.length && <span className="muted">没有认出题</span>}
            </span>
          </div>
        );
      })}
      <div className="legend">
        <span className="chip ok">{family ? '可试听' : '有稿'}</span>
        {reviewing && <span className="chip warn">有体检提示</span>}
        {reviewing && model.previous && <span className="chip changed">本次改过，待复核</span>}
        <span className="chip missing">{family ? '没有讲解' : '缺稿'}</span>
      </div>
    </nav>
  );

  /* ---- 中间 ---- */
  const player_bar = track && method && (
    <div className="player">
      <button className="play" aria-label={playing ? '暂停' : '从这一步放'} onClick={toggle}>
        {playing ? '❚❚' : '▶'}
      </button>
      <span className="time">
        {about}
        {clock(spot.ms ?? track.times[step])} / {about}
        {clock(track.end)}
      </span>
      <button className="rate" aria-label={'读得快慢，现在 ' + rate + '×'} onClick={changeRate}>
        {rate}×
      </button>
      <span className="voice">
        {recorded
          ? got === undefined ? '正在取随题录音……' : track.exact ? '随题录音' : '录音不可用，只放字幕和动作'
          : track.exact
          ? family
            ? '用孩子老师的声音，和孩子听到的一样'
            : '老师点读声 · 和孩子端同一条配音'
          : family && got === undefined
            ? '正在取老师的声音……'
            : '系统朗读 · 时刻按每秒 4.5 字估'}
      </span>
      <Timeline track={track} steps={method.steps} asked={reviewing ? asked : []} spot={spot} onSeek={seek} />
      {reviewing && (
        <small className="muted">
          {spot.clip && <b className="ok">从第 {spot.clip.from + 1} 步起，{clipLabel(spot.clip)}。 </b>}
          一格一步，宽按时长。<b>？</b> 问了孩子，下一句马上接上。
        </small>
      )}
    </div>
  );
  let center: ReactNode;
  if (!paper) center = <p className="muted">{failed ? '原页读取失败，请重新打开。' : '正在打开原页……'}</p>;
  else if (comparing) {
    const prevStep = prevMethod ? Math.min(step, prevMethod.steps.length - 1) : 0;
    const prevCue = prevMethod && step < prevMethod.steps.length ? prevMethod.steps[step] : undefined;
    const beforeWords = phrase(prevCue, prevZone), afterWords = phrase(cue, zone);
    center = (
      <div className="compare">
        <div className="pair">
          <section className={'side before' + (playing === 'before' ? ' on' : '')}>
            <h3>
              上版{model.previousRevision != null && ' 修订 ' + model.previousRevision}
              {model.base && ' · ' + model.base.slice(0, 7)} · {prevMethod ? prevMethod.name + (prevCue ? '第 ' + (step + 1) + ' 步' : '没有第 ' + (step + 1) + ' 步') : '没有这种讲法'}
            </h3>
            <PageView paper={paper} guides={prevGuides} page={prevPage ?? page} zone={prevZone} method={prevMethod} spot={spot.version === 'before' ? spot : { ...spot, step: prevStep, fraction: 1 }} />
            <p className="cap-line">{prevCue ? (prevCue.caption ?? prevCue.say) : step >= (prevMethod?.steps.length ?? 0) ? '上版没有第 ' + (step + 1) + ' 步' : ''}</p>
            {prevMethod && prevTrack && (
              <small>
                {prevMethod.name} · {prevMethod.steps.length} 步 · 约{clock(prevTrack.end)}
              </small>
            )}
          </section>
          <section className={'side now' + (playing === 'now' ? ' on' : '')}>
            <h3>
              本次{model.revision != null && ' 修订 ' + model.revision}
              {model.commit && ' · ' + model.commit.slice(0, 7)} · {method ? method.name + '第 ' + (step + 1) + ' 步' : ''}
            </h3>
            <PageView paper={paper} guides={guides} page={page} zone={zone} method={method} spot={spot.version === 'now' ? spot : { ...spot, fraction: 1 }} />
            <p className="cap-line">{cue ? (cue.caption ?? cue.say) : ''}</p>
            {method && track && (
              <small>
                {method.name} · {method.steps.length} 步 · {about}
                {clock(track.end)}
              </small>
            )}
          </section>
        </div>
        <div className="compare-play">
          <button onClick={() => playStep(['before'])} disabled={!prevCue || prevStep !== step}>
            放上版
          </button>
          <button onClick={() => playStep(['now'])} disabled={!cue}>
            放本次
          </button>
          <button className="primary" onClick={() => playStep(['before', 'now'])} disabled={!cue || !prevCue || prevStep !== step}>
            先上版再本次
          </button>
          <small className="muted">两版按步序对照。右栏可以逐个试听本次的片段。</small>
        </div>
        {cue && (
          <div className="frame-diff">
            <h3>这一步的画面</h3>
            <p>
              {beforeWords === afterWords ? (
                <>
                  {afterWords}　<span className="ok">两版相同</span>
                </>
              ) : (
                <>
                  上版：{beforeWords}
                  <br />
                  本次：{afterWords}　<span className="warn">动作改了</span>
                </>
              )}
            </p>
            <p>
              题区 {zone?.id}
              {zone?.explanation?.grids && '、格子 ' + Object.keys(zone.explanation.grids).join('、')}
              {prevZone && JSON.stringify([prevZone.box, prevZone.regions, prevZone.explanation?.targets, prevZone.explanation?.grids]) === JSON.stringify([zone?.box, zone?.regions, zone?.explanation?.targets, zone?.explanation?.grids]) ? (
                <span className="ok">底页未改</span>
              ) : (
                <span className="warn">{prevZone ? '题区或格子改了' : '上版没有这道题'}</span>
              )}
            </p>
          </div>
        )}
      </div>
    );
  } else if (deviceKinds.length) {
    const each = deviceKinds.length > 1 ? (width - 24) / 2 : width;
    center = (
      <div className="devices">
        {deviceKinds.map((k) => (
          <DeviceFrame key={k} kind={k} width={k === 'phone' && deviceKinds.length > 1 ? Math.min(each, 300) : each} paper={paper} guides={guides} page={page} zone={zone} method={method} spot={spot} title={model.title} />
        ))}
        <p className="muted">只用来看：不接老师通话，不写孩子的记录，也不算话题。</p>
      </div>
    );
  } else
    center = (
      <PageView
        paper={paper}
        guides={guides}
        page={page}
        zone={zone}
        method={method}
        spot={spot}
        annotate={annotate && reviewing ? new Map(qs.map((z) => [z.id, stateOf(z) + (z.id === zone?.id ? ' cur' : '')])) : undefined}
        onTap={tap}
      />
    );

  /* ---- 右栏剧本 ---- */
  const text = reviewing ? questionText(paper, zone?.box) : '';
  const rows: ReactNode[] = [];
  if (method && track) {
    let folded = 0;
    const flush = (at: number) => {
      if (folded) rows.push(<li key={'fold' + at} className="fold">未改 {folded} 步</li>);
      folded = 0;
    };
    const pend = zone ? pending.get(zone.id)?.steps.get(method.id) : undefined;
    method.steps.forEach((s, i) => {
      const before = prevMethod?.steps[i];
      const change = comparing ? stepChange(before, s) : null;
      const isPending = !!pend?.includes(i);
      if (comparing && onlyChanged && !isPending) {
        folded++;
        return;
      }
      flush(i);
      const done = zone && checked.has(stepKey(zone.id, method.id, i));
      const covered = covers(i);
      const hits = s.hit ? '从这里开始：点「' + s.hit + '」' : '';
      const words = stepWords(s, zone?.explanation?.grids);
      rows.push(
        <li
          key={i}
          className={'step' + (i === step ? ' cur' : '') + (isPending && reviewing ? (done ? ' checked' : ' pending') : '')}
          data-step={i}
          onClick={() => park(i)}
          onDoubleClick={() => playFrom(i)}
        >
          <span className="no">{i + 1}</span>
          <span className="at">
            {about}
            {clock(track.times[i])}
          </span>
          <div className="body">
            <p className="say">{comparing && before && change?.say ? <Diff before={before.say} after={s.say} /> : s.say}</p>
            {s.caption && s.caption !== s.say && <p className="caption-line">字幕：{s.caption}</p>}
            {(words.length > 0 || hits) && (
              <p className="acts">
                {words.join(' · ')}
                {words.length > 0 && hits && ' · '}
                {hits && <span className="hit">{hits}</span>}
              </p>
            )}
            {reviewing && (
              <ClipButtons method={method} previous={comparing ? prevMethod : undefined} from={i} active={spot.clip}
                onPlay={c => playFrom(c.from, undefined, zone, method, c)} />
            )}
            {comparing && (
              <p className="delta">
                {!before ? (
                  <span className="warn">新增的一步</span>
                ) : (
                  <>
                    {change!.action ? <span className="warn">动作、触点或停点改了（上版{before.hit && '点「' + before.hit + '」'}，{phrase(before, prevZone)}）</span> : '动作、触点和停点未改'}
                    {change!.say && ' · 时长 ' + seconds(([...before.say].length / SAY_RATE) * 1000) + ' → ' + seconds(([...s.say].length / SAY_RATE) * 1000)}
                  </>
                )}
              </p>
            )}
            {reviewing && (asked[i] || covered.length > 0 || (isPending && model.previous)) && (
              <p className="tags">
                {asked[i] && <span className="tag">问了就答</span>}
                {covered.length > 0 && <span className="tag">字幕挡住（{covered.join('、')}）</span>}
                {isPending && <span className={'tag ' + (done ? 'ok' : 'warn')}>{done ? '已核' : '待复核'}</span>}
              </p>
            )}
            {reviewing &&
              notesHere(i).map((n, k) => (
                <p key={k} className="note">
                  意见 · {n.text}
                  <button
                    aria-label="删掉这条意见"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNotes((ns) => ns.filter((x) => x !== n));
                    }}
                  >
                    ×
                  </button>
                </p>
              ))}
            {composer?.step === i && (
              <div className="composer" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
                <textarea
                  autoFocus
                  aria-label={family ? '你的问题' : '审核意见'}
                  maxLength={600}
                  value={composer.text}
                  onChange={(e) => setComposer({ step: i, text: e.target.value })}
                />
                <small>一起带上：{where(i)}</small>
                <span className="row">
                  {family ? (
                    <button className="primary" disabled={!composer.text.trim()} onClick={() => copy(composer.text.trim() + '\n—— ' + where(i), '已复制，可以发给 cotutor。')}>
                      复制文字
                    </button>
                  ) : (
                    <button className="primary" disabled={!composer.text.trim()} onClick={() => saveNote(i, composer.text)}>
                      钉在这一步
                    </button>
                  )}
                  <button onClick={() => setComposer(null)}>取消</button>
                </span>
              </div>
            )}
          </div>
          <span className="row-acts">
            <button
              aria-label={'从第 ' + (i + 1) + ' 步放'}
              onClick={(e) => {
                e.stopPropagation();
                playFrom(i);
              }}
            >
              ▶
            </button>
            <button
              className="ask"
              onClick={(e) => {
                e.stopPropagation();
                setComposer({ step: i, text: '' });
              }}
            >
              {family ? '提问题' : '＋意见'}
            </button>
          </span>
        </li>
      );
    });
    flush(method.steps.length);
    if (comparing && prevMethod && prevMethod.steps.length > method.steps.length)
      prevMethod.steps.slice(method.steps.length).forEach((s, k) =>
        rows.push(
          <li key={'gone' + k} className="step gone">
            <span className="no">{method.steps.length + k + 1}</span>
            <div className="body">
              <p className="say">
                <del>{s.say}</del>
              </p>
              <p className="delta warn">本次删掉了这一步</p>
            </div>
          </li>
        )
      );
  }
  const script = (
    <aside className={'script' + (drawer ? ' open' : '')}>
      <button className="handle" aria-label={drawer ? '收起剧本' : '拉起剧本'} onClick={() => setDrawer(!drawer)}>
        <i />
      </button>
      {text && (
        <p className="question-text">
          <b>原题字</b>
          {text}
        </p>
      )}
      {reviewing && <CoachingPanel zone={zone} />}
      {zone && !written(zone) && <p className="empty">{family ? '这道题没有可以试听的讲解。' : zone.label + '还没有讲稿。'}</p>}
      {zone?.prose && <p className="empty">{family ? '这道题要孩子自己动手跟学。打开孩子的课本，点题首的播放标记看。' : '这道题的画面在孩子端课本页上看，这里核对讲词、答案和回应。'}</p>}
      {!zone && <p className="empty">这一页没有认出题。</p>}
      {methods.length > 0 && (
        <div className="methods" role="tablist" aria-label="讲法">
          {methods.map((m, k) => {
            const t = m === method && track ? track : estimateTimes(m.steps);
            const c = methodChecks(m, t.end);
            const old = prevZone?.explanation?.methods.find((o) => o.id === m.id);
            const changed = zone && pending.get(zone.id)?.steps.get(m.id);
            return (
              <button key={m.id} role="tab" aria-selected={m === method} onClick={() => select(pageNo, zone!.id, m.id)}>
                <b>{m.topic && m.topic + ' · '}{m.name}</b>
                <small>
                  {k === 0 && !m.topic && '默认 · '}
                  {m.steps.length} 步 · {about}
                  {clock(t.end)}
                  {reviewing && !comparing && c.count > 0 && ' · ' + c.count + ' 条提示'}
                  {comparing && (old ? (changed ? ' · 改 ' + changed.length + ' 步 · ' + clock(estimateTimes(old.steps).end) + ' → ' + clock(t.end) : ' · 未改') : ' · 新增')}
                </small>
              </button>
            );
          })}
        </div>
      )}
      {reviewing && zone && (method || zone.prose) && (
        <InteractionPanel zone={zone} previous={prevZone} comparing={comparing} checked={checked}
          onCheck={key => setChecked(old => {
            const next = new Set(old);
            if (!next.delete(key)) next.add(key);
            return next;
          })} />
      )}
      {reviewing && zone && method && (
        <PrepPanel zone={zone} method={method} previous={prevZone} comparing={comparing} />
      )}
      {reviewing && !comparing && zone?.explanation && checks && (
        <p className="checks">
          {checks.asked.some(Boolean) && <span className="tag">问了就答 × {checks.asked.filter(Boolean).length}</span>}
          {checks.long && <span className="tag">超过 60 秒</span>}
          {questionChecks(zone.explanation).map((c) => (
            <span key={c} className="tag">
              {c}
            </span>
          ))}
        </p>
      )}
      {comparing && (
        <label className="only">
          <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} /> 只看改动
        </label>
      )}
      <ol className="steps">{rows}</ol>
      {method && (
        <p className="muted hint">
          {family
            ? '家长只看和听，不改稿。点一行停在这一步，双击从这一步放。每一步都可以提问题，问题带上页、题、讲法、步和修订号。'
            : '单击讲词看这一步的画面。双击或点 ▶ 从这一步放到讲法末尾。点观察、提示或示范，播放到标明的那一步就停。'}
        </p>
      )}
    </aside>
  );

  // 正在讲的那一步跟着滚到看得见；原页上这道题也滚进来
  useEffect(() => {
    document.querySelector('.steps .step.cur')?.scrollIntoView({ block: 'nearest' });
    const frame = document.querySelector('.center > .page .zone-frame');
    if (frame && zone?.explanation?.entry) {
      // 题下还有注音和词卡，给底部常驻的播放器留出位置。
      const center = centerRef.current!;
      const shown = center.clientHeight - (center.querySelector('.player')?.clientHeight ?? 0);
      const rect = frame.getBoundingClientRect();
      center.scrollTop += rect.top - center.getBoundingClientRect().top - Math.max(0, (shown - rect.height - 48) / 2);
    } else frame?.scrollIntoView({ block: 'nearest' });
  }, [step, method, zone, paper]);

  return (
    <main className={(family ? 'family' : 'reviewer') + (comparing ? ' comparing' : '')}>
      {header}
      <div className="layout">
        {rail}
        <section className="center" ref={centerRef}>
          <BookResources query={model.file && model.generation && zone && new URLSearchParams({
            b: model.file, page: String(pageNo), generation: model.generation, id: zone.id,
          }).toString()}>{center}</BookResources>
          {player_bar}
          <p className="status" role="status">
            {status}
          </p>
        </section>
        {script}
      </div>
      {submitOpen && reviewing && (
        <Submit
          model={model}
          notes={notes}
          where={(n) => {
            const p = model.pages.find((pp) => pp.page === n.page);
            const z = zoneIn(p, n.zone);
            const m = z?.explanation?.methods.find((mm) => mm.id === n.method);
            return [p && pageName(p), z?.label ?? n.zone, (m?.name ?? n.method) + '第 ' + (n.step + 1) + ' 步'].filter(Boolean).join(' · ');
          }}
          waiting={totalWaiting}
          onClose={() => setSubmitOpen(false)}
          onSent={() => setNotes([])}
          copy={copy}
        />
      )}
    </main>
  );
}

/** 提交审核：用本机 gh 交成这个 PR 的一次评审，只绑定正在预览的提交。没有 PR 时只复制意见。 */
function Submit(props: {
  model: Review;
  notes: Note[];
  where(n: Note): string;
  waiting: number;
  onClose(): void;
  onSent(): void;
  copy(text: string, done: string): Promise<void>;
}) {
  const { model } = props;
  const [summary, setSummary] = useState('');
  const [state, setState] = useState<{ busy?: boolean; error?: string; url?: string }>({});
  const body = () =>
    [summary.trim(), ...props.notes.map((n) => '- ' + props.where(n) + '：' + n.text), model.commit && '预览提交 ' + model.commit]
      .filter(Boolean)
      .join('\n');
  async function send(event: 'APPROVE' | 'REQUEST_CHANGES') {
    setState({ busy: true });
    try {
      const res = await fetch('/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, body: body(), commit: model.commit }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message ?? '没交上，请再试一次。');
      setState({ url: j.url });
      props.onSent();
    } catch (e) {
      setState({ error: (e as Error).message });
    }
  }
  return (
    <div className="sheet-back" onClick={props.onClose}>
      <div className="submit" role="dialog" aria-label="提交审核" onClick={(e) => e.stopPropagation()}>
        <h2>{model.pr ? '提交审核' : '复制意见'}</h2>
        {props.notes.length ? (
          <ul>
            {props.notes.map((n, i) => (
              <li key={i}>
                <b>{props.where(n)}</b>：{n.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">还没有钉在步上的意见。在剧本里点一步的「＋意见」。</p>
        )}
        <textarea aria-label="总评" placeholder="总评（可不写）" value={summary} maxLength={2000} onChange={(e) => setSummary(e.target.value)} />
        {model.pr && model.commit ? (
          <>
            <span className="row">
              <button disabled={state.busy || (!props.notes.length && !summary.trim())} onClick={() => send('REQUEST_CHANGES')}>
                需修改
              </button>
              <button className="primary" disabled={state.busy || props.waiting > 0} onClick={() => send('APPROVE')}>
                通过{props.waiting > 0 && '（还有 ' + props.waiting + ' 项待复核）'}
              </button>
            </span>
            <small className="muted">
              提交到 PR #{model.number} · 绑定提交 {model.commit.slice(0, 7)}。用本机 gh 提交成该 PR 的一次评审，每条意见带页、题、讲法和步。只能提交到正在预览的这一次提交。
            </small>
          </>
        ) : (
          <span className="row">
            <button className="primary" disabled={!props.notes.length && !summary.trim()} onClick={() => props.copy(body(), '已复制意见。')}>
              复制意见
            </button>
          </span>
        )}
        {state.error && <p className="warn">{state.error}</p>}
        {state.url && (
          <p className="ok">
            已提交。<a href={state.url} target="_blank" rel="noreferrer">在 PR 里看</a>
          </p>
        )}
        <button className="close" aria-label="关上" onClick={props.onClose}>
          ×
        </button>
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
const endpoint = document.getElementById('root')!.dataset.model || '/model' + location.search;
(async () => {
  const res = await fetch(endpoint, { cache: 'no-store' });
  if (!res.ok) throw new Error('无法读取讲稿。');
  const model: Review = await res.json();
  if (!model.pages.length) throw new Error('这一课没有可查看的页。');
  const doc = await openPdf(model.pdf);
  // 本机对照没有提案提交号。同一份草稿原地改词或换上版后，旧勾选不能算作已核。
  let draft = model.commit;
  if (!draft && model.previous && crypto.subtle) {
    const source = new TextEncoder().encode(JSON.stringify([model.pages, model.previous]));
    draft = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', source))));
  }
  root.render(<App model={model} doc={doc} draft={draft} />);
})().catch((e) => root.render(<p role="alert">{e.message}</p>));
