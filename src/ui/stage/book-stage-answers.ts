/** 课页上的答卷和跟学。先按本代摘要选出可点的题，再管理打开、切问、回看和收起，不在铺页时加载题面。 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { paperNotes, type SquareProgress } from '../../schema/book-squares.ts';
import { usePageGrades, pageHelp, type Reveal } from './book-square-grade.ts';
import { attachedCell, bookPlan } from '../../schema/book-activity.ts';
import { currentSquares, firstUnpassed, practicePage } from './book-practice-questions.ts';
import type { TryDraft } from './book-explore-material.tsx';
import type { PaperPlace } from './book-paper-desk.ts';
import { GridVoice } from './book-grid-voice.ts';
import { prosePlaces, type ProseOpen } from './book-prose.tsx';
import { useProseStore } from './book-prose-progress.ts';
import type { BookContacts, BookDesk, BookScene, BookStageProps, Cam } from './book-stage-scene.ts';
import type { BookCamera } from './book-stage-camera.ts';
import type { BookCells } from './book-stage-cells.ts';

export function useBookPractice({
  props: { gridSession, readonly },
  scene: { partsReady, page, geo },
  desk: { pad },
}: {
  props: Pick<BookStageProps, 'gridSession' | 'readonly'>;
  scene: Pick<BookScene, 'partsReady' | 'page' | 'geo'>;
  desk: Pick<BookDesk, 'pad'>;
}) {
  const guides = gridSession && !readonly && partsReady && page?.kind === 'book' && page.layout === 'math' && page.notebook
    ? geo.current?.guides : undefined;
  const practiceZones = geo.current?.practiceZones;
  const available = useMemo(() => guides?.filter(g => practiceZones?.includes(g.id)), [guides, practiceZones]);
  const questions = useMemo(() => available ? practicePage(available) : [], [available]);
  // 允许原书点读时，只有题号和答格接管手指。笔尖仍按整道题的范围判断落笔。
  const onExercise = (x: number, sceneY: number, purpose: 'ink' | 'read') => {
    const contains = ({ box: [l, t, r, b], top, sy }: BookGuideArea) =>
      x >= l && x <= r && sceneY >= top + t * sy && sceneY <= top + b * sy;
    return questions.some(q => contains(q.area) && (purpose === 'ink' || !bookPlan(q.zone)?.paperEntry?.readText));
  };

  const [learning, setLearning] = useState<{ key: string; past?: number[] }>();
  const squares = currentSquares(questions, pad?.id, learning?.key);
  const [writingCell, setWritingCell] = useState('');

  return { squares, questions, setWritingCell, learning, setLearning, writingCell, available, onExercise };
}

export type BookPractice = ReturnType<typeof useBookPractice>;

export function useBookAnswers({
  props: { gridSession, readonly, squarePaused, onSquareFocus, onSquareProgress, onDeskOpen },
  scene: { partsReady, page, geo, geoKey },
  contacts: { lastTap, pen },
  desk: { proseWork, pad, setPaperPlace, paperPlace, padCell },
  camera: { squareFocus, zoom, cam, moveTo, clamp, pageTop, unpickHere },
  practice: { questions, squares, learning, setLearning, writingCell, setWritingCell, available },
  cells: { cellsHere, openPad, closePad, paintCells, nextCell, cellPinyin, leaveDesk },
}: {
  props: Pick<BookStageProps, 'gridSession' | 'readonly' | 'squarePaused' | 'onSquareFocus' | 'onSquareProgress'
    | 'onDeskOpen'>;
  scene: Pick<BookScene, 'partsReady' | 'page' | 'geo' | 'geoKey'>;
  contacts: Pick<BookContacts, 'lastTap' | 'pen'>;
  desk: Pick<BookDesk, 'proseWork' | 'pad' | 'setPaperPlace' | 'paperPlace' | 'padCell'>;
  camera: Pick<BookCamera, 'squareFocus' | 'zoom' | 'cam' | 'moveTo' | 'clamp' | 'pageTop' | 'unpickHere'>;
  practice: Pick<BookPractice, 'questions' | 'squares' | 'learning' | 'setLearning' | 'writingCell'
    | 'setWritingCell' | 'available'>;
  cells: Pick<BookCells, 'cellsHere' | 'openPad' | 'closePad' | 'paintCells' | 'nextCell' | 'cellPinyin'
    | 'leaveDesk'>;
}, scheduleShot: () => void) {
  /** 语文答卷的白板开着没有 */
  const [paperDesk, setPaperDesk] = useState(false);

  const beforeExercise = useRef<{ key: string; page: string; cam: Cam; zoom: 1 | 2 }>();
  const proseOn = !!gridSession && !readonly && partsReady && page?.kind === 'book' && page.layout === 'prose';
  const generation = geo.current?.generation;
  const places = useMemo(() => proseOn ? prosePlaces(geo.current?.zones ?? [], geo.current?.sheets ?? [], geo.current?.outlines) : [], [proseOn, geoKey, geo.current?.revision]);
  const { store: proseStore, query: proseQuery } = useProseStore(gridSession, page?.id, geo.current?.revision, places.length > 0, generation);
  proseWork.current = { places, store: proseStore };
  const [proseOpen, setProseOpen] = useState<ProseOpen>();
  const proseAt = places.find(p => p.key === proseOpen?.key);
  const squareTutor = questions.length || places.length ? gridSession?.tutor : undefined;
  const voicePath = places.length ? 'prose-voice' : 'grid-voice';
  const [voice, setVoice] = useState<GridVoice>();
  useEffect(() => {
    if (!squareTutor) { setVoice(undefined); return; }
    const player = new GridVoice(squareTutor, page?.kind === 'book' && generation ? { b: page.src, generation } : undefined,
      voicePath);
    setVoice(player);
    return () => player.dispose();
  }, [squareTutor, voicePath, geoKey, generation]);
  useLayoutEffect(() => { voice?.pause(Boolean(squarePaused)); }, [voice, squarePaused]);
  const grades = usePageGrades(gridSession, page?.id, geo.current?.revision, questions, generation, page?.kid);
  const groupEl = useRef<HTMLDivElement>(null);
  const squareAt = squares && learning ? squares.keys.indexOf(learning.key) : -1;
  const squarePad = !!pad && !!squares?.cells.includes(pad.id);
  const follow = squareAt >= 0 && voice && squares ? { voice, squares } : undefined;
  const viewed = useRef<{ key: string; progress: SquareProgress }>();

  useLayoutEffect(() => {
    setLearning(undefined);
    setProseOpen(undefined);
    setPaperPlace(undefined);
    viewed.current = undefined;
    window.clearTimeout(lastTap.current?.timer);
    lastTap.current = null;
  }, [geoKey, page?.id]);
  const selected = !follow && !squarePad ? questions.find(q => !q.grid && q.parts.some(p => pad
    ? p.cells.includes(pad.id) : p.key === learning?.key)) : undefined;
  const group = selected?.groups.findIndex(ids => pad && ids.includes(pad.id)) ?? -1;
  const groupIds = squarePad ? squares?.cells : selected?.groups[group];
  // 连线、翻卡和自拟问题的答卷没有印刷空格。仅在打开答卷时用题框定位，不给课本叠一块可写区域。
  const paperCell = (id: string): SceneCell | undefined => {
    const q = questions.find(q => attachedCell(q.zone, id));
    if (!q) return cellsHere().find(c => c.id === id);
    const { top, sy, box: [l, t, r, b] } = q.area;
    return { id, kind: 'blank', box: [l, top + t * sy, r, top + b * sy] };
  };
  // 一页有几十个作答位置。只在打开答卷时展开一次原书格，不在每次采笔时重新扫描整课。
  const paperCells = useMemo(() => {
    if (!pad || !groupIds) return;
    const all = selected?.groups.flat() ?? groupIds;
    const byId = new Map<string, SceneCell>(cellsHere().map(c => [c.id, c]));
    for (const id of all) {
      if (byId.has(id)) continue;
      const extra = paperCell(id);
      if (!extra) return;
      byId.set(id, extra);
    }
    return byId;
  }, [pad, selected, groupIds]);
  // 同一空可能同时关联看图总讲、整组演示和单独一问。答卷优先选这一空的专讲，其次选离作答最近的演示。
  const paperEntry = selected && bookPlan(selected.zone)?.paperEntry;
  const matches = pad && selected ? selected.parts.filter((p, i) => i !== paperEntry?.skipHelp && p.cells.includes(writingCell)).reverse() : [];
  const part = pad ? matches.find(p => p.cells.length === 1) ?? matches[0]
    : selected?.parts.find(p => p.key === learning?.key);
  const writingZone = squarePad ? squares?.area.id : selected?.zone;
  const lessonGuide = selected && !pageTool(selected.zone);
  const area = (follow || squarePad) && squares ? squares.area : selected?.area;
  const script = area?.script.follow;
  const pendingFollow = !pad && area && !script && geo.current?.followZones?.includes(area.id) ? area : undefined;
  // 在同一题里写到一半可以回来看自己的摆法。收起整题或换课后释放教具，不混入原笔和批改凭据。
  const attempts = useMemo(() => new Map<number, TryDraft>(), [area, geoKey, page?.id]);
  const focusArea = area ?? proseAt;
  const squareTop = focusArea && focusArea.top + focusArea.sy * focusArea.box[1];
  squareFocus.current = squareTop;
  useLayoutEffect(() => {
    // 答卷与讲解共用一次课本定位。切换小问、从答卷求助时都不覆盖最初的阅读位置。
    const saved = beforeExercise.current;
    if (squareTop === undefined || !page) {
      beforeExercise.current = undefined;
      if (saved?.key === geoKey && saved.page === page?.id) {
        zoom.current = saved.zoom;
        moveTo(clamp(saved.cam), false);
      }
      return;
    }
    if (saved?.key !== geoKey || saved.page !== page.id) {
      beforeExercise.current = { key: geoKey, page: page.id, cam: { ...cam.current }, zoom: zoom.current };
    }
    zoom.current = 1;
    moveTo(pageTop(squareTop), false);
    onSquareFocus?.(page.id, true);
    return () => onSquareFocus?.(page.id, false);
  }, [geoKey, page?.id, squareTop, onSquareFocus]);
  const squareIndexNow = squarePad && squares ? squares.cells.indexOf(writingCell) : squareAt;
  const squareCell = part ? pad ? writingCell : paperPlace && part.cells.includes(paperPlace.cell) ? paperPlace.cell : part.cells[0] ?? part.key : squares?.cells[squareIndexNow];
  const squareKey = part?.key ?? squares?.keys[squareIndexNow];
  const squareBottom = focusArea && focusArea.top + focusArea.sy * focusArea.box[3];
  const remember = area && grades[area.id].remember;
  // 回翻板书只改变提问时所指的图。保留进度和独立答题记录，不重复写入已示范的格子。
  const reportSquare = useCallback((progress: SquareProgress) => {
    if (!page || !squareCell || !squareKey || squareTop === undefined || squareBottom === undefined) return;
    viewed.current = { key: squareKey, progress };
    onSquareProgress?.({ page: page.id, key: squareKey, square: { cell: squareCell, ...progress }, top: squareTop, bottom: squareBottom });
  }, [page?.id, squareCell, squareKey, squareTop, squareBottom, onSquareProgress]);
  const squareProgress = useCallback((progress: SquareProgress, reveal?: Reveal) => {
    if (!squareCell || !remember) return;
    if (part) pageHelp(part, progress, remember, reveal);
    else remember(squareCell, progress);
    const last = viewed.current;
    const reviewStart = !pad && last?.key === squareKey ? last?.progress.reviewStart : undefined;
    reportSquare(reviewStart === undefined ? progress : { ...progress, reviewStart });
  }, [squareCell, remember, part, reportSquare, squareKey, !!pad]);
  const reviewSquare = (reviewStart?: number) => {
    const last = viewed.current;
    if (last && last.key === squareKey) reportSquare({ ...last.progress, reviewStart });
  };
  useLayoutEffect(() => {
    if (squarePad || (pad && part)) squareProgress({ phase: 'write' });
  }, [squarePad, pad, part, squareProgress]);
  const writeInGroup = (id: string) => {
    if (writingCell === id) squareProgress({ phase: 'write' });
    setWritingCell(id);
  };
  const nextPageGuide = (start: number) => {
    const next = selected?.parts.find(p => p.start === start);
    if (next && part) setLearning({ key: next.key, past: [...(learning?.past ?? []), part.start] });
  };
  const written = (zone: string) => {
    const q = questions.find(q => q.zone === zone);
    if (!q) return false;
    return [...paperNotes(zone), ...q.groups.flat()].some(id => page?.kid.cells?.[id]?.length);
  };
  // 手指轻点在等双击或等书页材料时，新的明确操作优先。
  const cancelBookTap = () => {
    window.clearTimeout(lastTap.current?.timer);
    lastTap.current = null;
    if (geo.current) {
      delete geo.current.pendingBookTap;
      delete geo.current.pendingPad;
    }
  };
  const openQuestion = (zone: string) => {
    if (pen.current) return;
    cancelBookTap();
    const q = questions.find(q => q.zone === zone);
    if (!q) return;
    // 混合答卷的铅笔画在附卷那一问，原书格仍从本格进。
    const ids = q.groups.slice(bookPlan(zone)?.paperEntry?.pencilFrom).flat();
    const cell = paperCell(ids.find(id => !grades[zone].passed.includes(id)) ?? ids[0]);
    if (cell) openPad(cell, true);
  };
  /** 书上的题号接着第一处还没过的空。答卷上点题号，先讲孩子正在写的那一格。 */
  const learnNumber = (zone: string, place?: PaperPlace, start?: number) => {
    if (!page || pen.current) return;
    cancelBookTap();
    voice?.unlock();
    viewed.current = undefined;
    if (padCell.current) closePad();
    setPaperPlace(place);
    const q = questions.find(q => q.zone === zone);
    if (!q) return;
    const current = start !== undefined ? q.parts.find(p => p.start === start) :
      q.grid && place ? q.parts.find(p => p.cells.includes(place.cell)) : pad && part?.zone === zone ? part : undefined;
    const entry = current ?? firstUnpassed(q.parts, grades[zone].passed);
    unpickHere(true);
    setLearning({ key: entry.key });
  };
  const openProse = (open: ProseOpen) => {
    if (!page || pen.current) return;
    cancelBookTap();
    voice?.unlock();
    unpickHere(true);
    if (padCell.current) closePad();
    setProseOpen(open);
  };
  const closeProse = () => {
    setProseOpen(undefined);
    // 刚说完就收起时，印已经盖好，还没取回来
    if (proseAt?.prose.task.kind === 'oral') void proseStore.load();
    scheduleShot();
  };
  // 互动题配齐以后,哪些格归答卷才定下来
  useEffect(() => { if (places.length || available) paintCells(); }, [places, available]);
  // 一页上几十个格，写完一笔才重找一次
  const following = useMemo(() => pad && !groupIds ? nextCell(pad) : undefined, [pad, page?.kid.cells, groupIds, places]);
  const padPinyin = useMemo(() => pad ? cellPinyin(pad) : undefined, [pad]);
  const onDesk = !!pad && !groupIds || paperDesk;
  useEffect(() => {
    if (!onDesk) return;
    onDeskOpen?.(true);
    return () => {
      onDeskOpen?.(false);
      // 开着白板改点了数学题的空:换成答卷，窗底不再占着
      if (padCell.current) leaveDesk();
    };
  }, [onDesk, onDeskOpen]);
  // 题号内切到别的小问再写，仍落在该问的第一个待填格。答卷上求助则回原笔和原缩放。
  const writeHere = part?.cells.length && paperEntry?.writeButton ? () => {
    const id = paperPlace?.cell ?? part.cells.find(c => !grades[part.zone].passed.includes(c)) ?? part.cells[0];
    const cell = paperCell(id);
    if (!cell) return;
    setLearning(undefined);
    openPad(cell, !paperPlace);
  } : undefined;
  const closeLesson = () => {
    setLearning(undefined);
    const cell = paperPlace && paperCell(paperPlace.cell);
    if (cell) openPad(cell);
  };

  return {
    setPaperDesk,
    pendingFollow, closeLesson, focusArea, cancelBookTap, places, openProse, part, selected, squareKey, viewed,
    squareIndexNow, groupEl, generation, area, written, learnNumber, openQuestion, grades, proseStore, proseAt,
    proseOpen, proseQuery, voice, setProseOpen, closeProse, lessonGuide, script, writeHere, attempts,
    reviewSquare, nextPageGuide: paperPlace && paperEntry?.singleHelp ? undefined : nextPageGuide,
    squareProgress, follow, squareAt, writingZone, paperCells, groupIds,
    writeInGroup, padPinyin, following
  };
}

export type BookAnswers = ReturnType<typeof useBookAnswers>;
