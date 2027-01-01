/** 铺课本、课件、练习册和照片。按当前来源装入图文与随书索引，视口移动时补邻页，停稳后只重画窗内高清图。 */
import type { RenderTask } from 'pdfjs-dist';
import { attachGuides, bookSummary, openDoc } from './book-material.ts';
import { frameBox, hwGeo, sourceKey, type Geo } from './book-geometry.ts';
import { useEffect, useMemo, useRef } from 'react';
import { BOOK_ASPECT, BOOK_STANDARD_PAGES, BOOK_TOC, BOOK_W, bookReadTexts, readPartsOf, photoReadTexts, bookSayZones, tapSayZones, bookSheets, courseSheets, photoBookPage, zoneBlocks, type PhotoLine, type PhotoPart, type PhotoWord } from '../../chalk/index.ts';
import { homeworkPaper, lessonPage, photoDay, photoGaps } from '../../board/lesson.ts';
import { paperBox } from '../../board/photo-strip.ts';
import { walkZones, type BookPage, type LessonPage, type ZonePage } from '../../schema/index.ts';
import type { EnglishTarget } from './protocol.ts';
import { visibleDrawn } from './book-stage-capture.ts';
import type { BookCanvas, BookContacts, BookNavigation, BookScene, BookStageProps } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookCells } from './book-stage-cells.ts';
import type { BookLayers } from './book-stage-layers.ts';
import type { BookReading } from './book-stage-reading.ts';

/** 每页先画的那一张最宽多少像素(iPad 上几页加起来的画布内存要收着) */
const BASE_PX = 1600;
/** 窗那一块重画时最多多少像素(iOS 一块画布的上限是 1677 万) */
const SHARP_MAX_PX = 6_000_000;
/** 照片画进画布最宽多少像素 */
const PHOTO_PX = 2000;

/** 高清层不再显示时就归还像素，保留元素供下次放大。 */
function releaseSharp(cv: HTMLCanvasElement | null) {
  if (!cv || (!cv.width && !cv.height)) return;
  cv.style.display = 'none';
  cv.width = cv.height = 0;
}

const loadImage = (url: string): Promise<HTMLImageElement> => new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => no(new Error(`照片打不开:${url}`)); img.src = url; });

