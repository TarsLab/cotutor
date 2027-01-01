/** 把一节课里变化的内容同步到已经铺好的纸上。处理老师新指的位置、孩子笔迹、朗读跟随、翻日和转屏。 */
import { captureBottom, frameBox, hwGeo, type Box } from './book-geometry.ts';
import { useEffect, useMemo, useRef } from 'react';
import { BOOK_W } from '../../chalk/index.ts';
import { paperBox, restorePhotoY } from '../../board/photo-strip.ts';
import { READ_IDLE_MS, LOOK_TOP_PX, type Cam } from './book-stage-scene.ts';
import type { BookCanvas, BookContacts, BookNavigation, BookScene, BookStageProps } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookCells } from './book-stage-cells.ts';
import type { BookLayers } from './book-stage-layers.ts';
import type { BookReading } from './book-stage-reading.ts';
import type { BookAnswers } from './book-stage-answers.ts';
import type { BookPages } from './book-stage-pages.ts';

export function useBookSync({
  props: { read, readonly, lesson, past, go },
  scene: { geo, geoKey, phase, page, strip, stripInk, photoSpace, setGeoRev, latest },
  canvas: { landscape, svg, view },
  nav: { readOn, hearOn, readNow, canTurn },
  contacts: { lastHand, touchId, pen, gesture, lastTap },
  camera: { zoom, cam, lookedN, pendingFrame, moved, squareFocus, glide, viewBox, moveTo, clamp, vsize, apply,
    goStrip, goMarks, goCard, goLook, camFor, hanziTell, deskHeight, settled, pageTop, viewScale, landscapeCam,
    focusCam, reportTimer },
  cells: { cellsRev, paintCells, deskCam, closePad, revealCell },
  layers: { ink, sInk, paintTeacher, paintPast, paintInk, teacherKey, stripKeyRef, paintStrip },
  reading: { readPrevK, paintRead, speakingBoxes },
  answers: { pendingFollow, closeLesson, focusArea },
  pages: { scheduleSharp },
}: {
  props: Pick<BookStageProps, 'read' | 'readonly' | 'lesson' | 'past' | 'go'>;
  scene: Pick<BookScene, 'geo' | 'geoKey' | 'phase' | 'page' | 'strip' | 'stripInk' | 'photoSpace' | 'setGeoRev'
    | 'latest'>;
  canvas: Pick<BookCanvas, 'landscape' | 'svg' | 'view'>;
  nav: Pick<BookNavigation, 'readOn' | 'hearOn' | 'readNow' | 'canTurn'>;
  contacts: Pick<BookContacts, 'lastHand' | 'touchId' | 'pen' | 'gesture' | 'lastTap'>;
  camera: Pick<BookCamera, 'zoom' | 'cam' | 'lookedN' | 'pendingFrame' | 'moved' | 'squareFocus' | 'glide'
    | 'viewBox' | 'moveTo' | 'clamp' | 'vsize' | 'apply' | 'goStrip' | 'goMarks' | 'goCard' | 'goLook'
    | 'camFor' | 'hanziTell' | 'deskHeight' | 'settled' | 'pageTop' | 'viewScale' | 'landscapeCam'
    | 'focusCam' | 'reportTimer'>;
  cells: Pick<BookCells, 'cellsRev' | 'paintCells' | 'deskCam' | 'closePad' | 'revealCell'>;
  layers: Pick<BookLayers, 'ink' | 'sInk' | 'paintTeacher' | 'paintPast' | 'paintInk' | 'teacherKey'
    | 'stripKeyRef' | 'paintStrip'>;
  reading: Pick<BookReading, 'readPrevK' | 'paintRead' | 'speakingBoxes'>;
  answers: Pick<BookAnswers, 'pendingFollow' | 'closeLesson' | 'focusArea'>;
  pages: Pick<BookPages, 'scheduleSharp'>;
}, scheduleShot: () => void) {
  const revealedKey = (page?.kid.revealed ?? []).join('\n');

  // 摘要没有跟学分句。只取点中的题，迟到的讲稿不能让上一题重新开口。
  useEffect(() => {
    const g = geo.current;
    if (!pendingFollow || !g?.loadGuide) return;
    let active = true;
    void g.loadGuide(pendingFollow.id).then(() => {
      if (active && g === geo.current && !pendingFollow.script.follow) closeLesson();
    });
    return () => { active = false; };
  }, [pendingFollow, geoKey]);
  // 从手动观察回到朗读时，音轨常在第一句起点前几十毫秒。以原书已经点亮的句子取景。
  const focusReading = () => {
    const { on, read:r } = readNow.current;
    if (!on || !r || r.k < 0) return false;
    const say = speakingBoxes(r);
    if (!say.length) return false;
    const vb = viewBox(), h = vb[3] - vb[1];
    const top = Math.min(...say.map(b=>b[1])), bottom = Math.max(...say.map(b=>b[3]));
    const withArt = zoom.current === 1 ? landscape.current?.readingTop(top, bottom, h) : undefined;
    if (withArt !== undefined) {
      if (Math.abs(vb[1] - withArt) > 1) moveTo(clamp({ ...cam.current, cy: withArt + h / 2 }), true);
      return true;
    }
    if (top >= vb[1] && bottom <= vb[3] - h * 0.2) return true;
    const c = cam.current, [, vh] = vsize();
    // 末段在下一页页首时把高亮放在视口下半部，上面留给井口或城镇。
    const ending = zoom.current === 1 && landscape.current?.ending(top);
    moveTo(clamp({ ...c, cy: ending ? bottom - h * .19 : top - (vh * 0.15) / c.s + vh / 2 / c.s }), true);
    return true;
  };
  const readKey = JSON.stringify([readOn, hearOn, read ?? null]);
  useEffect(() => {
    if (phase !== 'ready') return;
    paintRead();
    const r = readNow.current.read, prev = readPrevK.current;
    const now = readOn && r && r.k >= 0 ? `${r.k}.${r.s ?? 0}.${r.pdfPage ?? ''}` : '';
    readPrevK.current = now;
    if (readonly || !readOn || !r || r.k < 0 || now === prev || r.mode === 'paused') return;
    // 主动从题名开读或换段要带到起点。播放中自己滚动仍留给孩子看。
    if (r.reader && r.mode === 'loading') lastHand.current = -Infinity;
    if (performance.now() - lastHand.current < READ_IDLE_MS || landscape.current?.observation() !== undefined) return;
    focusReading();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readKey, phase]);

  // ---- 状态变了(页面落好了老师的动作、孩子做的事):记号、笔画照新的摆;老师新「看」了一处就把窗移过去,孩子手上动着就等他停 ----
  const teacherNow = JSON.stringify([page?.teacher, revealedKey, lesson.said ?? 0]);
  // 一句里新指的几处合起来看。旧记号变淡、孩子手动挪窗和续课时不再追过去。
  const pointed = page?.kind === 'photo' ? page.teacher.marks.filter(m => m.at !== undefined) : [];
  const newest = pointed.filter(m => m.at === pointed.at(-1)?.at);
  const markKey = JSON.stringify(newest);
  const lastMark = useRef(markKey);
  const writingKey = strip && page?.kind === 'photo' && strip.items.at(-1)?.kind === 'write' ? JSON.stringify(strip.items) : '';
  const lastWriting = useRef({ key: writingKey, count: strip?.items.length ?? 0 });
  const ringsNow = JSON.stringify(page?.kid.rings?.map((r) => [r.id, r.old]));
  useEffect(() => { scheduleShot(); }, [ringsNow]);
  // 回拖会在两份笔画数相同、位置不同的快照之间跳转。
  const inkNow = readonly ? JSON.stringify(page?.kid.ink) : page?.kid.ink.length;
  const stripNow = JSON.stringify([strip, readonly ? stripInk : stripInk?.length, page?.kid.turns, canTurn]);
  const cells = page?.kid.cells;
  const cellsNow = JSON.stringify(cells ?? {});
  // 首页只更新视窗时，跨窗消息也会复制整份原笔。原页入口复用内容相同的笔迹，
  // 空表与尚未提供笔迹分开。写字、批改和交卷仍用当前状态。
  const markInk = useMemo(() => cells, [page?.id, cellsNow, !!cells]);
  const cellsKey = useRef('');
  useEffect(() => {
    const g = geo.current;
    if (!g || g.key !== geoKey || phase !== 'ready') return;
    if (g.hw && page?.kind === 'photo') {
      const prev = g.hw.space, nextSpace = photoSpace(g.hw.paper);
      if (prev?.after !== nextSpace?.after || prev?.height !== nextSpace?.height) {
        const paper = g.hw.paper;
        g.hw = hwGeo(page, paper, nextSpace);
        g.height = g.hw.tail;
        g.sheets.forEach((sh, i) => {
          sh.top = paperBox(nextSpace, paper.boxes[i])[1];
          g.base.get(sh.n)!.style.top = `${sh.top}px`;
        });
        const top = g.hw.origin, height = g.height - top;
        svg.current?.setAttribute('viewBox', `0 ${top} ${BOOK_W} ${height}`);
        if (svg.current) svg.current.style.height = `${height}px`;
        cam.current = clamp({ ...cam.current, cy: restorePhotoY(cam.current.cy, prev, nextSpace) });
        svg.current?.querySelector('.bk-teacher')?.replaceChildren();
        paintTeacher(lesson);
        paintPast();
        paintInk();
        setGeoRev(n => n + 1);
        apply();
      }
    }
    if (teacherKey.current !== teacherNow) { teacherKey.current = teacherNow; paintTeacher(lesson); scheduleShot(); }
    if (cellsKey.current !== cellsNow) { cellsKey.current = cellsNow; cellsRev.current++; paintCells(); scheduleShot(); }
    const want = page?.kid.ink ?? [];
    if (readonly || want.length !== ink.current.length || want.some((st, i) => st.length !== ink.current[i]?.length)) { ink.current = want.map((st) => st.slice()); paintInk(); scheduleShot(); }
    // 白纸条:换了一条、东西变了、孩子在上面画的变了就重摆
    const sk = JSON.stringify([strip, stripInk ?? [], page?.kid.turns, canTurn]);
    const stripId = strip?.key ?? '';
    const opened = stripId !== stripKeyRef.current.split('|')[0];
    if (sk !== stripKeyRef.current.slice(stripKeyRef.current.indexOf('|') + 1)) {
      stripKeyRef.current = `${stripId}|${sk}`;
      sInk.current = (stripInk ?? []).map(st => st.slice());
      paintStrip();
      scheduleShot();
    }
    const L = lesson.look;
    const newLook = L && L.n !== lookedN.current;
    const newMark = markKey !== lastMark.current && newest.length && !readonly;
    const count = strip?.items.length ?? 0;
    const newWriting = writingKey && lastWriting.current.key !== writingKey && count >= lastWriting.current.count;
    lastMark.current = markKey;
    lastWriting.current = { key: writingKey, count };
    const busy = touchId.current !== null || pen.current;
    if ((!newest.length && pendingFrame.current?.kind === 'marks') || (!strip && pendingFrame.current?.kind === 'strip')) pendingFrame.current = null;
    if (!L) lookedN.current = -1;
    else if (newLook) lookedN.current = L.n;
    if (focusArea) return;
    if (strip && ((!readonly && newWriting) || (!newMark && ((newLook && strip.key === L.label) || (!readonly && opened))))) {
      if (busy) pendingFrame.current = { kind: 'strip', box: strip.box };
      else goStrip(strip.box);
    } else if (newMark) {
      const boxes = newest.map(m => paperBox(g.hw?.space ?? null, m.box));
      const box: Box = [Math.min(...boxes.map(b => b[0])), Math.min(...boxes.map(b => b[1])),
        Math.max(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
      if (busy) pendingFrame.current = { kind: 'marks', box };
      else goMarks(box);
    } else if (newLook) {
      if (busy) pendingFrame.current = { box: L.box, rows: L.rows, card: L.card };
      else if (L.card) { if (!readonly) goCard(L.box, L.card.first); }
      else goLook(frameBox(L.box, g.sheets), L.box, L.rows);
    }
    // 录像:孩子的窗跟着
    if (readonly && lesson.view) moveTo(camFor(lesson.view), false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherNow, inkNow, cellsNow, lesson.look?.n, lesson.view?.join(','), phase, geoKey, stripNow, !!focusArea]);

  // 作业本:以前的记号到了、换了一天就重画(只看,和这一节的状态无关)
  const pastNow = page?.kind === 'photo' && page.day ? JSON.stringify(page.photos.map((ph) => past?.[ph.src] ?? null)) : '';
  useEffect(() => {
    if (!geo.current || geo.current.key !== geoKey || phase !== 'ready') return;
    paintPast();
    if (pastNow) scheduleShot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pastNow, geoKey, phase]);

  // 老师写了一张田字格、收了:告诉页面它贴在哪(页面等着它摆卡)
  useEffect(() => { hanziTell(); }, [lesson.hanzi]);

  // 换了一课、重新铺了页,格的位置都变了,白板收起
  useEffect(() => () => {
    if (!deskHeight.current) return;
    deskHeight.current = 0;
    deskCam.current = undefined;
    closePad(true);
  }, [geoKey]);

  // 作业本:页面要去哪一天(目录上点的):滚到那一天的分割线,当孩子自己挪的(停下来报窗)
  const goN = useRef(go?.n ?? 0);
  useEffect(() => {
    const hw = geo.current?.hw;
    if (!go || go.n === goN.current || phase !== 'ready') return;
    const at = page?.kind === 'courseware' ? geo.current?.sheets.find(sh => sh.n === Number(go.day)) : hw?.days.find((d) => d.day === go.day);
    if (!at) return;
    goN.current = go.n;
    const [vw, vh] = vsize();
    const s = (vw / BOOK_W) * zoom.current;
    moveTo(clamp({ s, cx: cam.current.cx, cy: at.top - LOOK_TOP_PX / s + vh / 2 / s }), true);
    moved.current = true;
    settled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go?.n, phase, geoKey]);

  useEffect(() => {
    let previous: [number, number] | undefined;
    // 转走前那个方向的窗。转过去以后窗没再被孩子或老师挪过(cam 还是转屏时摆的那个)，转回来就照原样还原。
    let back: { wide: boolean; from: Cam; after: Cam; key: string | undefined } | null = null;
    const same = (a: Cam, b: Cam) => Math.abs(a.cx - b.cx) < 1e-6 && Math.abs(a.cy - b.cy) < 1e-6 && Math.abs(a.s - b.s) < 1e-9;
    const ro = new ResizeObserver(() => {
      const size = vsize();
      if (squareFocus.current !== undefined) {
        zoom.current = 1;
        moveTo(pageTop(squareFocus.current), false);
        previous = size;
        return;
      }
      if (readonly && latest.current.view) {
        moveTo(camFor(latest.current.view), false);
      } else {
        // 窗和白板各自量尺寸，谁先收到转屏不一定。先按新高度让出当前格，再判断孩子是否把格子滚走了。
        const desk = deskHeight.current && view.current?.parentElement?.querySelector('.bk-cell-desk .bk-blank-desk');
        if (desk) {
          cancelAnimationFrame(glide.current);
          deskHeight.current = desk.getBoundingClientRect().height;
        }
        const c = cam.current, hw = geo.current?.hw;
        const flipped = !!previous && (size[0] > size[1]) !== (previous[0] > previous[1]);
        const untouched = !!back && same(c, back.after) && back.key === geo.current?.key;
        let artTop: number | undefined;
        if (flipped && size[0] > size[1] && zoom.current === 1 && landscape.current) {
          artTop = landscape.current.manualTop(c.cy, previous![1] / c.s);
          // 同一句中途转屏不会触发下一次高亮。用新窗的高度重新找这一句旁边的画。
          const { on, read } = readNow.current;
          // 刚点“接着读”时，转屏可能先于播放状态到达。暂停在句中也要把原来的高亮留在窗内。
          const paused = read?.mode === 'paused' && read.reader?.state !== 'done' && !read.whole;
          if (artTop === undefined && on && (read?.mode === 'playing' || paused) && !gesture.current &&
              performance.now() - lastHand.current >= READ_IDLE_MS) {
            const say = speakingBoxes(read);
            if (say.length) artTop = landscape.current.readingTop(Math.min(...say.map(b => b[1])),
              Math.max(...say.map(b => b[3])), size[1] / viewScale(size[0]), true);
          }
        }
        const framed = artTop !== undefined ? clamp({ ...c, cy: artTop + size[1] / (2 * viewScale(size[0])) })
          : flipped ? landscapeCam() : undefined;
        // 随读平移还没走完就转屏时，旧帧仍带着竖屏的比例和页顶，不能盖回刚取好的横屏画面。
        if (framed) cancelAnimationFrame(glide.current);
        if (!framed && flipped && untouched && back!.wide === size[0] > size[1]) {
          cam.current = clamp(back!.from);
          if (desk) revealCell(true);
          back = null;
          apply();
          moved.current = true;
          settled();
          previous = size;
          return;
        }
        let anchor: Box | undefined;
        if (previous && hw?.cards.length && flipped) {
          const halfW = previous[0] / (2 * c.s), halfH = previous[1] / (2 * c.s);
          const visible = hw.cards.filter(({ box: b }) => b[0] < c.cx + halfW && b[2] > c.cx - halfW && b[1] < c.cy + halfH && b[3] > c.cy - halfH);
          const look = latest.current.look;
          anchor = visible.find(({ box: b }) => look?.card && b.every((v, i) => v === look.box[i]))?.box;
          if (!anchor && !geo.current!.sheets.some(sh => sh.top <= c.cy && c.cy <= sh.top + sh.height)) {
            const distance = (b: Box) => Math.hypot((b[0] + b[2]) / 2 - c.cx, (b[1] + b[3]) / 2 - c.cy);
            anchor = visible.sort((a, b) => distance(a.box) - distance(b.box))[0]?.box;
          }
        }
        // 在册底转屏仍看得到续拍按钮，读照片时则留在原处。
        const from = previous && hw?.more && Math.abs((captureBottom(hw, previous[1], c.s) - c.cy) * c.s - previous[1] / 2) < 1
          ? { ...c, cy: hw.tail } : c;
        cam.current = framed ?? (anchor ? focusCam(anchor, false) : clamp(from));
        if (desk) revealCell(true);
        // 同一方向里窗大小又变(Safari 工具栏收放)，没被挪过就接着记；转了方向就记下转走前的窗
        if (flipped) back = { wide: previous![0] > previous![1], from: { ...from }, after: { ...cam.current }, key: geo.current?.key };
        else if (back && untouched) back = { ...back, after: { ...cam.current } };
        else back = null;
        apply();
        if (previous && !readonly && geo.current) { moved.current = true; settled(); }
        else scheduleSharp();
      }
      previous = size;
    });
    if (view.current) ro.observe(view.current);
    return () => { ro.disconnect(); cancelAnimationFrame(glide.current); window.clearTimeout(reportTimer.current); window.clearTimeout(lastTap.current?.timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readonly]);
  return { markInk, focusReading };
}
