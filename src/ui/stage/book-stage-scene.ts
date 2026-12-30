/** 课本舞台的公开接口与每次挂载的共享状态。铺页、动画和手势跨越多次渲染，异步回调从 ref 读当前画面。 */
import { sourceKey, tocAreas, type Box, type Geo } from './book-geometry.ts';
import type { StagePast } from './book-annotations.ts';
import { useEffect, useRef, useState } from 'react';
import type { LandscapeHandle } from './book-landscape.tsx';
import { BOOK_ASPECT, BOOK_TOC, BOOK_W, type SayZone, type ReadPart, type ReadPartInfo, type SceneCell } from '../../chalk/index.ts';
import { type homeworkPaper, lessonPage, lessonStrip } from '../../board/lesson.ts';
import { photoStripSpace } from '../../board/photo-strip.ts';
import { stripLayout } from '../../board/strip.ts';
import { PEN_ASKS, type Lesson, type PhotoSpace } from '../../schema/index.ts';
import type { FromStage as StageEvent } from './protocol.ts';
import { bindBookActivities } from '../../schema/book-activity.ts';
import type { PaperPlace } from './book-paper-desk.ts';
import type { bookRub } from './book-pencil.ts';
import type { ProsePlace } from './book-prose.tsx';
import type { ProseStore } from './book-prose-progress.ts';
import type { EnglishTarget, GridSession, LandscapeEvent, LandscapeFrame, StageLearned, StagePreview, StageRead, StageRing } from './protocol.ts';
import type { BookInkEdit } from '../../schema/index.ts';
export type { StagePast } from './book-annotations.ts';

/** 页面经它叫舞台:「给老师看」(先交窗里的图)、导一张小图(话题的预览图) */
export interface BookStageHandle {
  landscape(frame: LandscapeFrame): void;
  submit(): void;
  practiceShot(base: string, key: string): string | undefined;
  peek(): void;
  /** 页面把点字的卡收了:不再跟着那个字、不再标着它 */
  unpick(): void;
}