export function useBookPages({
  props: { readonly, onBookPaint, onMaterial, onError, onReadParts },
  scene: { geo, setGeoRev, latest, geoKey, setPhase, whiteH, photoSpace, latestStrip, partsReady, page },
  canvas: { sharp, paper, svg },
  nav: { readOn, taskOn },
  contacts: { lastHand },
  camera: { cam, moved, pendingFrame, lookedN, zoom, viewBox, vsize, settled, reportTimer, dayTold, camFor,
    focusCam, clamp, lookAt, hwStart, pageTop, apply, flashLook, paintLook, screenOf },
  cells: { paintCells },
  layers: { ink, paintInk, paintTeacher, stripKeyRef },
  reading: { readParts, sayZones, readPress, readPrevK, paintRead, tocShow },
}: {
  props: Pick<BookStageProps, 'readonly' | 'onBookPaint' | 'onMaterial' | 'onError' | 'onReadParts'>;
  scene: Pick<BookScene, 'geo' | 'setGeoRev' | 'latest' | 'geoKey' | 'setPhase' | 'whiteH' | 'photoSpace'
    | 'latestStrip' | 'partsReady' | 'page'>;
  canvas: Pick<BookCanvas, 'sharp' | 'paper' | 'svg'>;
  nav: Pick<BookNavigation, 'readOn' | 'taskOn'>;
  contacts: Pick<BookContacts, 'lastHand'>;
  camera: Pick<BookCamera, 'cam' | 'moved' | 'pendingFrame' | 'lookedN' | 'zoom' | 'viewBox' | 'vsize'
    | 'settled' | 'reportTimer' | 'dayTold' | 'camFor' | 'focusCam' | 'clamp' | 'lookAt' | 'hwStart'
    | 'pageTop' | 'apply' | 'flashLook' | 'paintLook' | 'screenOf'>;
  cells: Pick<BookCells, 'paintCells'>;
  layers: Pick<BookLayers, 'ink' | 'paintInk' | 'paintTeacher' | 'stripKeyRef'>;
  reading: Pick<BookReading, 'readParts' | 'sayZones' | 'readPress' | 'readPrevK' | 'paintRead' | 'tocShow'>;
}, events: { scheduleShot(): void; peek(): void; tap(x: number, y: number): void }) {
  const { scheduleShot, peek, tap } = events;
  const settle = useRef(0);
  const sharpTask = useRef<{ cancel(): void } | null>(null);
  // 移除舞台 iframe 不一定会触发 React 卸载。真正离页时归还所有像素，往返缓存仍要用原画布。
  useEffect(() => {
    const stop = () => {
      window.clearTimeout(settle.current);
      sharpTask.current?.cancel();
      sharpTask.current = null;
    };
    const leave = (event: PageTransitionEvent) => {
      if (event.persisted) return;
      stop();
      for (const cv of geo.current?.base.values() ?? []) cv.width = cv.height = 0;
      releaseSharp(sharp.current);
    };
    // main.tsx 在冒泡阶段卸载 React。先归还像素，此时画布 ref 还指向原页。
    window.addEventListener('pagehide', leave, true);
    return () => {
      window.removeEventListener('pagehide', leave, true);
      stop();
    };
  }, [geo, sharp, readonly]);

  // ---- 画面 ----
  /** 停下来以后把窗里那一块照屏幕的像素重画一张盖上去(先画的那张放大了糊) */
  const scheduleSharp = (): void => {
    window.clearTimeout(settle.current);
    // 双击、惯性滑动都可能先收到松手通知。动画结束会再排一次，只画停稳的窗。
    const at = cam.current;
    settle.current = window.setTimeout(() => { if (cam.current === at) void drawSharp(); }, 250);
    scheduleShot();
  };
  const drawSharp = async (): Promise<void> => {
    const g = geo.current, cv = sharp.current;
    if (!g || !cv) return;
    sharpTask.current?.cancel();
    const c = cam.current;
    const need = c.s * (window.devicePixelRatio || 1);
    if (!g.pdf || need * BOOK_W <= g.basePx * 1.15) { releaseSharp(cv); return; }
    const [x0, y0, x1, y1] = viewBox(c);
    let k = need;
    const w = (x1 - x0) * k, h = (y1 - y0) * k;
    if (w * h > SHARP_MAX_PX) k *= Math.sqrt(SHARP_MAX_PX / (w * h));
    const doc = g.pdf;
    // 各页露出的部分先画在同一张白底画布，再逐块贴到透明层上，页缝能透出下方的纸色。
    const tmp = document.createElement('canvas'), part = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round((x1 - x0) * k));
    tmp.height = Math.max(1, Math.round((y1 - y0) * k));
    let task: RenderTask | undefined, cancelled = false;
    const pending = { cancel() { cancelled = true; task?.cancel(); } };
    sharpTask.current = pending;
    try {
      const ctx = tmp.getContext('2d');
      if (!ctx) return;
      for (const sh of g.sheets) {
        const ix0 = Math.max(x0, 0), iy0 = Math.max(y0, sh.top), ix1 = Math.min(x1, BOOK_W), iy1 = Math.min(y1, sh.top + sh.height);
        if (ix1 <= ix0 || iy1 <= iy0) continue;
        const page = await doc.getPage(sh.n);
        if (cancelled || geo.current !== g || cam.current !== c) return;
        part.width = Math.max(1, Math.round((ix1 - ix0) * k));
        part.height = Math.max(1, Math.round((iy1 - iy0) * k));
        const vp = page.getViewport({ scale: sh.s * k });
        task = page.render({ canvas: part, viewport: vp, transform: [1, 0, 0, 1, -ix0 * k, (sh.top - iy0) * k], background: '#ffffff', annotationMode: 0 });
        await task.promise;
        task = undefined;
        if (cancelled || geo.current !== g || cam.current !== c) return;
        ctx.drawImage(part, Math.round((ix0 - x0) * k), Math.round((iy0 - y0) * k));
      }
      cv.width = tmp.width; cv.height = tmp.height;
      cv.getContext('2d')?.drawImage(tmp, 0, 0);
      Object.assign(cv.style, { display: 'block', left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    } catch { /* 重画中断或 PDF 已关闭时继续显示底图。 */ }
    finally {
      // RenderTask 也持有目标画布。旧任务收尾不能把下一次重画的取消入口清掉。
      if (sharpTask.current === pending) sharpTask.current = null;
      part.width = part.height = tmp.width = tmp.height = 0;
    }
  };

  /** 一张照片的文字层和认字进度，供点字与「看」的荧光使用 */
  const photoWords = async (ph: { src: string; w: number; h: number }, i: number): Promise<{ page: BookPage; parts?: PhotoPart[]; state?: string; mayRetry?: boolean }> => {
    const r = await fetch(`/api/kid/photo-words?p=${encodeURIComponent(ph.src)}`, { cache: 'no-store' }).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { state?: string; items?: PhotoWord[]; lines?: PhotoLine[]; parts?: PhotoPart[]; mayRetry?: boolean }) : null;
    return { page: photoBookPage(i + 1, ph, j ? { items: j.items ?? [], lines: j.lines ?? [], questions: [] } : null).page, parts: j?.parts, state: j?.state, mayRetry: j?.mayRetry };
  };
  /**
   * 拍的英语书(照片页 read):认完的几张照片按栏目切块(photoReadTexts,服务端合成同一份),照片的先后连起来;
   * 每块记着哪张照片、是那张的第几块(孩子端照它要声音)。以前那天的照片晚到,块会多出来,孩子端照照片认回正在读的那块
   */
  const photoParts = (g: Geo, p: Extract<LessonPage, { kind: 'photo' }>): void => {
    if (!p.read) return;
    readParts.current = p.photos.flatMap((ph, i) => {
      const page = g.lines[i];
      if (!page?.lines.length || !g.done?.has(i)) return [];
      return readPartsOf(g.lines, g.sheets, photoReadTexts(page, g.parts?.[i] ?? [])).map((pt, u) => ({ ...pt, info: { ...pt.info, photo: { src: ph.src, u } } }));
    }).map((pt, k) => ({ ...pt, no: k + 1 }));
    setGeoRev((n) => n + 1);
    paintRead();
  };
  /** 照片页正在画的、拉过字的几张(键带这一页的 key,换页作废) */
  const drawing = useRef(new Set<string>());
  const worded = useRef(new Set<string>());
  /**
   * 照片只画窗附近的:上下各两屏以内的画上(照片画进画布),十屏以外画过的放掉(画布清空,纸色占位);
   * 作业本以前那天的照片到了附近顺手拉一次认出的字(点字、老师「看」刷荧光用)
   */
  const drawNear = (): void => {
    const g = geo.current, p = lessonPage(latest.current);
    if (!g || g.pdf || (p?.kind !== 'photo' && p?.kind !== 'courseware') || g.key !== sourceKey(p, 0)) return;
    const [, vh] = vsize();
    const c = cam.current, half = vh / 2 / c.s;
    for (const sh of g.sheets) {
      const cv = g.base.get(sh.n), ph = p.kind === 'photo' ? p.photos[sh.n - 1] : undefined;
      if (!cv || (p.kind === 'photo' && !ph)) continue;
      const near = sh.top < c.cy + half * 5 && sh.top + sh.height > c.cy - half * 5;
      const reach = half * (p.kind === 'courseware' ? 7 : 20);
      const far = sh.top > c.cy + reach || sh.top + sh.height < c.cy - reach;
      const k = `${g.key}|${sh.n}`;
      if (far && g.drawn.has(sh.n)) { cv.width = 0; cv.height = 0; g.drawn.delete(sh.n); continue; }
      if (!near || g.drawn.has(sh.n) || drawing.current.has(k)) continue;
      drawing.current.add(k);
      const url = p.kind === 'courseware' ? '/api/kid/courseware/page?' + new URLSearchParams({ tutor: p.tutor, id: p.src, v: p.revision, p: String(sh.n) })
        : '/api/kid/image?p=' + encodeURIComponent(ph!.src);
      void loadImage(url).catch(() => null).then((img) => {
        drawing.current.delete(k);
        if (geo.current !== g || !img) return;
        const r = Math.min(1, PHOTO_PX / img.naturalWidth);
        cv.width = Math.round(img.naturalWidth * r); cv.height = Math.round(img.naturalHeight * r);
        cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height);
        g.drawn.add(sh.n);
        if (!g.previewed) peek();
      });
      if (p.kind === 'photo' && ph && p.day && photoDay(ph, p.day) !== p.day && !worded.current.has(k)) {
        worded.current.add(k);
        void photoWords(ph, sh.n - 1).then((x) => {
          if (geo.current !== g) return;
          g.lines[sh.n - 1] = x.page;
          if (x.state === 'done') { (g.parts ??= [])[sh.n - 1] = x.parts; (g.done ??= new Set()).add(sh.n - 1); photoParts(g, p); }
        });
      }
    }
  };

  // ---- 铺这一页:量页(课本开 PDF 量,照片照状态里记的宽高,白纸一张)、每页先画一张、拉行和字 ----
  useEffect(() => {
    const p = latest.current && lessonPage(latest.current);
    if (!p || !geoKey) return;
    // 翻走后那一课还没量完就翻回来，纸上仍是这一页。铺完的直接接着用，没铺完的那次已经停了，要重铺。
    // 翻课时页面和服务端都清了记着的窗，这里窗没动，要再报一次。
    if (geo.current?.key === geoKey && geo.current.laid) {
      setPhase('ready');
      if (!readonly) { moved.current = true; settled(); }
      return;
    }
    pendingFrame.current = null;
    // 转屏后可能马上交照片。旧页排队的视口上报不能把新照片的页顶记成孩子最后看的位置。
    window.clearTimeout(reportTimer.current);
    let cancelled = false;
    setPhase('loading');
    (async () => {
      const pdfUrl = p.kind === 'book' ? `/api/kid/textbook/pdf?b=${encodeURIComponent(p.src)}` : null;
      const bookLines = p.kind === 'book' ? bookSummary(p, () => cancelled) : null;
      const doc = pdfUrl ? await openDoc(pdfUrl) : null;
      // 照片的字框、题框都在页宽 1000 的纸面上；画布另外从原图取像素。
      const photoPages = p.kind === 'photo' ? p.photos.map((ph, i) => photoBookPage(i + 1, ph, null).page) : [];
      const dims: { n: number; w: number; h: number }[] = [...photoPages];
      if (p.kind === 'book' && doc) for (const n of p.pages) { const pg = await doc.getPage(n); const vp = pg.getViewport({ scale: 1 }); dims.push({ n, w: vp.width, h: vp.height }); }
      else if (p.kind === 'courseware') dims.push(...p.sheets);
      else if (p.kind === 'workbook') p.sheets.forEach((sh, i) => dims.push({ n: i + 1, w: sh.w, h: sh.h }));
      else if (p.kind !== 'photo') dims.push({ n: 1, w: BOOK_W, h: whiteH });
      if (cancelled) return;
      // 每页底下不铺的那一条(课本;应用照这一册算好的,bookCut):有它页和页就直接连着;作业本照天、周分开
      const cut = p.kind === 'book' ? p.cut : 0;
      const sheets = (p.kind === 'courseware' ? courseSheets(dims) : bookSheets(dims, undefined, cut, p.kind === 'photo' ? photoGaps(p.photos, p.day, p.cardRuns) : undefined, p.kind === 'photo' ? p.origin : 0)).map((sh, i) => ({ ...sh, w: dims[i].w, h: dims[i].h }));
      const layout = p.kind === 'photo' && p.day ? homeworkPaper(p.photos, p.day, p.origin, p.cardRuns) : null;
      const hw = p.kind === 'photo' && layout ? hwGeo(p, layout, photoSpace(layout)) : null;
      if (hw) sheets.forEach((sh, i) => { sh.top = paperBox(hw.space, hw.paper.boxes[i])[1]; });
      const height = hw ? hw.tail : sheets.length ? sheets[sheets.length - 1].top + sheets[sheets.length - 1].height : p.kind === 'photo' ? 0 : BOOK_W;
      const aspect = dims.length ? Math.round((dims[0].h / dims[0].w) * 10000) / 10000 : BOOK_ASPECT;
      const [vw] = vsize();
      // 长单元摊薄底图像素，仍按视窗重画清晰版。底图总面积不超过原来 13 页的预算。
      const scale = p.kind === 'book' && p.layout === 'math' ? Math.min(1, Math.sqrt(BOOK_STANDARD_PAGES / sheets.length)) : 1;
      const px = Math.min(Math.floor(BASE_PX * scale), Math.round(vw * (window.devicePixelRatio || 1)));
      const base = new Map<number, HTMLCanvasElement>();
      const host = paper.current;
      if (!host) return;
      // 换了一页:旧的页拿掉(目录上按着的那一行也是)
      for (const old of Array.from(host.querySelectorAll<HTMLCanvasElement>('canvas.bk-page'))) {
        old.width = old.height = 0;
        old.remove();
      }
      tocShow(null, 'press');
      for (const sh of sheets) {
        const cv = document.createElement('canvas');
        cv.className = cut > 0 ? 'bk-page bk-joined' : 'bk-page';
        Object.assign(cv.style, { left: '0px', top: `${sh.top}px`, width: `${BOOK_W}px`, height: `${sh.height}px` });
        host.prepend(cv);
        base.set(sh.n, cv);
      }
      const g: Geo = { key: geoKey, bookPage: p.kind === 'book' ? p.id : undefined, pdf: doc, basePx: px, sheets, height, aspect, base, drawn: new Set(), lines: photoPages, linesDone: p.kind !== 'book' && p.kind !== 'photo' && p.kind !== 'workbook', hw };
      const sameBook = hw && geo.current?.hw?.today === hw.today;
      const preceding = hw && geo.current?.hw && hw.origin < geo.current.hw.origin;
      const samePage = !readonly && geo.current?.key === geoKey;
      geo.current = g;
      dayTold.current = '';
      setGeoRev((n) => n + 1);
      readParts.current = []; sayZones.current = []; readPress.current = null; readPrevK.current = ''; paintRead();
      if (svg.current) {
        const top = hw?.origin ?? 0;
        svg.current.setAttribute('viewBox', `0 ${top} ${BOOK_W} ${height - top}`);
        Object.assign(svg.current.style, { top: `${top}px`, width: `${BOOK_W}px`, height: `${height - top}px` });
      }
      sharpTask.current?.cancel();
      releaseSharp(sharp.current);
      // 这一页上孩子画的、老师的记号照状态摆(换页再回来还在)
      ink.current = (lessonPage(latest.current)?.kid.ink ?? []).map((st) => st.slice());
      paintInk();
      paintTeacher(latest.current);
      // 书上的格只用纸张尺寸和分块，可和 PDF 一起装。讲解要从画好的 PDF 取方格纹理，留到后面再装。
      // 英语入口按页出现。分块和页图先到的等另一方，其他学科仍按原节奏刷新。
      const englishMarks = !readonly && p.kind === 'book' && p.layout === 'english' && !!p.notebook;
      const showEnglishMarks = () => {
        if (englishMarks && g.drawn.size && g.zones?.length) setGeoRev(n => n + 1);
      };
      const material = bookLines?.then(j => {
        if (cancelled || geo.current !== g) return null;
        if (Array.isArray(j?.pages)) g.lines = j.pages;
        if (Array.isArray(j?.zones)) g.zones = j.zones;
        // 整式的原笔存于首格。首次回显前就要合并印刷格，后续加载讲解不会触发笔迹重绘。
        g.activities = j?.activities;
        g.practiceZones = j?.practiceZones;
        g.blankSizes = j?.blankSizes;
        paintCells();
        showEnglishMarks();
        return j;
      });
      // 换了一页从页宽看起;老师让看过哪里就到那里;录像照孩子停下的窗
      const L = latest.current.look, saved = latest.current.view;
      const freshCard = L?.card && (sameBook ? L.n !== lookedN.current : !saved);
      // 重铺的还是这一页:窗停在原来的地方，除非老师又指了新的一处
      const stay = samePage && (!L || L.n === lookedN.current);
      const keepCam = stay || (sameBook && (preceding || !!L?.card));
      if (!keepCam) zoom.current = hw && saved && saved[2] - saved[0] <= BOOK_W * 0.55 ? 2 : 1;
      lookedN.current = L?.n ?? -1;
      if (saved && !stay && (readonly || p.kind === 'courseware' || (hw && !sameBook))) {
        cam.current = camFor(saved);
        // 带着白纸条回到这节课，只重画它；孩子上次可能已经滚到了下一张。
        if (hw && latestStrip.current) stripKeyRef.current = latestStrip.current.key + '|';
      }
      else if (freshCard && L?.card) cam.current = focusCam(L.box, L.card.first);
      else if (keepCam) cam.current = clamp(cam.current);
      else if (L && !L.card) cam.current = lookAt(frameBox(L.box, sheets));
      else if (saved) cam.current = camFor(saved);
      else cam.current = hw ? hwStart(hw) : pageTop(p.kind === 'book' ? p.startY : 0);
      apply();
      if ((freshCard || stay) && !readonly) { moved.current = true; settled(); }
      if (L && !L.card && !readonly && !preceding) flashLook(L.box, L.rows);
      // 有旧答案时让原纸和笔迹一起出现，只等窗里的纸。没写过的课仍能提前点题。
      let restoring = !!material && Object.keys(lessonPage(latest.current)?.kid.cells ?? {}).length > 0;
      const showPaper = () => { restoring = false; host.style.visibility = ''; setPhase('ready'); };
      if (restoring) host.style.visibility = 'hidden';
      else showPaper();
      // 每页先画一张(从窗里看得见的那页起);照片只画窗附近的(drawNear,apply 里已经起了)
      const order = p.kind === 'photo' || p.kind === 'courseware' ? [] : [...sheets].sort((a, b) => Math.abs(a.top + a.height / 2 - cam.current.cy) - Math.abs(b.top + b.height / 2 - cam.current.cy));
      const initialView = doc && viewBox();
      // 先画离窗口中央最近的纸。旧笔迹还原完成前，外层仍保留封面。
      let announced = false;
      const announce = () => {
        if (announced || p.kind !== 'book' || restoring) return;
        announced = true;
        onBookPaint?.(p.id);
      };
      for (const sh of order) {
        const cv = base.get(sh.n)!;
        if (doc) {
          const pg = await doc.getPage(sh.n);
          if (cancelled) return;
          const k = px / sh.w;
          const vp = pg.getViewport({ scale: k });
          // 画布只有铺出来的那么高(页底裁掉的那一条不画);批注不画:平台盖在页顶的社标是一条水印批注
          cv.width = Math.round(vp.width); cv.height = Math.round(sh.height / sh.s * k);
          const painted = await pg.render({ canvas: cv, viewport: vp, annotationMode: 0 }).promise.then(() => true, () => false);
          if (cancelled) return;
          if (!painted) continue;
          // 窗外的页已有原图可供滚动、裁图和交卷。归还 PDF.js 的页级绘图指令和解码图，
          // 留下首屏供立即放大。以后放大看过的页仍可复用，不在每次挪窗时清理。
          if (initialView && (sh.top >= initialView[3] || sh.top + sh.height <= initialView[1])) pg.cleanup();
        } else if (p.kind === 'workbook') {
          const url = `/api/kid/workbook/image?w=${encodeURIComponent(p.src)}&p=${sh.n}`;
          const img = await loadImage(url).catch(() => null);
          if (cancelled) return;
          if (!img) continue;
          const k = Math.min(1, PHOTO_PX / img.naturalWidth);
          cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
          cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height);
        } else {
          cv.width = 4; cv.height = Math.max(4, Math.round(4 * sh.height / BOOK_W));
          const g = cv.getContext('2d');
          if (g) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); }
        }
        g.drawn.add(sh.n);
        showEnglishMarks();
        if (restoring && visibleDrawn(g, viewBox())) {
          await material;
          if (cancelled || geo.current !== g) return;
          showPaper();
        }
        announce();
        if (!g.previewed) peek();
      }
      if (restoring) showPaper(); // 某页没画出来，仍可翻看其余页。
      announce();
      if (!g.sheets.length) peek();
      scheduleSharp();
      // 点字要的行和字:课本照 PDF 的文字层,照片照认出来的(认完以前一直是空的,等一会儿再拉)
      if (p.kind === 'book') {
        const j = await material;
        if (cancelled || geo.current !== g) return;
        g.outlines = j?.outlines; g.followZones = j?.followZones; g.generation = j?.generation;
        g.revision = j?.revision;
        if (j?.revision) onMaterial?.(p.id, j.revision, j.generation);
        attachGuides(g, p.src, () => geo.current === g, () => setGeoRev(n => n + 1));
        geo.current.linesDone = true;
        // 位置与服务端合成时共用。
        const { lines, sheets, zones } = geo.current;
        const texts = p.title === BOOK_TOC ? [] : bookReadTexts(lines, zoneBlocks(lines, zones ?? [], p.layout), p.layout);
        readParts.current = readPartsOf(lines, sheets, texts);
        // 文字层晚于 PDF 铺好。分句到齐时再渲染一次，顶栏才能收到 readParts。
        setGeoRev((n) => n + 1);
        sayZones.current = p.title !== BOOK_TOC ? tapSayZones(bookSayZones(geo.current.lines, geo.current.sheets, geo.current.zones ?? []), readParts.current, p.layout) : [];
        paintLook(false);
        paintRead();
      } else if (p.kind === 'workbook') {
        // 练习册:行、块、能写的格子都是排版时记下的,拉一次就全了
        const r = await fetch(`/api/kid/workbook/lines?w=${encodeURIComponent(p.src)}`, { cache: 'no-store' }).catch(() => null);
        const j = r?.ok ? ((await r.json()) as { subject?: string; pages?: BookPage[]; zones?: ZonePage[] }) : null;
        if (cancelled || geo.current?.key !== geoKey) return;
        if (Array.isArray(j?.pages)) geo.current.lines = j!.pages!;
        if (Array.isArray(j?.zones)) geo.current.zones = j!.zones!;
        geo.current.workbookSubject = j?.subject;
        geo.current.linesDone = true;
        sayZones.current = bookSayZones(geo.current.lines, geo.current.sheets, geo.current.zones ?? []);
        paintCells();
        paintLook(false);
        paintRead();
      } else if (p.kind === 'photo') {
        // 认出的字:作业本只等今天拍的(以前的照片到了窗附近再拉一次,drawNear),别的照片页等全部
        const want = p.photos.flatMap((ph, i) => (!p.day || photoDay(ph, p.day) === p.day ? [i] : []));
        const pending = new Set(want);
        // 刚上传时可能还没开始认；连续几次都没有任务就停。已开工的照片留出两次看图的时间。
        for (let round = 0; round < 180 && !cancelled; round++) {
          const indices = [...pending];
          const got = await Promise.all(indices.map(i => photoWords(p.photos[i], i)));
          if (cancelled || geo.current !== g) return;
          got.forEach(({ page, parts, state, mayRetry }, k) => {
            if (state) g.lines[indices[k]] = page;
            if (state === 'done') { (g.parts ??= [])[indices[k]] = parts; (g.done ??= new Set()).add(indices[k]); }
            if ((state === 'done' && !(p.day && !p.pick && mayRetry)) || state === 'failed' || (state === 'none' && round >= 4)) pending.delete(indices[k]);
          });
          g.linesDone = !pending.size;
          if (got.some((x) => x.state === 'done')) photoParts(g, p);
          paintLook(false);
          if (g.linesDone) break;
          await new Promise(r => window.setTimeout(r, 1500));
        }
      }
      if (!cancelled && geo.current === g) g.laid = true;
    })().catch((e: unknown) => onError(e instanceof Error ? e.message : String(e)));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoKey]);

  // 切好一课后再交给页面。孩子在分块到达前轻点的那一下只补发一次。
  // 分块总是整批替换。开收卷不重抄整课段落，同内容重取仍用原来的通知键。
  const readyParts = partsReady && (readOn || taskOn) ? readParts.current : undefined;
  const partsKey = useMemo(() => readyParts
    ? JSON.stringify([geoKey, readyParts.map(pt => pt.sents.length), readyParts.map(pt => [pt.no, pt.info])]) : '',
  [geoKey, readyParts]);
  useEffect(() => {
    const g = geo.current;
    if (readonly || !page || !partsKey || !g || g.key !== geoKey) return;
    const parts = readParts.current;
    let english;
    if (page.kind === 'book' && page.layout === 'english') {
      // 跨行句每行都能点中。插图和文字都可能带 say，只给插图另备单词。
      const targets: EnglishTarget[] = [];
      parts.forEach((pt, k) => pt.says.forEach((boxes, s) => {
        if (pt.sents[s].length <= 120) for (const box of boxes) targets.push({ k, s, box });
      }));
      const pictures = new Set<string>();
      for (const pg of g.zones ?? []) walkZones(pg.zones, z => {
        if (z.kind === 'figure' && z.say && z.say.length <= 120) pictures.add(z.id);
      });
      for (const { id, box } of sayZones.current) if (pictures.has(id)) targets.push({ z: id, box });
      english = { view: viewBox(), targets };
    }
    if (parts.length || english) onReadParts?.(parts.map(pt => pt.sents.length), parts.map(pt => pt.no), page.id, parts.map(pt => pt.info), english);
    const pending = g.pendingBookTap;
    delete g.pendingBookTap;
    if (pending && pending.hand === lastHand.current) {
      const at = screenOf([pending.x, pending.y, pending.x, pending.y]);
      if (at) tap(at[0], at[1]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partsKey]);

  return { drawNear, scheduleSharp };
}

export type BookPages = ReturnType<typeof useBookPages>;