export interface BookStageProps {
  /** 这节课(换了一节才重来) */
  id: string;
  /** 一节课此刻的样子(页面落好了老师念过的那几句的动作) */
  lesson: Lesson;
  /** 只看录像 */
  readonly?: boolean;
  hand?: 'left' | 'right';
  avatar?: Box;
  /** 试用(电脑上):能落笔时鼠标当笔,不能落笔时还是当手指(拖着滚、点字) */
  mousePen?: boolean;
  /** 孩子落了一笔(场景坐标);strip = 落在开着的白纸条上 */
  onStroke(pts: [number, number][], strip?: string, ring?: StageRing): void;
  /** 白纸条里的方向盘转了一格(键 <白纸条>#<第几样>,转到多少度) */
  onTurn?(item: string, deg: number): void;
  /** 孩子擦掉了自己画的 */
  onWipe(): void;
  /** 「给老师看」:窗里的图先交(onShot),再说交了 */
  onSubmit(image?: string): void;
  paper?: { job: string; page: string };
  onPaper?(job: string, page: string, image: string): void;
  /** 课本的目录上能点的那几项(场景坐标)和按下去铺的颜色，录像照样铺 */
  toc?: { color: string; entries: { title: string; box: Box }[] } | null;
  /** 「学到这儿」的线停在哪:落在这一课的页上就在那道题下面画一条红线。只看，不接手指 */
  learned?: StageLearned | null;
  /** 这一课后面还有一课(页面照目录算的):最后一页下面摆一行「下一课」 */
  next?: { title: string; k?: string } | null;
  /** 作业本:滚到那一天(目录上点的);n 变了才滚 */
  go?: { day: string; n: number } | null;
  /** 作业本:窗停在哪一天(YYYY-MM-DD;白纸是今天) */
  onDay?(day: string, visible: string[], older?: string): void;
  /** 作业本最后那张白纸上按了拍照(camera)/ 从相册选 */
  onCapture?(camera: boolean): void;
  /**
   * 作业本:照片上以前的话题留下的记号(键是照片的 src;坐标是这张照片自己的,宽 1000、左上角起;src/runtime/homework.ts 的 homeworkPast)。
   * 垫在这一节老师的那层下面画,只看:擦不掉、不变旧、不收;交给老师的窗图里也有(新的那些)
   */
  past?: Readonly<Record<string, StagePast>> | null;
  /** 目录上点中了一项、一课最后那一行的「下一课」(页面先翻过去,再报给服务端) */
  onOpen?(title: string): void;
  /** 点中了一个字(页面弹田字格);py = 课本上这个字印着的拼音 */
  onPick?(text: string, at: Box | null, py?: string): void;
  /** 老师写的田字格(lesson.hanzi 的第 n 张)贴着的那一处在屏幕上挪到了哪;null = 出了窗(或没有贴着哪) */
  onHanziAt?(n: number, at: Box | null): void;
  /** 点中的那个字在屏幕上挪到了哪;null = 卡该收了 */
  onPickAt?(at: Box | null): void;
  /** 在田字格(或填空)里写了一笔、擦掉了:格的 id、这一格现在的笔画(格里的坐标)、照着写的字、是不是填空 */
  onCell?(id: string, strokes: [number, number][][], model: string | null, blank: boolean, grading?: boolean): void;
  gridSession?: GridSession;
  squarePaused?: boolean;
  onSquareProgress?(frame: Omit<Extract<StageEvent, { type: 'squareProgress' }>, 'source' | 'type'>): void;
  onProseProgress?(frame: Omit<Extract<StageEvent, { type: 'proseProgress' }>, 'source' | 'type'>): void;
  onSquareFocus?(page: string, active: boolean): void;
  /** 书上写字、语文答卷的白板开了、收了 */
  onDeskOpen?(open: boolean): void;
  /** 老师的学科色(按着的那一格) */
  color?: string;
  /** 点开了一块盖住的(遮、盖) */
  onReveal?(text: string): void;
  /** 点读:这一页能点读就给(k / s = 在读第几块第几截,-1 没在读;mode = playing / loading / paused;whole = 整块读完了;zone = 在念分块里的哪一块;clauses = 轻点一截能读);不给 = 不点读 */
  read?: StageRead | null;
  onEditInk?(page: string, target: string, op: BookInkEdit['op'], strokes?: [number, number][][]): void;
  onReader?(page: string, k?: number): void;
  onLandscape(event: LandscapeEvent): void;
  /** 轻点了第 k 块第 s 截:这一课分好的几块各几截(parts)、各是标题 0 还是第几段(nos) */
  onRead?(k: number, s: number, parts: number[], nos: number[], page: string, info: ReadPartInfo[]): void;
  /** 这一课点读的几块算好了(文字层拉下来以后):各几截、各是第几段;页面的 ▶ 没点过截也能从标题读起 */
  onReadParts?(parts: number[], nos: number[], page: string, info: ReadPartInfo[], english?: { view: Box; targets: EnglishTarget[] }): void;
  /** 点读一块:单击落到写了念法的一块(分块的 say;id 是块的 id、label 是它的叫法);页面念、停 */
  onHear?(id: string, label: string): void;
  /** 语文朗读气泡要立即知道停在哪一篇，整窗上报仍等手势结束一会儿再发。 */
  onReadWindow?(page: string, box: Box): void;
  /** 孩子挪完窗停下来的地方(场景坐标 [左, 上, 右, 下]) */
  onView?(box: Box, space?: PhotoSpace): void;
  /** 窗停下来以后(老师移完、孩子挪完、落了笔、刚铺好)窗里那一块的图(jpeg data URL):老师下一轮看得见孩子眼前的课本 */
  onShot?(box: Box, image: string, space?: PhotoSpace): void;
  /** 首页半开的内页。课本交窗中央的物理页码，其他页交画好的窗图。 */
  onPreview?(preview: StagePreview): void;
  onMaterial?(page: string, revision: string, generation?: string): void;
  onError(message: string): void;
}

/** 收掉的记号淡出多久(同 stage.css 的 .bk-gone) */
export const MARK_GONE_MS = 450;
/** 点读读到窗外的一块:孩子这么久没动过手才把窗挪过去 */
export const READ_IDLE_MS = 4000;
/** 正在读的那一句的框往外多铺一点(场景坐标) */
export const SAY_PAD = 3;
/** 动了多少像素以内算轻点 */
export const TAP_PX = 10;
/** 窗滑过去多久;远过三屏直接到 */
export const GLIDE_MS = 600;
/** 老师的「看」滚过去时,那一块上面留多少像素(顶栏浮在板上) */
export const LOOK_TOP_PX = 64;

/** 目录:手指按住多久才铺那一行(刚滚起来的不闪);松手后那一行停多久再翻过去 */
export const TOC_PRESS_MS = 80, TOC_HOLD_MS = 250;
/** 一课最后一页下面「下一课」那一行:离页多远、这一截多高(场景坐标;窗能多往下滚这么多) */
export const NEXT_GAP = 44, NEXT_H = 170;

/** 窗:中心(场景坐标)与倍数(一个场景单位多少 CSS 像素) */
export interface Cam { cx: number; cy: number; s: number }

/** 白纸页多高(一张 A4 那么高;白纸条摆得多就跟着长) */
const WHITE_H = BOOK_W * BOOK_ASPECT;

export function useBookScene(props: BookStageProps) {
  const { lesson, toc, next, read, readonly } = props;

  const view = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sharp = useRef<HTMLCanvasElement>(null);
  const landscape = useRef<LandscapeHandle>(null);
  const geo = useRef<Geo | null>(null);
  // 一个舞台窗口同时只铺一课。题面跟着已接收的课页切换，迟到的网络响应不会另改题库。
  useEffect(() => bindBookActivities(() => geo.current?.activities), []);
  const cam = useRef<Cam>({ cx: BOOK_W / 2, cy: 400, s: 1 });
  /** 孩子的笔画(这一页的;页面发来的状态为准,落笔时先在这里画上) */
  const ink = useRef<[number, number][][]>([]);
  /** 开着的白纸条上孩子的笔画 */
  const sInk = useRef<[number, number][][]>([]);
  const glide = useRef(0);
  const settle = useRef(0);
  const sharpTask = useRef<{ cancel(): void } | null>(null);
  /** 跟踪第一根手指，用按下的位置区分轻点与拖动 */
  const touchId = useRef<number | null>(null);
  const gesture = useRef<{ kind: 'tap' | 'pan' | 'landscape'; dismiss: boolean; x0: number; y0: number; cam0: Cam; slide?: (dx: number) => void } | null>(null);
  const moved = useRef(false);
  const squareFocus = useRef<number>();
  const proseWork = useRef<{ places: ProsePlace[]; store: ProseStore }>();
  /** 窗的大小:页宽铺满(1)、两倍(2) */
  const zoom = useRef<1 | 2>(1);
  /** 拖的最后几个点(松手算惯性) */
  const trail = useRef<{ t: number; x: number; y: number }[]>([]);
  /** 手指轻点了一下,等着看是不是双击 */
  const lastTap = useRef<{ t: number; x: number; y: number; timer: number } | null>(null);
  /** 笔:正在画的一笔 */
  const pen = useRef<({ pointer: number; surface: Element } & (
    { rub: ReturnType<typeof bookRub> } |
    { pts: [number, number][]; el: SVGPathElement; x0: number; y0: number; dismiss: boolean; ok: boolean;
      ringPage: string | null; temporary?: SVGGElement | null }
  )) | null>(null);
  /** 孩子手上动着的时候记着老师最后指的地方，手停了再去。 */
  const pendingFrame = useRef<{ box: Box; rows?: Box[]; card?: { first: boolean }; kind?: 'marks' | 'strip' } | null>(null);
  /** 移过窗的那一次「看」(look.n):同一次不再移 */
  const lookedN = useRef(-1);
  const [phase, setPhase] = useState<'loading' | 'ready'>('loading');
  /** 铺过几回页:分割线、白纸照 geo 画,换了一份(照片多了一张也算)要重画;照片页铺得快,loading 和 ready 同一下,phase 不变 */
  const [, setGeoRev] = useState(0);
  const [marks, setMarks] = useState(0);

  const page = lessonPage(lesson);
  /** 最新的状态(铺页是异步的,铺好时照最新的摆) */
  const latest = useRef(lesson);
  latest.current = lesson;
  const open = page?.open ?? [];
  /** 课本的目录:只能滚和点一项翻过去 */
  const tocOn = page?.kind === 'book' && page.title === BOOK_TOC && Boolean(toc?.entries.length);
  const tocNow = useRef<{ on: boolean; color: string; areas: ReturnType<typeof tocAreas> }>({ on: false, color: '', areas: [] });
  tocNow.current = { on: tocOn, color: toc?.color ?? '#1c7ed6', areas: tocOn && toc ? tocAreas(toc.entries) : [] };
  // 一课最后一页下面的「下一课」随这节课的导航显示
  const nextOn = page?.kind === 'book' && page.title !== BOOK_TOC && Boolean(next?.title);
  const nextNow = useRef(false);
  nextNow.current = nextOn;
  const nextEl = useRef<HTMLDivElement>(null);
  /**
   * 能落笔:课本、练习册、照片页上随时(目录除外;作业本以前那天的照片只看,inkHere 管);白纸页老师请了用笔才能。
   * 照片页原先也要老师请了才能画,孩子拿笔在自己的作业上圈、画,落下去全成了点字(2026-12-05 检查作业实测)
   */
  const canMark = !tocOn && (page?.kind === 'book' || page?.kind === 'workbook' || page?.kind === 'photo' || page?.kind === 'courseware' || open.some((o) => PEN_ASKS.includes(o)));
  /** 轻点一个字就点中它:只在老师请着点([[请 点]])时;平时要长按(canLong:目录、小课堂以外都行,数学、科学、练习册、照片也是) */
  const canPick = !tocOn && open.includes('点');
  const canLong = !tocOn && Boolean(page) && page?.kind !== 'lecture';
  const revealedKey = (page?.kid.revealed ?? []).join('\n');
  /** 开着的白纸条:排好的样子;孩子在上面画的、转的 */
  const strip = lessonStrip(lesson);
  const stripLay = strip ? stripLayout(strip) : null;
  /** 白纸页的高:白纸条摆得比一张纸长就跟着长 */
  const whiteH = Math.max(WHITE_H, (stripLay?.rect[3] ?? 0) + 40);
  const geoKey = sourceKey(page, whiteH);
  const [paperN, setPaperN] = useState(0);
  const [visibleSheets, setVisibleSheets] = useState<number[]>([]);
  const [writing, setDrawing] = useState(false);
  const latestStrip = useRef<{ key: string; lay: ReturnType<typeof stripLayout> } | null>(null);
  latestStrip.current = strip && stripLay ? { key: strip.key, lay: stripLay } : null;
  const photoSpace = (paper: ReturnType<typeof homeworkPaper>): PhotoSpace | null => {
    const open = lessonStrip(latest.current), layout = latestStrip.current;
    return open && layout ? photoStripSpace(paper.boxes, open.box, layout.lay.rect[3]) : null;
  };
  const canTurn = open.includes('转');
  /** 点读:页面给了 read.clauses(这位老师有点读的声音)、课本的一课(不是目录)或能朗读的照片页(拍的英语书) */
  const readOn = Boolean(read?.clauses) && ((page?.kind === 'book' && page.title !== BOOK_TOC) || (page?.kind === 'photo' && page.read === true));
  /** 数学课本能点题:录像里、目录上不能 */
  const taskOn = !readonly && page?.kind === 'book' && page.layout === 'math' && page.title !== BOOK_TOC;
  const readNow = useRef<{ on: boolean; read: StageRead | null; hear: boolean }>({ on: false, read: null, hear: false });
  /** 点读一块:页面给了 read、课本的一课(不是目录;数学、科学也有)或练习册,分块里写了念法的块能点 */
  const hearOn = Boolean(read) && ((page?.kind === 'book' && page.title !== BOOK_TOC) || page?.kind === 'workbook');
  readNow.current = { on: readOn, read: read ?? null, hear: hearOn };
  /** 这一课写了念法的块(场景坐标;分块拉下来才有) */
  const sayZones = useRef<SayZone[]>([]);
  /** 这一课点读的几块(场景坐标;文字层拉下来才有);手指按着的那一截;孩子上次动手的时刻(读到窗外时挪不挪窗) */
  const readParts = useRef<ReadPart[]>([]);
  // 语文正文、园地题和三张字词表只亮正在念的一截。汉语拼音仍保留整块预览。
  const focusClause = (part: ReadPart) => page?.kind === 'book' && page.layout === 'prose' && part.info.list !== '汉语拼音';
  const readPress = useRef<{ k: number; s: number } | null>(null);
  const readPressTimer = useRef(0);
  /** 上回窗跟到的那一句(k.s);换了句才考虑挪窗 */
  const readPrevK = useRef('');
  const lastHand = useRef(0);

  /** 正在写的那一格(state 画白板或答卷;ref 给轻点、挪窗用) */
  const [pad, setPad] = useState<SceneCell | null>(null);
  const [paperPlace, setPaperPlace] = useState<PaperPlace>();
  const [browsePaper, setBrowsePaper] = useState(false);
  const padCell = useRef<SceneCell | null>(null);
  /** 语文答卷的白板开着没有 */
  const [paperDesk, setPaperDesk] = useState(false);
  /** 点中的那个字(场景坐标):卡开着时跟着它 */
  const picked = useRef<Box | null>(null);
  // 翻课后新画布尚未装好，上一课也可能仍是 ready。不要给旧分块贴上新课名。
  const partsReady = phase === 'ready' && geo.current?.key === geoKey && geo.current?.linesDone;
  const stripInk = strip ? page?.kid.stripInk[strip.key] : undefined;
  const shotTimer = useRef(0);

  return {
    props, page, latest, phase, setPhase, geo, geoKey, setGeoRev, partsReady,
    view, paper, svg, sharp, landscape, whiteH, photoSpace, sharpTask,
    cam, zoom, moved, glide, settle, shotTimer, pendingFrame, lookedN, squareFocus,
    paperN, setPaperN, visibleSheets, setVisibleSheets, tocNow, nextNow, nextOn, nextEl,
    ink, sInk, strip, stripInk, latestStrip, marks, setMarks, revealedKey,
    touchId, gesture, trail, pen, writing, setDrawing, lastTap, lastHand, picked,
    open, canMark, canPick, canLong, canTurn, taskOn, readOn, hearOn, readNow,
    readParts, sayZones, focusClause, readPress, readPressTimer, readPrevK,
    pad, setPad, padCell, paperPlace, setPaperPlace, browsePaper, setBrowsePaper,
    proseWork, paperDesk, setPaperDesk,
  };
}

export type BookScene = ReturnType<typeof useBookScene>;
