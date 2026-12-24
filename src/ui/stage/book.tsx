/**
 * 一节课的舞台(课本、孩子拍的作业照片、练习册、白纸都铺在这里):
 * 照一节课的状态画(src/schema/lesson.ts,页面一句一句落好了发进来):现在这一页、老师的一层(记号、白纸条)、孩子的一层(笔、揭开)、开放的、老师让看的那一处。
 * 一页可以铺课本的一课(几页 PDF)、课件(许可范围内的原页)、作业照片(几张)、练习册(几页图,文字层和能写的格子是排版时记下的,/api/kid/workbook/)、白纸,都从上往下连成一条(场景坐标:一页宽 1000,src/chalk/kit/book.ts 的 bookSheets),屏幕是看它的一扇窗:
 *  - 窗只有两种大小:页宽铺满、两倍,双击切换;不两指缩放、不滚轮缩放。页宽时手指只上下滚,两倍时上下左右都能挪,松手带惯性。
 *  - 老师「看」了一处(look.n 变了):窗滚到那一块(大小不变,近的滑过去,远的直接到),块里的字一行一行刷上荧光黄(读的顺序,像老师拿荧光笔划一遍)、停一会儿淡掉;
 *    字行是服务端找「看」的那一块时一起给的(look.rows,跨页的段不会把中间的脚注带进来);没给的(照片的第几张、新拍的照片)照框在文字层里挑,
 *    文字层还没拉下来就等它,白纸、照片没认出字的整块铺一层。没看就不动——他眼前的就是老师要讲的。
 *  - 录像按记录的窗定位和缩放(camFor)，画面只随录像时钟变化。
 *  - Apple Pencil(pointerType = pen)写画,手指永远不落笔;笔在纸上时别的手指(手掌)不算。课本页、练习册、照片页上随时能画(预习时自己圈生字、标段,练习册就是拿笔做的,
 *    作业照片上圈出要问的;作业本以前那天的照片只看);白纸页上老师请了写、圈…才能画。请没请只管抬笔后替不替他交(服务端照 open 判)。
 *    试用(mousePen,电脑上没有笔):能落笔时鼠标当笔(课本页上一直是,拖不动页,用滚轮),不能落笔时鼠标还是手指;滚轮照常滚。
 *  - 手指按住一个字 LONG_MS 不挪(长按,同 iOS):本地照课本的行和字算出是哪个字(bookPick;英文是那个词),告诉页面(pick,带它在屏幕上的框)弹田字格、念一遍,那个字一直标着;
 *    轻点不弹(2026-12-05 家长:点一下就弹容易误碰;轻点是听,见下面点读)。老师请着点([[请 点]])时轻点照旧点字。笔不长按,照旧写画。
 *    页挪了就告诉页面它挪到哪(pickAt,卡跟着字走),字出了窗、点了页上别处、落笔就告诉页面收卡(pickAt null);页面自己收了卡发 unpick。点在盖住的拼音上就揭开(reveal)。
 *    字印着拼音就一起给(py,卡上显示、照它念);没印的给服务端借来的读音(BookChar 的 say:这一课识字表印的、课文里别处印的)。
 *  - 老师写的田字格(lesson.hanzi):卡在页面上,舞台只告诉页面它贴着的那一处此刻在屏幕上哪(hanziAt,出了窗是 null,卡回到角上);
 *    轻点页上别处、落笔都不收它(2026-12-07:孩子手指碰一下页面卡就没了,开了 1.1 秒),孩子点 × 才收。
 *  - 孩子挪完、切完大小停下来:把窗(场景坐标)告诉页面(view),页面报给服务端说成一句「第 55 页:第 7 段」给老师。
 *  - 课本的目录(页面给了 toc:能点的那几项):只能上下滚和点一项翻过去,不点字、不落笔、不双击放大(笔、鼠标在这里都当手指)。
 *    范围是那一行从序号到页码,上下撑到和邻行之间的中线(最多再宽两成行高);平时不画,手指按住一会儿(TOC_PRESS_MS,刚滚起来的不算)、
 *    鼠标或悬着的笔移到上面才铺一层学科色;松手在范围里就让它停 TOC_HOLD_MS 再告诉页面(open),页面自己先翻过去。
 *    窗:页面发来的状态带着 view(上次翻到的那一课那一行、在一课里按「目录」回来的那一课)就把它摆在窗中间。
 * 画面:课本 pdf.js(/stage/pdf/,不打进 stage.js)现画,每页先画一张中等清晰度的(移动、缩放时用它),停下来再把窗里那一块照屏幕的像素重画一张盖上去,放大了字也清楚;
 * 照片照原图画进一张画布(孩子端上传前已缩到长边 2000,够清楚),只画窗附近的几张(作业本攒得多,全画 iPad 的内存不够),远了放掉;白纸是一张白底。
 * 作业本(带 day 的照片页):一整本连着滚,老的在上。天与天之间一行「星期一」(今天写「今天」),周与周之间一道宽条「11月23日 – 29日」(空多少照 src/board/lesson.ts 的 photoGaps);
 * 最后一张白纸有「拍照」「从相册选」(点中了告诉页面 capture)。作业本今天拍过以后，续拍区最多占半屏，按钮不跟照片放大。以前那天的照片上落不了笔(只看);
 * 窗停在哪一天告诉页面(day,顶栏写它);页面要去哪一天(go,目录上点的)就滚到那一天的分割线。点字照页的文字层:课本是 PDF 的行和字,照片是认字认出的(src/chalk/kit/photo.ts 换成同样的样子)。
 * 老师的记号(圈、划、加点、盖拼音的块)和孩子的笔画是一层 SVG,和页面在同一个随窗变换的容器里,所以对得齐;孩子的笔画挂在书页上(一节课的状态里),换课再回来还在。
 * 记号的样子(docs/dev/一节课.md 的四条原则):老师的线朱橙、孩子的蓝,都正片叠底(记号不盖字:黑字叠上任何颜色还是黑的);遮、盖是故意挡住的,不透明。
 * 圈、划、加点照 markFresh 分新的(实色)和旧的(淡),收掉的淡出;在页上的记号不重画(圈的一笔画出来只放一次)。照片上新指的词出了窗才挪过去，回放照原窗。交给老师的窗图只画新的。
 * 孩子写画、逐笔擦除、清空都告诉页面(stroke / editInk / wipe),页面照 lessonStep 改状态、报给服务端,再把新的状态发回来。
 * 课本、练习册上的格(分块里能写的作答区;课本的规则照索引认的格出,练习册的是排版时记下的):点空格、描红格、填空,窗底浮出白板(./cell-desk.tsx),那一格要被盖住,书就往上挪一点。写一笔告诉页面一次(cell),
 * 字照格里的坐标缩进那一格(孩子的蓝,.bk-cells;数学答卷上的格是铅笔色)。点书上空白、落笔、翻到看不见那一格就收起,书挪回原处,孩子自己滚过就不挪。范字格照常按住点字看笔顺。
 * 点读一块(分块里写了念法 say 的块,课本的一课、练习册都有,数学、科学也是):单击落到框住那一点的最小的一块
 * (能写的格、点读的截先;笔不点块),告诉页面(hear);不画范围,手指按住一会儿、鼠标或悬着的笔移上去浅浅铺一层学科色(.bk-zone-hint),
 * 页面念的时候(read.zone)那一块铺一层学科色(同课文点读的句框),念完淡掉。
 * 能写的格平时不画;鼠标、悬着的笔移上去浅浅铺一层学科色,手指按住一会儿(TOC_PRESS_MS,刚滚起来的不算)深一点(同目录;.bk-cell-hint)。
 * 点读(课本的一课,页面给了 read.clauses):页上不画钮。一课切成一块一块(课文的标题、一段、诗的一节;园地一题、字词表一组、数学一道、科学一栏)、
 * 每块一截一截(一个停顿一截，bookPlaybackTexts 与服务端共用编号，末尾的课后讲解为零截)，算好就告诉页面(readParts:每块几截、各是第几段、是不是单元)。
 * 手指轻点(等一下看是不是双击)照截的框认点中哪一截(readClauseAt),告诉页面(read k s);能写的格先;按住一会儿那一截描一圈学科色(.bk-read),到 LONG_MS 换成那个字,
 * 滚起来就拿掉;笔照旧写画、不选截。读不读、读到哪是页面的事(它放配音)。
 * 语文正文、园地题和三张字词表只预览起读的一截(.bk-read-preview)，朗读时只亮当前字词或短句(.bk-say)，暂停变淡，读完收起。
 * 其他单元预览整块，读完后(read.whole)整块淡淡铺着。字连拼音正片叠底，ReadPart.says 一行一个框。
 * 读到窗外的一句:孩子 READ_IDLE_MS 内没动过手就把窗挪过去,动过就不抢。
 * 互动数学题只点题号跟学，正文留给孩子圈画。普通讲稿仍可点题展开草稿。示范期间换临时白纸。数学原页用橡皮逐笔擦，打开旧版草稿时仍可分别撤回和清空。
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type * as Pdfjs from 'pdfjs-dist';
import { PrintedCard, drawHomeworkCard } from './homework-card.tsx';
import { openPdf } from './pdf.ts';
import { BOOK_ASPECT, BOOK_STANDARD_PAGES, BOOK_TOC, BOOK_W, KID_INK, KID_INK_WIDTH, boundsOfPoints, unionBounds, bookCellsOf, bookFrame, bookPick, bookPlaybackTexts, readPartsOf, photoReadTexts, readClauseAt, readTitleAt, bookRingAt, bookRows, bookSayZones, tapSayZones, bookPageAt, bookSheets, courseSheets, photoBookPage, sayZoneAt, turnedSkeletons, zoneBlocks, type BookSheet, type SayZone, type ChalkSkeleton, type ReadPart, type ReadPartInfo, type SceneCell, type PhotoLine, type PhotoPart, type PhotoWord } from '../../chalk/index.ts';
import { BOOK_SHOT_B64_MAX } from '../../shared/jpeg.ts';
import { PHOTO_GAPS, cutToolKey, draftKey, inkSheet, homeworkPaper, lessonPage, lessonStrip, lessonStep, markFresh, practiceKey, ringFresh, photoDay, photoGaps, weekOf } from '../../board/lesson.ts';
import { guideHit, type BookGuideArea } from '../../chalk/kit/book-guide.ts';
import { bookPracticeBox } from '../../chalk/kit/book.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import { BookExplanationLayer, GuideEntry, drawGuideFrame, guideFit, guideFitBottom, guideFitScale, guideFocus, guideFrame, guideNotes, pageGuides } from './book-explanation.tsx';
import { paperBox, paperOffset, photoStripSpace, restorePhotoY } from '../../board/photo-strip.ts';
import { stripLayout, STRIP_MIN_H, STRIP_TEXT_W, type StripSlot } from '../../board/strip.ts';
import { CELL_UNIT, HOMEWORK_TITLE, LESSON_INK_POINTS, PEN_ASKS, walkZones, type BookExplanation, type BookPage, type Lesson, type LessonPage, type PhotoSpace, type RingOutline, type ZonePage } from '../../schema/index.ts';
import { SquareLesson, SquareMedal } from './book-square-lesson.tsx';
import type { FromStage as StageEvent } from './protocol.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { illustrationInk } from '../../schema/book-illustration.ts';
import { decodeOral, paperNotes, SQUARES_SOURCE, type BlankSize, type SquareProgress } from '../../schema/book-squares.ts';
import { usePageGrades, pageHelp } from './book-square-grade.ts';
import { productRows } from '../../schema/book-connections.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import { bindBookActivities, type BookActivities, connectionPlan, attachedCell, multiplesPlan, studyPlan } from '../../schema/book-activity.ts';
import { currentSquares, firstUnpassed, gridSeriesKeys, pageQuestionBox, practicePage } from './book-practice-questions.ts';
import { joinEquations, type WritingCell, PageMarks } from './book-practice-page.tsx';
import { equationPaths } from './blank-box.ts';
import { LessonGuide } from './book-lesson-guide.tsx';
import type { PaperPlace } from './book-paper-desk.ts';
import { LessonPaper, lessonPaperShot } from './book-lesson-paper.tsx';
import { PageGuide } from './book-page-guide.tsx';
import { drawPianoPaper, PianoPad } from './piano-paper.tsx';
import { bookRub } from './book-pencil.ts';
import { capturePencil, PencilButton, usePencil, usePencilCancel } from './pencil.tsx';
import { drawPaperInk } from './paper-pen.ts';
import { GridVoice } from './book-grid-voice.ts';
import { ProseMarks, ProseSheet, drawProseInk, proseBlank, proseEntry, prosePlaces, type ProseCell, type ProseOpen, type ProsePlace } from './book-prose.tsx';
import { useProseStore, type ProseStore } from './book-prose-progress.ts';
import type { EnglishTarget, GridSession, StageBookmark, StagePreview, StageRead, StageRing } from './protocol.ts';
import { gridLabels, gridMode } from '../../chalk/kit/book-cut.ts';
import { BookCutPanel, cutHeight, drawCut } from './book-cut.tsx';
import { GridPractice, GridMore, gridPrediction } from './book-grid-practice.tsx';
import { drawGardenMarks } from './book-garden.tsx';
import { drawMarkInk } from './book-mark.tsx';
import type { BookInkEdit, BookCutAction, BookGridTool, BookMathTool, BookGuidePosition, BookPractice } from '../../schema/index.ts';
import { CellDesk } from './cell-desk.tsx';
import { WRITE_INK, WRITE_WIDTH } from './paper-pen.ts';
import { TIAN } from '../../shared/tian.ts';

/** 页面经它叫舞台:「给老师看」(先交窗里的图)、导一张小图(话题的预览图) */
export interface BookStageHandle {
  submit(): void;
  guideShot(position: BookGuidePosition): Promise<string | undefined>;
  practiceShot(base: string, key: string): string | undefined;
  peek(): void;
  /** 页面把点字的卡收了:不再跟着那个字、不再标着它 */
  unpick(): void;
  /** 孩子在书签那一页又按了「学到这儿」:书签旁出一句夹在哪、哪天夹的 */
  bookmarkTip(): void;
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
  /** 课本的目录上能点的那几项(场景坐标)和按下去铺的颜色，录像照样铺;mark = 书签落在的那一行(右端挂一截短书签) */
  toc?: { color: string; entries: { title: string; box: Box }[]; mark?: { title: string; page: number; printed: number } } | null;
  /** 这一册的书签(学校进度):落在这一课的页上就沿页的右边距画一条红丝带;n 变了 = 孩子刚夹下 */
  bookmark?: StageBookmark | null;
  /** 刚夹下的书签旁按了「放错了」 */
  onBookmarkUndo?(): void;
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
  onCut?(page: string, key: string, revision: string, action: BookCutAction): void;
  onPractice?(page: string, question?: BookPractice): void;
  onEditInk?(page: string, target: string, op: BookInkEdit['op'], strokes?: [number, number][][]): void;
  onReader?(page: string, k?: number): void;
  onChooseTopic?(page: string): void;
  /** 轻点了第 k 块第 s 截:这一课分好的几块各几截(parts)、各是标题 0 还是第几段(nos) */
  onRead?(k: number, s: number, parts: number[], nos: number[], page: string, info: ReadPartInfo[], guideStep?: number, guideMethod?: string, hint?: boolean | 'peek'): void;
  /** 这一课点读的几块算好了(文字层拉下来以后):各几截、各是第几段;页面的 ▶ 没点过截也能从标题读起 */
  onReadParts?(parts: number[], nos: number[], page: string, info: ReadPartInfo[], english?: { view: Box; targets: EnglishTarget[] }): void;
  /** 点读一块:单击落到写了念法的一块(分块的 say;id 是块的 id、label 是它的叫法);页面念、停 */
  onHear?(id: string, label: string): void;
  /** 孩子挪完窗停下来的地方(场景坐标 [左, 上, 右, 下]) */
  onView?(box: Box, space?: PhotoSpace): void;
  /** 窗停下来以后(老师移完、孩子挪完、落了笔、刚铺好)窗里那一块的图(jpeg data URL):老师下一轮看得见孩子眼前的课本 */
  onShot?(box: Box, image: string, space?: PhotoSpace): void;
  /** 首页半开的内页。课本交窗中央的物理页码，其他页交画好的窗图。 */
  onPreview?(preview: StagePreview): void;
  onMaterial?(page: string, revision: string, generation?: string, series?: string[]): void;
  onError(message: string): void;
}

type Box = [number, number, number, number];
type ShotOptions = { crop?: Box; rings?: NonNullable<LessonPage['kid']['rings']>; side?: number; asSeen?: boolean };

/** 孩子指的框、或圈里的淡底。舞台、窗图和局部图沿同一条边画。 */
function outlinePaths(outline: RingOutline): string[] {
  if ('poly' in outline) return [pathD(outline.poly) + 'Z'];
  return outline.boxes.map(([l, t, r, b]) => {
    const k = Math.min(6, (r - l) / 2, (b - t) / 2);
    return `M${l+k},${t} H${r-k} Q${r},${t} ${r},${t+k} V${b-k} Q${r},${b} ${r-k},${b} H${l+k} Q${l},${b} ${l},${b-k} V${t+k} Q${l},${t} ${l+k},${t}Z`;
  });
}
const paddedBox = ([l, t, r, b]: Box, pad: number): Box => [l - pad, t - pad, r + pad, b + pad];

/** 整块预览按页分别合框，避开中间的页脚和页眉。 */
function readPreviewBoxes(part: ReadPart | undefined, sheets: readonly BookSheet[]): Box[] {
  if (!part) return [];
  const pages = new Map<number, Box>();
  for (const [l, t, r, b] of part.says.flat()) {
    const n = bookPageAt(sheets, (t + b) / 2);
    if (n === undefined) continue;
    const box = pages.get(n);
    pages.set(n, box ? [Math.min(l, box[0]), Math.min(t, box[1]), Math.max(r, box[2]), Math.max(b, box[3])] : [l, t, r, b]);
  }
  return [...pages.values()].map(box => paddedBox(box, 8));
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** 老师的线:朱橙(红圈在孩子眼里是「错了」;数学的学科色和孩子的蓝笔同色,也不用) */
const TEACHER_INK = '#e8590c';
/** 收掉的记号淡出多久(同 stage.css 的 .bk-gone) */
const MARK_GONE_MS = 450;
const PAPER = '#f4f1ea';
/** 点读读到窗外的一块:孩子这么久没动过手才把窗挪过去 */
const READ_IDLE_MS = 4000;
/** 正在读的那一句的框往外多铺一点(场景坐标) */
const SAY_PAD = 3;
/** 动了多少像素以内算轻点 */
const TAP_PX = 10;
/** 笔迹采样间距，也用来区分在数学题面上点一下和划一小笔。 */
const INK_STEP_PX = 2;
/** 手指按住一个字这么久不挪 = 长按(弹田字格);同 iOS 的长按 */
const LONG_MS = 500;
/** 停下来多久才算挪完(报给老师、重画清楚的那一块) */
const SETTLE_MS = 700;
/** 窗滑过去多久;远过三屏直接到 */
const GLIDE_MS = 600;
/** 每页先画的那一张最宽多少像素(iPad 上几页加起来的画布内存要收着) */
const BASE_PX = 1600;
/** 窗那一块重画时最多多少像素(iOS 一块画布的上限是 1677 万) */
const SHARP_MAX_PX = 6_000_000;
/** 两下轻点隔多久以内算双击 */
const DOUBLE_MS = 280;
/** 松手时快过这个(像素 / 毫秒)才带惯性;每 16 毫秒剩多少 */
const FLING_MIN = 0.25;
const FLING_KEEP = 0.95;
/** 白纸条开着时窗口里至少留几成给白纸条 */
const STRIP_SHOW = 0.45;
/** 老师的「看」滚过去时,那一块上面留多少像素(顶栏浮在板上) */
const LOOK_TOP_PX = 64;
/** 照片上新圈的字和新写的末行要在底部字幕上方。 */
const LOOK_BOTTOM_PX = 86;
/** 书签顶上压着的那一截深红折边(屏幕像素):「学到这儿」不盖住它 */
const RIBBON_FOLD_PX = 14;
/** 「看」刷荧光:窗滚过去以后开始(ms);一行刷多久;下一行晚多少;行多了所有行刷完也不超过多久;刷完停多久;淡掉多久;
 *  字行等多久还没来就整块铺(ms);字行往外宽出多少(场景单位:左右、上下) */
const LOOK_DELAY_MS = 250, LOOK_SWEEP_MS = 320, LOOK_STEP_MS = 140, LOOK_SPAN_MS = 1200, LOOK_HOLD_MS = 1900, LOOK_FADE_MS = 700, LOOK_WAIT_MS = 2000;
const LOOK_PAD: [number, number] = [5, 3.5];
/** 目录:手指按住多久才铺那一行(刚滚起来的不闪);松手后那一行停多久再翻过去;范围上下最多再撑开几成行高 */
const TOC_PRESS_MS = 80, TOC_HOLD_MS = 250, TOC_GROW = 0.2;
/** 一课最后一页下面「下一课」那一行:离页多远、这一截多高(场景坐标;窗能多往下滚这么多) */
const NEXT_GAP = 44, NEXT_H = 170;
/** 交给老师的那张图的长边 */
const SHOT_SIDE = 1024;
/** 首页册的内页缩略图长边，按两倍屏画。 */
const PREVIEW_SIDE = 480;
/** 窗停下来多久交窗里的图(清楚的那一块多半已经重画好了) */
const SHOT_MS = 1200;

const docs = new Map<string, Promise<Pdfjs.PDFDocumentProxy>>();
/** 一本 PDF 只开一次(老师换一课、换一张卡都还是它);分段取,只拉要画的那几页 */
function openDoc(url: string): Promise<Pdfjs.PDFDocumentProxy> {
  let d = docs.get(url);
  if (!d) {
    d = openPdf(url);
    docs.set(url, d);
    d.catch(() => docs.delete(url));
  }
  return d;
}

const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const ease = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const icon = (paths: string): JSX.Element => (
  <svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths }} />
);
const WIPE = '<path d="M4 15l8-8 6 6-6 6H8z"></path><path d="M12 21h8"></path>';

/** 窗:中心(场景坐标)与倍数(一个场景单位多少 CSS 像素) */
interface Cam { cx: number; cy: number; s: number }

/** 这一页铺好的样子:铺的什么(课本的 PDF、照片、白纸)、各页在场景里的位置、每页先画的那张、页的行与字(点字用,后到) */
interface Geo {
  revision?: string;
  generation?: string;
  followZones?: string[];
  legacyFollow?: Record<string, BookFollow>;
  activities?: BookActivities;
  practiceZones?: string[]; blankSizes?: Record<string, BlankSize[]>;
  gridTools?: Record<string, BookMathTool>;
  series?: string[];
  guides?: ReturnType<typeof pageGuides>;
  loadGuide?(id: string): Promise<void>;
  key: string;
  /** 课本的 PDF(重画清楚的那一块要它);照片、白纸没有 */
  pdf: string | null;
  sheets: (BookSheet & { w: number; h: number })[];
  height: number;
  aspect: number;
  base: Map<number, HTMLCanvasElement>;
  /** 先画的那张已经画好的页(交窗里的图要等窗里的页都画好) */
  drawn: Set<number>;
  previewed?: boolean;
  pdfPage?: number;
  lines: BookPage[];
  /** 课本这一课挑好的分块(孩子端那份;/api/kid/textbook/lines 一起给的):能写的格、点读的段照它 */
  zones?: ZonePage[];
  /** 题目已经出现在 PDF 上、点播数据还在路上时，记住孩子最后点的纸面位置。 */
  pendingBookTap?: { x: number; y: number; hand: number };
  /** 翻课的旧笔还没到，先记下点的格；空写字板一旦打开就不会再接收旧笔。 */
  pendingPad?: { cell: SceneCell; hand: number; browse: boolean };
  workbookSubject?: string;
  /** 字行拉完了(课本拉到了、照片认完了;白纸本来就没有):这时还找不到字行的「看」整块铺底 */
  linesDone: boolean;
  /** 作业本:分割线、最后那张白纸 */
  hw: HwGeo | null;
  /** 照片页:每张认出的栏目(拍的英语书朗读一个栏目一块;认到了才有)、认完了的那几张(认完才切块,认的时候块不跟着变) */
  parts?: (PhotoPart[] | undefined)[];
  done?: Set<number>;
}

/** 首拍白纸的高度(场景坐标) */
const HW_PAPER_H = 760;
/** 照片册已经铺到的上边缘(origin)、末页白纸的位置(tail)、分割线与每天的起点。 */
interface HwGeo {
  paper: ReturnType<typeof homeworkPaper>;
  space: PhotoSpace | null;
  origin: number;
  today: string;
  tail: number;
  /** 今天拍过了(白纸上的话不一样) */
  shot: boolean;
  /** 作业本续拍区从照片底边算起，照片间隙也算在里面。 */
  more: boolean;
  hasCards: boolean;
  headers: ReturnType<typeof homeworkPaper>['headers'];
  cards: ReturnType<typeof homeworkPaper>['cards'];
  dividers: { top: number; h: number; day: string; week?: string }[];
  days: { day: string; top: number }[];
}
const WEEKDAY = '日一二三四五六';
const dateOf = (day: string): Date => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
/** 分割线上的一行:今天、星期一 */
const dayLabel = (day: string, today: string): string => (day === today ? '今天' : `星期${WEEKDAY[dateOf(day).getUTCDay()]}`);
/** 周的宽条:「11月23日 – 29日」,跨月「11月30日 – 12月6日」 */
function weekLabel(day: string): string {
  const a = dateOf(weekOf(day)), b = new Date(a.getTime() + 6 * 86_400_000);
  const m1 = a.getUTCMonth() + 1, m2 = b.getUTCMonth() + 1;
  return `${m1}月${a.getUTCDate()}日 – ${m2 === m1 ? '' : `${m2}月`}${b.getUTCDate()}日`;
}
/** 日期、纸头、字卡和照片共用课状态里的纸面位置。 */
function hwGeo(p: Extract<LessonPage, { kind: 'photo' }>, paper: ReturnType<typeof homeworkPaper>, space: PhotoSpace | null): HwGeo {
  const today = p.day!;
  const y = (v: number): number => v + paperOffset(space, v);
  const dividers = paper.dividers.map(d => ({ ...d, top: y(d.top) }));
  const headers = paper.headers.map(h => ({ ...h, top: y(h.top) }));
  const cards = paper.cards.map(c => ({ ...c, box: paperBox(space, c.box), content: paperBox(space, c.content) }));
  const shot = p.photos.some(ph => photoDay(ph, today) === today);
  const hasCards = headers.some(header => header.day === today);
  return {
    today, origin: p.origin ?? 0, paper, space, tail: y(paper.tail), headers, cards,
    shot, hasCards, more: p.title === HOMEWORK_TITLE && shot && !hasCards,
    dividers: dividers.map(d => d.h === PHOTO_GAPS.week ? { ...d, week: weekLabel(d.day) } : d), days: dividers,
  };
}

/** 画拍照区与限制滚动用同一段纸面。续拍区按屏幕像素排，首拍和字卡保留半屏，转回来时仍能停在原处。 */
const captureTop = (hw: HwGeo): number => hw.more ? hw.tail - PHOTO_GAPS.same : hw.tail;
function captureHeight(hw: HwGeo, vh: number, scale: number): number {
  if (hw.more) return Math.min(240, vh / 2) / scale;
  const half = vh / (2 * scale);
  return hw.hasCards ? half : Math.max(HW_PAPER_H, half);
}
const captureBottom = (hw: HwGeo, vh: number, scale: number): number => captureTop(hw) + captureHeight(hw, vh, scale);

/** 老师要看的那一块 → 窗里留出来的那一块(四周留边、太小放大;src/chalk/kit/book.ts 的 bookFrame) */
const frameBox = (box: Box, sheets: readonly BookSheet[]): Box => { const f = bookFrame(box, sheets); return [f[0], f[1], f[0] + f[2], f[1] + f[3]]; };

/** 白纸页多高(一张 A4 那么高;白纸条摆得多就跟着长) */
const WHITE_H = BOOK_W * BOOK_ASPECT;
/** 照片画进画布最宽多少像素 */
const PHOTO_PX = 2000;

/** 一页怎么铺:几张(各自的宽高,PDF 的点或照片的像素)、几号;白纸的高跟着白纸条 */
function sourceKey(p: LessonPage | null, whiteH: number): string {
  if (!p) return '';
  if (p.kind === 'book') return JSON.stringify(['book', p.id, p.entry, p.pages, p.cut, p.startY]);
  if (p.kind === 'courseware') return p.id;
  if (p.kind === 'photo') return JSON.stringify(['photo', p.day, p.origin, p.photos.map(ph => ph.src), p.cardRuns?.map(r => [r.day, r.after, r.cards.map(c => [c.char, c.reading, c.word])])]);
  if (p.kind === 'workbook') return `workbook|${p.src}|${p.sheets.length}`;
  return `white|${Math.ceil(whiteH / 400)}`;
}
const loadImage = (url: string): Promise<HTMLImageElement> => new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => no(new Error(`照片打不开:${url}`)); img.src = url; });

/** 白纸条的底色(盖住下面的题;比纸色白一点,孩子看得出这是一条白纸) */
const STRIP_FILL = '#ffffff';
const STRIP_EDGE = '#d9c9a3';
/** 白纸条里一样图形的骨架摆到页上(转过的照转到的样子) */
const slotSkeletons = (slot: StripSlot, deg: number): ChalkSkeleton[] => (slot.scene ? (deg ? turnedSkeletons(slot.scene, { turn: Object.fromEntries(slot.scene.turns.map((t) => [t.id, deg])) }) : slot.scene.skeletons) : []);
const numOf = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
/** 一样骨架画成 SVG(白纸条里的点阵、方向盘只用到圆、线、字、框;不逐笔画,一下子画好) */
function skeletonEl(k: ChalkSkeleton): SVGElement | null {
  const x = numOf(k.x), y = numOf(k.y), w = numOf(k.width), h = numOf(k.height);
  const stroke = { stroke: String(k.strokeColor ?? '#1e1e1e'), 'stroke-width': String(numOf(k.strokeWidth, 2)), fill: typeof k.backgroundColor === 'string' && k.backgroundColor !== 'transparent' ? k.backgroundColor : 'none', 'stroke-linecap': 'round' };
  if (k.type === 'ellipse') return el('ellipse', { cx: String(x + w / 2), cy: String(y + h / 2), rx: String(w / 2), ry: String(h / 2), ...stroke });
  if (k.type === 'rectangle') return el('rect', { x: String(x), y: String(y), width: String(w), height: String(h), ...stroke });
  if (k.type === 'line' || k.type === 'arrow') return el('path', { d: pathD((k.points as [number, number][] ?? []).map(([px, py]) => [x + px, y + py] as [number, number])), ...stroke, fill: 'none' });
  if (k.type === 'text') { const t = el('text', { x: String(x + w / 2), y: String(y + h / 2), 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': String(numOf(k.fontSize, 20)), fill: String(k.strokeColor ?? '#1e1e1e'), class: 'bk-strip-text' }); t.textContent = String(k.text ?? ''); return t; }
  return null;
}
/** 同一样骨架画在画布上(交给老师的那张图) */
function skeletonDraw(ctx: CanvasRenderingContext2D, k: ChalkSkeleton): void {
  const x = numOf(k.x), y = numOf(k.y), w = numOf(k.width), h = numOf(k.height);
  ctx.strokeStyle = String(k.strokeColor ?? '#1e1e1e'); ctx.fillStyle = String(k.strokeColor ?? '#1e1e1e'); ctx.lineWidth = numOf(k.strokeWidth, 2);
  if (k.type === 'ellipse') { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.stroke(); return; }
  if (k.type === 'rectangle') { ctx.strokeRect(x, y, w, h); return; }
  if (k.type === 'line' || k.type === 'arrow') { ctx.beginPath(); (k.points as [number, number][] ?? []).forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py))); ctx.stroke(); return; }
  if (k.type === 'text') { ctx.font = `${numOf(k.fontSize, 20)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(k.text ?? ''), x + w / 2, y + h / 2); }
}

const pathD = (pts: readonly [number, number][]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

/** 同一处每次画得一样:照字算一个数 */
const seedOf = (t: string): number => Array.from(t).reduce((a, c) => (a * 31 + (c.codePointAt(0) ?? 0)) % 997, 7);

/** 手画的圈:贴着字块的超椭圆(方的字块也贴得住,不像椭圆那样切到邻行),起笔收笔错开一点、越画越松一点 */
function ringPath(box: Box, seed: number): [number, number][] {
  const [x1, y1, x2, y2] = box;
  const h = y2 - y1, pad = Math.max(4, h * 0.16);
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = (x2 - x1) / 2 + pad * 1.3, ry = h / 2 + pad;
  const N = 56, n = 3.4, start = -2.3 + (seed % 5) * 0.21, sweep = Math.PI * 2 + 0.42;
  const out: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = start + (sweep * i) / N, c = Math.cos(t), s = Math.sin(t);
    const wob = 1 + 0.02 * Math.sin(t * 3 + seed) + (i / N) * 0.04;
    out.push([cx + rx * Math.sign(c) * Math.abs(c) ** (2 / n) * wob, cy + ry * Math.sign(s) * Math.abs(s) ** (2 / n) * wob]);
  }
  return out;
}

/** 作业本一张照片上以前的记号(同 src/runtime/homework.ts 的 HomeworkPast) */
export interface StagePast { marks: { k: string; text: string; box: Box; old?: boolean }[]; ink: [number, number][][] }

/** 划:字下面一道,右头略低一点(手划的) */
const underPath = (box: Box): [number, number][] => { const h = box[3] - box[1], y = box[3] + h * 0.14; return [[box[0], y], [box[2], y + h * 0.03]]; };
/** 加点:每个字下面一个点(字按框等分;标点不算) */
function dotSpots(box: Box, text: string): { cx: number; cy: number; r: number }[] {
  const n = Math.max(1, Array.from(text).filter((c) => !/[\s,，。.!！?？、;；:：「」『』“”"']/.test(c)).length);
  const h = box[3] - box[1], w = (box[2] - box[0]) / n;
  return Array.from({ length: n }, (_, i) => ({ cx: box[0] + w * (i + 0.5), cy: box[3] + h * 0.24, r: Math.max(2, h * 0.065) }));
}

/** 目录上每一项能点的范围:那一行左右各宽一点,上下撑到和上下邻行(左右叠着的)之间的中线,最多再撑 TOC_GROW 行高 */
/** 书签旁那一句的第二行:「第 74 页 · 12 月 12 日夹的」;旧标记没有日子、没印页码的页只说有的那一半 */
function ribbonText(b: StageBookmark): string {
  const m = b.on ? /^\d{4}-(\d{2})-(\d{2})$/.exec(b.on) : null;
  return [b.printed ? `第 ${b.printed} 页` : '', m ? `${Number(m[1])} 月 ${Number(m[2])} 日夹的` : ''].filter(Boolean).join(' · ') || '书签夹在这一页';
}

function tocAreas(entries: readonly { title: string; box: Box }[]): { title: string; box: Box; hit: Box }[] {
  return entries.map((e) => {
    const [x1, y1, x2, y2] = e.box;
    const h = y2 - y1, grow = h * TOC_GROW;
    const side = entries.filter((o) => o !== e && o.box[0] < x2 && o.box[2] > x1);
    const above = Math.max(-Infinity, ...side.filter((o) => o.box[3] <= y1).map((o) => o.box[3]));
    const below = Math.min(Infinity, ...side.filter((o) => o.box[1] >= y2).map((o) => o.box[1]));
    const top = Math.max(y1 - grow, Number.isFinite(above) ? (above + y1) / 2 : -Infinity);
    const bottom = Math.min(y2 + grow, Number.isFinite(below) ? (y2 + below) / 2 : Infinity);
    return { title: e.title, box: e.box, hit: [x1 - 12, top, x2 + 12, bottom] as Box };
  });
}

/** 场景里的一格是不是跟学题的这一空 */
const overlaps = ({ top, sy, box: [l, t, r, b] }: ProseCell, cell: Box) => {
  const x = (cell[0] + cell[2]) / 2, y = (cell[1] + cell[3]) / 2;
  return x >= l && x <= r && y >= top + sy * t && y <= top + sy * b;
};

export const BookStage = forwardRef<BookStageHandle, BookStageProps>(function BookStage({ id: _id, lesson, readonly, hand, avatar, mousePen, toc, bookmark, onBookmarkUndo, next, go, onDay, onCapture, past, onOpen, onStroke, onTurn, onWipe, onSubmit, onPick, onPickAt, onHanziAt, onCell, gridSession, onSquareFocus, onDeskOpen, onSquareProgress, onProseProgress, squarePaused, color, onReveal, read, onPractice, onCut, onEditInk, onRead, onReader, onChooseTopic, onReadParts, onHear, onView, onShot, onPreview, onMaterial, paper: requestPaper, onPaper, onError }, ref) {
  const view = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sharp = useRef<HTMLCanvasElement>(null);
  const practiceLayer = useRef<HTMLCanvasElement>(null);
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
  const gesture = useRef<{ kind: 'tap' | 'pan'; dismiss: boolean; x0: number; y0: number; cam0: Cam } | null>(null);
  const moved = useRef(false);
  /** 窗的大小:页宽铺满(1)、两倍(2) */
  const squareFocus = useRef<number>();
  const proseWork = useRef<{ places: ProsePlace[]; store: ProseStore }>();
  const beforeExercise = useRef<{ key: string; page: string; cam: Cam; zoom: 1 | 2 }>();
  const zoom = useRef<1 | 2>(1);
  const [narrowBook, setNarrowBook] = useState(false);
  const beforeGuide = useRef<{ key: string; cam: Cam; zoom: 1 | 2; fit?: Box } | null>(null);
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
  const blankText = page?.title === '看图说话本' ? ['把要说的那幅图拍进来', '整幅图都拍进来;没有图,直接说也行']
    : page?.title === '英语书' ? ['把今天学的那一页拍进来', '拍好了老师就开始;想练以前那一页,往上翻到它,跟老师说']
    : ['把写好的作业拍进来', '拍正一点,整页都拍进来;几张都行'];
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
  const guideBottom = useRef(0);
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
  const practice = page?.kind === 'book' && page.notebook ? lesson.practice : undefined;
  const question = read?.guide ? undefined : practice;
  const example = practice && read?.guide?.id === practice.zone ? practice : undefined;
  const draft = question && draftKey(question);
  const strip = question ? { key: '@' + draft, box: question.box, items: [] } : lessonStrip(lesson);
  const stripLay = strip ? stripLayout(strip) : null;
  // 竖屏也要遮住下一题，纸内的落笔坐标不随旋转而变。
  const paperHeight = Math.max(STRIP_MIN_H, Math.ceil(BOOK_W * window.innerHeight / Math.max(1, window.innerWidth)));
  if (draft && stripLay) stripLay.rect[3] = stripLay.rect[1] + paperHeight;
  /** 白纸页的高:白纸条摆得比一张纸长就跟着长 */
  const whiteH = Math.max(WHITE_H, (stripLay?.rect[3] ?? 0) + 40);
  const geoKey = sourceKey(page, whiteH);
  const [paperN, setPaperN] = useState(0);
  const [visibleSheets, setVisibleSheets] = useState<number[]>([]);
  const [writing, setDrawing] = useState(false);
  const latestStrip = useRef<{ key: string; lay: ReturnType<typeof stripLayout> } | null>(null);
  latestStrip.current = strip && stripLay ? { key: strip.key, lay: stripLay } : null;

  // ---- 书签(学校进度):夹着的那一页右边距上一条红丝带,「学到这儿」贴着窗顶走;只有页面顶栏的按钮挪它 ----
  /** 书签落在这一课的哪一张;不在这一课、目录、没铺好 = undefined */
  const ribbonSheet = !readonly && bookmark && page?.kind === 'book' && page.title !== BOOK_TOC && phase === 'ready' && geo.current?.key === geoKey
    ? geo.current.sheets.find((sh) => sh.n === bookmark.page) : undefined;
  const ribbonNow = useRef<BookSheet | undefined>(undefined);
  ribbonNow.current = ribbonSheet;
  const ribbonEl = useRef<HTMLDivElement>(null);
  const ribbonLabel = useRef<HTMLElement>(null);
  const tocRibbon = useRef<HTMLDivElement>(null);
  const tipEl = useRef<HTMLDivElement>(null);
  const undoEl = useRef<HTMLButtonElement>(null);
  /** 书签旁那一句(夹在哪、哪天夹的):点书签、在书签那一页按「学到这儿」出;点别处收 */
  const [tip, setTip] = useState(false);
  /** 刚夹下:丝带落下来(drop)、左边「放错了」五秒后淡掉(undo:1 在、2 在淡) */
  const [drop, setDrop] = useState(false);
  const [undo, setUndo] = useState<0 | 1 | 2>(0);
  const bmN = bookmark?.n ?? 0, bmPage = bookmark?.page ?? 0;
  /** 舞台装上时已经在的 n 不算刚夹(舞台重装不重放) */
  const seenN = useRef(bmN);
  const freshPage = useRef(0);
  const undoTimers = useRef<number[]>([]);
  const undoStop = (): void => { undoTimers.current.forEach(clearTimeout); undoTimers.current = []; };
  useLayoutEffect(() => {
    if (!bmN || bmN === seenN.current) return;
    seenN.current = bmN; freshPage.current = bmPage;
    undoStop();
    setTip(false); setDrop(true); setUndo(1);
    undoTimers.current = [window.setTimeout(() => setDrop(false), 450), window.setTimeout(() => setUndo(2), 5000), window.setTimeout(() => setUndo(0), 5300)];
  }, [bmN]);
  // 书签挪回去了(放错了、没存上)或拿掉了:那一句和「放错了」都收,丝带滑回去
  useEffect(() => {
    setTip(false);
    if (bmPage !== freshPage.current) { undoStop(); setUndo(0); setDrop(false); }
  }, [bmPage]);
  useEffect(() => undoStop, []);
  /** 「学到这儿」贴着窗顶(让过页面的顶栏),不出这一页;「放错了」、那一句跟着它 */
  const placeRibbon = (): void => {
    const sh = ribbonNow.current, lb = ribbonLabel.current, board = view.current;
    if (!sh || !lb || !board) return;
    const c = cam.current, [, vh] = vsize();
    const viewTop = c.cy - vh / 2 / c.s + LOOK_TOP_PX / c.s;
    const y = Math.max(RIBBON_FOLD_PX / c.s, Math.min(viewTop - sh.top + 10 / c.s, sh.height - lb.offsetHeight - 12 / c.s));
    lb.style.transform = `translateY(${y}px)`;
    const b = board.getBoundingClientRect(), r = lb.getBoundingClientRect();
    const seen = r.bottom > b.top + LOOK_TOP_PX && r.top < b.bottom;
    const u = undoEl.current;
    if (u) { u.style.right = `${b.right - r.left + 10}px`; u.style.top = `${r.top - b.top + r.height / 2}px`; u.style.visibility = seen ? '' : 'hidden'; }
    const t = tipEl.current;
    if (t) { t.style.right = `${b.right - r.left + 8}px`; t.style.top = `${r.top - b.top + 6}px`; t.style.visibility = seen ? '' : 'hidden'; }
  };
  useLayoutEffect(placeRibbon);
  /** 轻点落在书签上:出那一句;落在目录那一行的短书签上:翻到那一课、停在书签那一页 */
  const wantPage = useRef<{ n: number; t: number } | null>(null);
  const ribbonHit = (x: number, y: number): boolean => {
    const near = (el: Element | null, pad: number): boolean => {
      const r = el?.getBoundingClientRect();
      return Boolean(r && r.width && x >= r.left - pad && x <= r.right + pad && y >= r.top && y <= r.bottom);
    };
    const m = tocNow.current.on ? toc?.mark : undefined;
    if (m && near(tocRibbon.current, 8)) {
      wantPage.current = { n: m.page, t: performance.now() };
      onOpen?.(m.title);
      return true;
    }
    if (ribbonNow.current && near(ribbonEl.current, 10)) { setTip(true); return true; }
    return false;
  };
  const photoSpace = (paper: ReturnType<typeof homeworkPaper>): PhotoSpace | null => {
    const open = lessonStrip(latest.current), layout = latestStrip.current;
    return open && layout ? photoStripSpace(paper.boxes, open.box, layout.lay.rect[3]) : null;
  };
  const canTurn = open.includes('转');
  /** 点读:页面给了 read.clauses(这位老师有点读的声音)、课本的一课(不是目录)或能朗读的照片页(拍的英语书) */
  const readOn = Boolean(read?.clauses) && ((page?.kind === 'book' && page.title !== BOOK_TOC) || (page?.kind === 'photo' && page.read === true));
  const guideOn = Boolean(readOn || read?.guidesOnly) && page?.kind === 'book' && page.title !== BOOK_TOC;
  const [choosing, setChoosing] = useState('');
  useEffect(() => { setChoosing(''); }, [geoKey, read?.guide?.id, read?.k, guideOn]);
  const readNow = useRef<{ on: boolean; read: StageRead | null; hear: boolean }>({ on: false, read: null, hear: false });
  /** 点读一块:页面给了 read、课本的一课(不是目录;数学、科学也有)或练习册,分块里写了念法的块能点 */
  const hearOn = Boolean(read) && !read?.guidesOnly && ((page?.kind === 'book' && page.title !== BOOK_TOC) || page?.kind === 'workbook');
  readNow.current = { on: readOn, read: read ?? null, hear: hearOn };
  /** 这一课写了念法的块(场景坐标;分块拉下来才有) */
  const sayZones = useRef<SayZone[]>([]);
  /** 这一课点读的几块(场景坐标;文字层拉下来才有);手指按着的那一截;孩子上次动手的时刻(读到窗外时挪不挪窗) */
  const readParts = useRef<ReadPart[]>([]);
  // 语文正文、园地题和三张字词表只亮正在念的一截。汉语拼音仍保留整块预览。
  const focusClause = (part: ReadPart) => page?.kind === 'book' && page.layout === 'prose' && part.info.list !== '汉语拼音';
  const readPress = useRef<{ k: number; s: number } | null>(null);
  const readPressTimer = useRef(0);
  const readPainted = useRef('');
  /** 上回窗跟到的那一句(k.s);换了句才考虑挪窗 */
  const readPrevK = useRef('');
  const lastHand = useRef(0);

  // ---- 窗 ----
  /** 窗的大小(CSS 像素) */
  const vsize = (): [number, number] => { const r = view.current?.getBoundingClientRect(); return [r?.width || 1, r?.height || 1]; };
  const viewFit = () => zoom.current === 1 && beforeGuide.current?.key === geo.current?.key && beforeGuide.current?.fit;
  const viewScale = (vw: number, vh: number, fit = viewFit()) =>
    fit ? guideFitScale(fit, vw, vh) : (vw / BOOK_W) * zoom.current;
  /** 孩子翻页时窗宽由缩放档决定，边缘贴在书页内。 */
  const clamp = (c: Cam): Cam => {
    const [vw, vh] = vsize();
    const fit = viewFit(), s = viewScale(vw, vh, fit);
    const g = geo.current;
    const end = squareFocus.current !== undefined ? squareFocus.current + vh / s : latest.current.practice && guideBottom.current ? guideBottom.current : g?.hw ? captureBottom(g.hw, vh, s) : Math.max(g?.height ?? BOOK_W, guideBottom.current) + (nextNow.current ? NEXT_H : 0) + deskHeight.current / s;
    const h = fit ? Math.max(end, guideFitBottom(fit, vh / s)) : end;
    const hw = vw / 2 / s, hh = vh / 2 / s, top = g?.hw?.origin ?? 0;
    return { s, cx: hw * 2 >= BOOK_W ? BOOK_W / 2 : Math.min(BOOK_W - hw, Math.max(hw, c.cx)), cy: hh * 2 >= h - top ? top + hh : Math.min(h - hh, Math.max(top + hh, c.cy)) };
  };
  /** 窗现在看着的那一块(场景坐标) */
  const viewBox = (c = cam.current): Box => { const [vw, vh] = vsize(); return [c.cx - vw / 2 / c.s, c.cy - vh / 2 / c.s, c.cx + vw / 2 / c.s, c.cy + vh / 2 / c.s]; };
  const apply = (): void => {
    const [vw, vh] = vsize();
    const c = cam.current;
    if (paper.current) {
      const style = paper.current.style, hw = geo.current?.hw;
      style.transform = `translate(${vw / 2 - c.cx * c.s}px, ${vh / 2 - c.cy * c.s}px) scale(${c.s})`;
      style.setProperty('--inv', String(1 / c.s));
      if (hw && !hw.hasCards) {
        style.setProperty('--bk-capture-h', `${captureHeight(hw, vh, c.s)}px`);
        if (hw.more) style.setProperty('--bk-capture-x', `${c.cx}px`);
      }
    }
    drawNear();
    dayNow();
    if (geo.current?.pdf) peek(true);
    // 点中的那个字跟着窗:卡贴着它走,出了窗就收
    if (picked.current) { const at = screenOf(picked.current); if (at) pickAtRef.current?.(at); else unpickHere(true); }
    hanziTell();
    placeRibbon();
  };
  /** 老师写的田字格贴着的那一处此刻在屏幕上哪:变了才告诉页面 */
  const hanziTell = (): void => {
    const hz = latest.current.hanzi;
    if (!hz) { hanziSaid.current = ''; return; }
    const at = hz.box ? screenOf(hz.box) : null;
    const key = JSON.stringify([hz.n, at]);
    if (key === hanziSaid.current) return;
    hanziSaid.current = key;
    hanziAtRef.current?.(hz.n, at);
  };
  /** 一块(场景坐标)此刻在屏幕上的框(舞台 iframe 里的 CSS 像素);整块都在窗外 = null */
  const screenOf = (b: Box): Box | null => {
    const v = view.current;
    if (!v) return null;
    const r = v.getBoundingClientRect(), c = cam.current;
    const x = (sx: number): number => r.left + r.width / 2 + (sx - c.cx) * c.s, y = (sy: number): number => r.top + r.height / 2 + (sy - c.cy) * c.s;
    const out: Box = [x(b[0]), y(b[1]), x(b[2]), y(b[3])];
    return out[2] < r.left || out[0] > r.right || out[3] < r.top || out[1] > r.bottom ? null : out.map((n) => Math.round(n)) as Box;
  };
  // ---- 写字的白板占着窗底 ----
  /** 白板占了窗底多高(CSS 像素),没开是 0 */
  const deskHeight = useRef(0);
  /** 开白板前书停在哪、为露出这一格挪到了哪。收起时书还在挪到的地方就挪回去,孩子自己滚过就不动它 */
  const deskCam = useRef<{ from: Cam; to: Cam }>();
  const still = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** 这一格要是被白板或顶栏挡着,书挪到刚好露出它 */
  const revealCell = (): void => {
    const c = padCell.current, v = view.current;
    if (!c || !v || !deskHeight.current) return;
    const [vw, vh] = vsize(), now = cam.current;
    const x = (sx: number): number => vw / 2 + (sx - now.cx) * now.s, y = (sy: number): number => vh / 2 + (sy - now.cy) * now.s;
    const shift = (a: number, b: number, lo: number, hi: number): number => (b - a > hi - lo ? (a + b - lo - hi) / 2 : b > hi ? b - hi : a < lo ? a - lo : 0);
    const dx = shift(x(c.box[0]), x(c.box[2]), 14, vw - 14), dy = shift(y(c.box[1]), y(c.box[3]), LOOK_TOP_PX, vh - deskHeight.current - 14);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const from = deskCam.current && camTo.current === deskCam.current.to ? deskCam.current.from : { ...now };
    const to = clamp({ s: now.s, cx: now.cx + dx / now.s, cy: now.cy + dy / now.s });
    moveTo(to, !still());
    deskCam.current = { from, to };
  };
  /** 白板收起了:书挪回开白板前的地方 */
  const leaveDesk = (): void => {
    if (!deskHeight.current) return;
    const d = deskCam.current;
    deskHeight.current = 0;
    deskCam.current = undefined;
    const now = cam.current, to = clamp(d && camTo.current === d.to ? d.from : now);
    if (Math.abs(to.cx - now.cx) + Math.abs(to.cy - now.cy) > 0.5) moveTo(to, !still());
  };
  /** 书停稳了,正在写的那一格不在白板上面露着,就收起白板 */
  const checkDesk = (): void => {
    const c = padCell.current, v = view.current;
    if (!deskHeight.current || !v) return;
    if (!c) { leaveDesk(); return; }
    const at = screenOf(c.box), r = v.getBoundingClientRect();
    if (!at || at[3] <= r.top + LOOK_TOP_PX || at[1] >= r.bottom - deskHeight.current) closePad();
  };
  /** 不再跟着点中的那个字;tell = 告诉页面收卡(页面自己收的不用再说) */
  const unpickHere = (tell: boolean): void => {
    if (!picked.current) return;
    picked.current = null;
    svg.current?.querySelector('.bk-hl .bk-hit')?.remove();
    if (tell) pickAtRef.current?.(null);
  };

  // ---- 课本上的田字格:孩子写的字缩进格里;点空格开白板 ----
  /** 这一课几页上的田字格(场景坐标);文字层还没拉下来是空的 */
  const cellsHere = (): WritingCell[] => {
    const g = geo.current, p = lessonPage(latest.current);
    return g && (p?.kind === 'book' || p?.kind === 'workbook') ? joinEquations(bookCellsOf(g.lines, g.sheets, g.zones ?? []), g.practiceZones) : [];
  };
  /** 原书和老师看到的窗图共用回显坐标。长短不同的答题横线按实际笔迹居中。 */
  const cellPaths = (c: WritingCell, strokes: [number, number][][]): [number, number][][] => {
    if (c.checkbox && !readCheck(strokes)) return [];
    if (c.equation || c.response) return equationPaths(c.box, strokes);
    const [x1, y1, x2, y2] = c.box, k = Math.max(x2 - x1, y2 - y1) / CELL_UNIT;
    return strokes.map((st) => st.map(([x, y]) => [x1 + x * k, y1 + y * k] as [number, number]));
  };
  /** 数学答卷上的格用答卷那支铅笔,别的格是孩子在书上写的字 */
  const inSheet = (id: string): boolean => !!squares?.cells.includes(id) || questions.some(q => q.groups.some(g => g.includes(id)));
  const cellInk = (c: SceneCell): string => inSheet(c.id) ? WRITE_INK : TIAN.kid;
  const cellWidth = (c: SceneCell): number => Math.min(c.box[2] - c.box[0], c.box[3] - c.box[1]) * (inSheet(c.id) ? WRITE_WIDTH : TIAN.pen);
  // 输入法听写与手写共用横线。文字编码不能当作笔尖点列画回课本。
  const oralLine = (c: WritingCell, strokes: [number, number][][]) => {
    const oral = c.response === 'question' && decodeOral(strokes);
    if (!oral) return;
    const text = oral.replace(/[?？]$/, '') || oral;
    const [l, t, r, b] = c.box;
    return { text, x: (l + r) / 2, y: (t + b) / 2, size: Math.min((b - t) * .8, (r - l) / text.length) };
  };
  const inProse = (box: Box) => !!proseWork.current?.places.some(p => [...p.blanks.values()].some(b => overlaps(b, box)));
  const paintCells = (): void => {
    const layer = svg.current?.querySelector('.bk-cells');
    const p = lessonPage(latest.current);
    if (!layer) return;
    const written = p?.kid.cells ?? {};
    const out: SVGElement[] = [];
    for (const c of cellsHere()) {
      const st = written[c.id];
      // 跟学题的字另外存着，以前写在这一格的不再画，免得两份叠在一起
      if (!st?.length || inProse(c.box)) continue;
      const line = oralLine(c, st);
      if (line) {
        const label = el('text', { x: String(line.x), y: String(line.y), 'font-size': String(line.size),
          'text-anchor': 'middle', 'dominant-baseline': 'central', fill: cellInk(c), 'data-cell': c.id });
        label.textContent = line.text;
        out.push(label);
        continue;
      }
      if (c.equation) {
        const [l, t, r, b] = c.box;
        out.push(el('rect', { x: String(l - 2), y: String(t - 2), width: String(r - l + 4), height: String(b - t + 4), fill: '#fff' }));
      }
      const w = String(cellWidth(c));
      for (const pts of cellPaths(c, st)) out.push(el('path', { d: pathD(pts.length === 1 ? [pts[0], [pts[0][0] + 0.1, pts[0][1]]] : pts), fill: 'none', stroke: cellInk(c), 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-cell': c.id }));
    }
    layer.replaceChildren(...out);
  };
  /** 点中的地方是不是能写的格:空格、描红格,或写过的格(范字格照常点字) */
  const cellAt = (sx: number, sy: number): SceneCell | null => {
    if (readonly) return null;
    const written = lessonPage(latest.current)?.kid.cells ?? {};
    return cellsHere().find((c) => (c.kind !== 'model' || written[c.id]) && sx >= c.box[0] && sx <= c.box[2] && sy >= c.box[1] && sy <= c.box[3]) ?? null;
  };
  /** 能写的格:悬着(鼠标、笔)浅浅铺一层,手指按住深一点;正在写的那一格不铺 */
  const cellHinted = useRef<{ id: string; mode: 'press' | 'hover' } | null>(null);
  const cellPressTimer = useRef(0);
  /** 长按:到 LONG_MS 还按着没挪就点那个字;fired = 点中了,松手不再算轻点 */
  const longTimer = useRef(0);
  const longFired = useRef(false);
  const cellHint = (c: SceneCell | null, mode: 'press' | 'hover'): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    if (!c || c.id === padCell.current?.id) {
      if (cellHinted.current?.mode === mode || !c) { hl?.querySelector('.bk-cell-hint')?.remove(); cellHinted.current = null; }
      return;
    }
    if (cellHinted.current?.id === c.id && cellHinted.current.mode === mode) return;
    hl?.querySelector('.bk-cell-hint')?.remove();
    hl?.append(el('rect', { x: String(c.box[0]), y: String(c.box[1]), width: String(c.box[2] - c.box[0]), height: String(c.box[3] - c.box[1]), class: 'bk-cell-hint', fill: color ?? TEACHER_INK, 'fill-opacity': mode === 'press' ? '0.14' : '0.06', stroke: color ?? TEACHER_INK, 'stroke-opacity': mode === 'press' ? '0.6' : '0.42', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' }));
    cellHinted.current = { id: c.id, mode };
  };
  const markCell = (c: SceneCell | null): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    hl?.querySelector('.bk-cell-on')?.remove();
    if (hl && c) hl.append(el('rect', { x: String(c.box[0]), y: String(c.box[1]), width: String(c.box[2] - c.box[0]), height: String(c.box[3] - c.box[1]), class: 'bk-cell-on', fill: TIAN.on, 'fill-opacity': '0.12', stroke: TIAN.on, 'stroke-width': '4', 'vector-effect': 'non-scaling-stroke' }));
  };
  const openPad = (c: SceneCell, browse = false): void => {
    const p = lessonPage(latest.current), g = geo.current;
    if (p?.kind === 'book' && p.notebook && !p.kid.noted) {
      if (g) g.pendingPad = { cell: c, hand: lastHand.current, browse };
      return;
    }
    unpickHere(true);
    window.clearTimeout(cellPressTimer.current);
    cellHint(null, 'press');
    padCell.current = c;
    setWritingCell(c.id);
    setBrowsePaper(browse);
    markCell(c);
    setPad(c);
  };
  useEffect(() => {
    const g = geo.current;
    if (!g?.pendingPad || !page?.kid.noted || g.key !== geoKey) return;
    const { cell, hand, browse } = g.pendingPad;
    delete g.pendingPad;
    if (!readonly && lastHand.current === hand) openPad(cell, browse);
  }, [geoKey, page?.kid.noted]);
  /** stay = 笔正要在书上落下,书先不挪,抬笔以后(settled)再挪回去 */
  const closePad = (stay = false): void => {
    padCell.current = null;
    markCell(null);
    setPad(null);
    setPaperPlace(undefined);
    if (!stay) leaveDesk();
  };
  /** 写完这一格接着写哪一格:同一页上同一种格,先往右、再往下,写过的跳过。没有了就是 undefined */
  const nextCell = (c: SceneCell): SceneCell | undefined => {
    const written = lessonPage(latest.current)?.kid.cells ?? {}, sheet = (x: SceneCell): string => x.id.split('.')[0];
    const mid = (x: SceneCell): number => (x.box[1] + x.box[3]) / 2, tall = c.box[3] - c.box[1];
    /** 差不到半格高算同一排 */
    const after = (a: SceneCell, b: SceneCell): number => (Math.abs(mid(a) - mid(b)) > tall / 2 ? mid(a) - mid(b) : a.box[0] - b.box[0]);
    let best: SceneCell | undefined;
    for (const x of cellsHere()) {
      if (x.kind === 'model' || (x.kind === 'blank') !== (c.kind === 'blank') || sheet(x) !== sheet(c) || written[x.id]?.length ||
          inSheet(x.id) || inProse(x.box) || after(x, c) <= 0) continue;
      if (!best || after(x, best) < 0) best = x;
    }
    return best;
  };
  /** 范字的拼音:写字表里同一排的范字格上按住能读出来的那个音 */
  const cellPinyin = (c: SceneCell): string | undefined => {
    const g = geo.current;
    if (!g || !c.m || c.kind === 'blank') return;
    const model = cellsHere().filter(x => x.kind === 'model' && x.ch === c.m).sort((a, b) => Math.abs(a.box[1] - c.box[1]) - Math.abs(b.box[1] - c.box[1]))[0];
    return model && bookPick(g.lines, g.sheets, (model.box[0] + model.box[2]) / 2, (model.box[1] + model.box[3]) / 2)?.py;
  };
  /** 录像照记录的窗还原中心与倍率。孩子续课时回到记录的位置。 */
  const camFor = (b: Box): Cam => {
    const [vw, vh] = vsize();
    const w = b[2] - b[0], h = b[3] - b[1];
    if (w <= 0 || h <= 0) return clamp(cam.current);
    const cy = restorePhotoY((b[1] + b[3]) / 2, latest.current.viewSpace ?? null, geo.current?.hw?.space ?? null);
    const c = { cx: (b[0] + b[2]) / 2, cy, s: Math.min(vw / w, vh / h) };
    return readonly ? c : clamp(c);
  };
  /** 老师的「看」:窗大小不变,滚到那一块——放得下就摆在窗中间,放不下就块顶贴着窗顶(让过顶栏) */
  const lookAt = (b: Box): Cam => {
    const [vw, vh] = vsize();
    const s = viewScale(vw, vh);
    const fits = (b[3] - b[1]) * s <= vh - LOOK_TOP_PX * 2;
    return clamp({ s, cx: (b[0] + b[2]) / 2, cy: fits ? (b[1] + b[3]) / 2 : b[1] - LOOK_TOP_PX / s + vh / 2 / s });
  };
  /** 新卡在窗里就留在原处。手机第一张先放大，此后的新卡和重问都沿用手选的倍率。 */
  const voiceAvatar = useRef(avatar);
  voiceAvatar.current = avatar;
  const focusCam = (box: Box, first: boolean, bottomPad = 0): Cam => {
    const [vw, vh] = vsize();
    const phoneFirst = first && Math.min(vw, vh) < 600;
    if (phoneFirst) zoom.current = 2;
    let c = clamp(cam.current), visible = viewBox(c);
    if (phoneFirst || box[0] < visible[0] || box[2] > visible[2] || box[1] < visible[1] + LOOK_TOP_PX / c.s || box[3] > visible[3] - bottomPad / c.s) {
      c = lookAt(box); visible = viewBox(c);
    }
    const avatar = voiceAvatar.current;
    if (!avatar) return c;
    const left = visible[0] + avatar[0] * vw / c.s, right = visible[0] + avatar[2] * vw / c.s;
    const top = visible[1] + avatar[1] * vh / c.s, bottom = visible[1] + avatar[3] * vh / c.s;
    if (box[0] >= right || box[2] <= left || box[1] >= bottom || box[3] <= top) return c;
    const pad = 8 / c.s;
    const shifts = [box[3] - top + pad, box[1] - bottom - pad].sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const dy of shifts) {
      const candidate = clamp({ ...c, cy: c.cy + dy });
      if (bottomPad && (box[1] < visible[1] + dy + LOOK_TOP_PX / c.s || box[3] > visible[3] + dy - bottomPad / c.s)) continue;
      if (Math.abs(candidate.cy - c.cy - dy) < 1) return candidate;
    }
    return c;
  };
  const goCard = (box: Box, first: boolean): void => {
    moveTo(focusCam(box, first), true);
    moved.current = true;
    settled();
  };
  /** 老师「看」的那一块等着刷荧光:rows = 服务端找好的字行(look.rows);没给就照框(老师给的原框,不是留了边的 frameBox)在文字层里挑,字行还没到就先记着,到了(或等不到)再刷 */
  const looking = useRef<{ box: Box; rows?: Box[]; timer: number } | null>(null);
  const lookAnim = useRef(0);
  const flashLook = (b: Box, given?: Box[]): void => {
    if (readonly) return;
    if (looking.current) window.clearTimeout(looking.current.timer);
    looking.current = { box: b, ...(given?.length ? { rows: given } : {}), timer: window.setTimeout(() => paintLook(true), LOOK_WAIT_MS) };
    paintLook(false);
  };
  /** 刷荧光:块里的字行一行一行从左往右刷过去(行多了总共也不超过 LOOK_SPAN_MS),停一会儿淡掉;没有字行(白纸、没认出字)整块铺一层淡的。force = 不等字行了 */
  const paintLook = (force: boolean): void => {
    const L = looking.current, g = geo.current;
    const hl = svg.current?.querySelector('.bk-hl');
    if (!L || !g || !hl) return;
    const rows = L.rows ?? bookRows(g.lines, g.sheets, L.box);
    if (!rows.length && !force && !g.linesDone) return;
    window.clearTimeout(L.timer);
    looking.current = null;
    cancelAnimationFrame(lookAnim.current);
    hl.querySelector('.bk-look')?.remove();
    const wash = !rows.length;
    const grp = el('g', { class: wash ? 'bk-look bk-look-wash' : 'bk-look' });
    const boxes = wash ? [L.box] : rows.map((r): Box => [r[0] - LOOK_PAD[0], r[1] - LOOK_PAD[1], r[2] + LOOK_PAD[0], r[3] + LOOK_PAD[1]]);
    const rects = boxes.map((r) => { const e = el('rect', { x: String(r[0]), y: String(r[1]), width: '0', height: String(Math.max(4, r[3] - r[1])), rx: '6' }); grp.append(e); return { e, w: Math.max(4, r[2] - r[0]) }; });
    hl.append(grp);
    const still = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const sweep = wash || still ? 0 : LOOK_SWEEP_MS;
    const step = wash || still || rects.length < 2 ? 0 : Math.min(LOOK_STEP_MS, (LOOK_SPAN_MS - LOOK_SWEEP_MS) / (rects.length - 1));
    const fadeAt = (rects.length - 1) * step + sweep + LOOK_HOLD_MS;
    const t0 = performance.now() + LOOK_DELAY_MS;
    const tick = (now: number): void => {
      if (!grp.isConnected) return;
      const t = now - t0;
      rects.forEach(({ e, w }, i) => { const k = sweep ? Math.min(1, Math.max(0, (t - i * step) / sweep)) : t >= 0 ? 1 : 0; e.setAttribute('width', String(w * (1 - (1 - k) ** 3))); });
      grp.setAttribute('opacity', String(Math.min(1, Math.max(0, 1 - (t - fadeAt) / LOOK_FADE_MS))));
      if (t < fadeAt + LOOK_FADE_MS) lookAnim.current = requestAnimationFrame(tick);
      else grp.remove();
    };
    lookAnim.current = requestAnimationFrame(tick);
  };
  /** 窗去老师看的那一块(frame = 留了边的,窗照它摆)、刷荧光(raw = 老师给的原框) */
  const goLook = (frame: Box, raw: Box, rows?: Box[]): void => { moveTo(lookAt(frame), true); flashLook(raw, rows); };
  /** 照片可能比窗高得多，整张的「看」只露出页顶。圈词时按词框带过去，给顶栏和字幕留位置。 */
  const goMarks = (box: Box): void => {
    const [vw, vh] = vsize();
    const s = cam.current.s;
    if ((box[2] - box[0]) * s > vw || (box[3] - box[1]) * s > vh - LOOK_TOP_PX - LOOK_BOTTOM_PX) zoom.current = 1;
    const to = focusCam(box, false, LOOK_BOTTOM_PX);
    if (to.s === s && to.cx === cam.current.cx && to.cy === cam.current.cy) return;
    moveTo(to, !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    reportMove();
  };
  /**
   * 白纸条开着:题目顶着窗口最上面,下面是白纸条;题目太高(带一大幅图),白纸条剩不下窗口的 STRIP_SHOW 就往下挪,
   * 让白纸条从窗口中间偏上开始(题目上面那截滚出去,孩子要看再往回拖)
   */
  const goStrip = (q: Box): void => {
    const [vw, vh] = vsize();
    const slots = geo.current?.hw && latestStrip.current?.lay.slots;
    const writing = slots && slots.at(-1)?.item.kind === 'write' ? slots : null;
    // 两倍看题时也要看得全英文问答。字条继续加长时跟到新写的末行。
    if (writing?.some(slot => slot.box[0] < BOOK_W / 4 || slot.box[2] > BOOK_W * 3 / 4)) zoom.current = 1;
    const s = (vw / BOOK_W) * zoom.current;
    const top = LOOK_TOP_PX / s, win = vh / s;
    const space = latest.current.practice ? Math.min(180 / s, win * STRIP_SHOW) : win * STRIP_SHOW;
    const written = writing?.at(-1)?.box[3];
    const y0 = Math.max(q[1] - top, q[3] - win + space, written ? written + LOOK_BOTTOM_PX / s - win : -Infinity);
    moveTo(clamp({ s, cx: BOOK_W / 2, cy: y0 + win / 2 }), !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (writing && !readonly) reportMove();
    if (!latest.current.practice) flashLook(q);
  };
  /** 老师没写「看」:页宽铺满窗、第一页的顶贴着窗顶(2026-11-14:原来整页塞进窗,横屏两边各空一大块;顶栏浮在上面,不占地方) */
  const pageTop = (startY = 0): Cam => {
    const [vw, vh] = vsize();
    const s = vw / BOOK_W;
    return clamp({ s, cx: BOOK_W / 2, cy: Math.max(0, startY - LOOK_TOP_PX / s) + vh / 2 / s });
  };
  /** 进门页宽铺满，首拍白纸从半屏开始，较短的续拍区由 clamp 贴底。 */
  const hwStart = (hw: HwGeo): Cam => {
    const [vw] = vsize();
    return clamp({ s: vw / BOOK_W, cx: BOOK_W / 2, cy: hw.tail });
  };
  /** 窗中间在哪一天;最后那张白纸露出来过半截窗就是今天(手机竖着窗高,白纸在下面露着时中间还在前一天);变了告诉页面 */
  const dayTold = useRef('');
  const dayNow = (): void => {
    const g = geo.current, hw = g?.hw, p = lessonPage(latest.current);
    if (g && p?.kind === 'courseware' && g.key === p.id) {
      const n = String(bookPageAt(g.sheets, cam.current.cy));
      if (dayTold.current !== p.id + n) { dayTold.current = p.id + n; onDayRef.current?.(n, []); }
      return;
    }
    if (readonly || !g || !hw || p?.kind !== 'photo' || g.key !== sourceKey(p, 0)) return;
    const cy = cam.current.cy, [, vh] = vsize(), half = vh / 2 / cam.current.s;
    let d = hw.days[0]?.day ?? hw.today;
    for (const x of hw.days) if (x.top <= cy) d = x.day;
    if (hw.tail <= cy + half * 0.5) d = hw.today;
    const visible = g.sheets.filter((sh) => sh.top < cy + half && sh.top + sh.height > cy - half).map((sh) => p.photos[sh.n - 1].src);
    const older = !readonly && moved.current && cy - half <= hw.origin + 1 ? p.older : undefined;
    const key = JSON.stringify([d, visible, older]);
    if (key !== dayTold.current) { dayTold.current = key; onDayRef.current?.(d, visible, older); }
  };
  const onDayRef = useRef(onDay);
  onDayRef.current = onDay;
  /** 上一次是程序把窗挪到了哪。孩子自己一动就清掉 */
  const camTo = useRef<Cam>();
  const moveTo = (to: Cam, animate: boolean): void => {
    cancelAnimationFrame(glide.current);
    camTo.current = to;
    const from = { ...cam.current };
    const [, vh] = vsize();
    const far = Math.abs(to.cy - from.cy) * Math.min(from.s, to.s) > vh * 3;
    if (!animate || far) { cam.current = to; apply(); scheduleSharp(); checkDesk(); return; }
    const t0 = performance.now();
    const tick = (now: number): void => {
      const x = Math.min(1, (now - t0) / GLIDE_MS), k = ease(x);
      // 倍数按比例插(放大缩小看着匀)
      cam.current = { cx: from.cx + (to.cx - from.cx) * k, cy: from.cy + (to.cy - from.cy) * k, s: from.s * Math.pow(to.s / from.s, k) };
      apply();
      if (x < 1) glide.current = requestAnimationFrame(tick); else { scheduleSharp(); checkDesk(); }
    };
    glide.current = requestAnimationFrame(tick);
  };

  // ---- 画面 ----
  /** 停下来以后把窗里那一块照屏幕的像素重画一张盖上去(先画的那张放大了糊) */
  const scheduleSharp = (): void => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => void drawSharp(), 250);
    scheduleShot();
  };
  // ---- 交窗里的图 ----
  const shotTimer = useRef(0);
  const shotKey = useRef('');
  const shotTries = useRef(0);
  /** 老师那一层的样子(记号变了,窗里的图要重交) */
  const teacherKey = useRef('');
  /** 正在写的那一格(state 画白板或答卷;ref 给轻点、挪窗用) */
  const [pad, setPad] = useState<SceneCell | null>(null);
  const [paperPlace, setPaperPlace] = useState<PaperPlace>();
  const [browsePaper, setBrowsePaper] = useState(false);
  const padCell = useRef<SceneCell | null>(null);
  /** 语文答卷的白板开着没有 */
  const [paperDesk, setPaperDesk] = useState(false);
  /** 点中的那个字(场景坐标):卡开着时跟着它 */
  const picked = useRef<Box | null>(null);
  const pickAtRef = useRef(onPickAt);
  pickAtRef.current = onPickAt;
  const hanziAtRef = useRef(onHanziAt);
  hanziAtRef.current = onHanziAt;
  /** 上一次告诉页面的老师田字格贴在哪(没变不再说) */
  const hanziSaid = useRef('');
  const scheduleShot = (): void => {
    if (!onShot || readonly) return;
    window.clearTimeout(shotTimer.current);
    shotTimer.current = window.setTimeout(shoot, SHOT_MS);
  };
  /** 田字格里写的字变过几回(窗图要不要重交照它;不拿整份笔画比,格子多了太长) */
  const cellsRev = useRef(0);
  /** 窗图的样子:窗、老师那一层、孩子的笔画、格子里写的、白纸条都没变就是同一张 */
  const shotKeyOf = (g: { key: string }, box: Box): string => `${g.key}|${box.join(',')}|${teacherKey.current}|${lessonPage(latest.current)?.kid.rings?.map((r) => r.id + (r.old ? '-' : '+')).join()}|${ink.current.length}|${cellsRev.current}|${stripKeyRef.current}|${sInk.current.length}`;
  const visibleDrawn = (g: Geo, b: Box): boolean => g.sheets.every((sh) => sh.top >= b[3] || sh.top + sh.height <= b[1] || g.drawn.has(sh.n));
  /** 窗里的页都画好了才交;窗、老师的卡、孩子的笔画都没变就不再交 */
  const shoot = (): void => {
    const g = geo.current;
    if (!g || !onShot || readonly || touchId.current !== null || pen.current) return;
    const b = viewBox();
    if (!visibleDrawn(g, b)) { if (shotTries.current++ < 20) scheduleShot(); return; }
    shotTries.current = 0;
    const box = b.map((v) => Math.round(v)) as Box;
    const key = shotKeyOf(g, box);
    if (key === shotKey.current) return;
    const image = snapshot('image/jpeg');
    if (!image) return;
    shotKey.current = key;
    onShot(box, image, g.hw?.space ?? undefined);
  };
  const drawSharp = async (): Promise<void> => {
    const g = geo.current, cv = sharp.current;
    if (!g || !cv) return;
    sharpTask.current?.cancel();
    const c = cam.current;
    const dpr = window.devicePixelRatio || 1;
    const [x0, y0, x1, y1] = viewBox(c);
    // 先画的那张够清楚就不用
    const need = c.s * dpr;
    const have = Math.min(...g.sheets.map((sh) => (g.base.get(sh.n)?.width ?? 0) / BOOK_W));
    if (need <= have * 1.15) { cv.style.display = 'none'; return; }
    let k = need;
    const w = (x1 - x0) * k, h = (y1 - y0) * k;
    if (w * h > SHARP_MAX_PX) k *= Math.sqrt(SHARP_MAX_PX / (w * h));
    if (!g.pdf) { cv.style.display = 'none'; return; }
    const doc = await openDoc(g.pdf);
    const tmp = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round((x1 - x0) * k));
    tmp.height = Math.max(1, Math.round((y1 - y0) * k));
    let cancelled = false;
    sharpTask.current = { cancel: () => { cancelled = true; } };
    // 一页一页画它露在窗里的那一截(白底),再拼进窗那一块;页和页之间的缝空着(透出底下先画的那层和纸色)。
    // 不能几页画进同一张透明画布:pdf.js 把透明底画成黑的
    const ctx = tmp.getContext('2d');
    for (const sh of g.sheets) {
      const ix0 = Math.max(x0, 0), iy0 = Math.max(y0, sh.top), ix1 = Math.min(x1, BOOK_W), iy1 = Math.min(y1, sh.top + sh.height);
      if (ix1 <= ix0 || iy1 <= iy0 || cancelled || !ctx) continue;
      const page = await doc.getPage(sh.n);
      if (cancelled) return;
      const part = document.createElement('canvas');
      part.width = Math.max(1, Math.round((ix1 - ix0) * k));
      part.height = Math.max(1, Math.round((iy1 - iy0) * k));
      const vp = page.getViewport({ scale: sh.s * k });
      const task = page.render({ canvas: part, viewport: vp, transform: [1, 0, 0, 1, -ix0 * k, (sh.top - iy0) * k], background: '#ffffff', annotationMode: 0 });
      sharpTask.current = { cancel: () => { cancelled = true; task.cancel(); } };
      try { await task.promise; } catch { return; }
      ctx.drawImage(part, Math.round((ix0 - x0) * k), Math.round((iy0 - y0) * k));
    }
    if (cancelled || geo.current !== g) return;
    cv.width = tmp.width; cv.height = tmp.height;
    cv.getContext('2d')?.drawImage(tmp, 0, 0);
    Object.assign(cv.style, { display: 'block', left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
  };

  /**
   * 老师的记号:圈(一笔画出来)、划、加点、盖拼音的块、盖住印好的字;孩子揭开过的不再盖。
   * 已经在页上的不重画(圈的画出来那一下只放一次),只换新旧(.bk-old);状态里没了的圈、划、加点淡出再拿掉
   */
  const paintTeacher = useCallback((l: Lesson) => {
    const layer = svg.current?.querySelector('.bk-teacher');
    const p = lessonPage(l);
    if (!layer || !p) return;
    const opened = new Set(p.kid.revealed);
    const fresh = markFresh(l, p);
    const have = new Map<string, Element>();
    for (const e of Array.from(layer.children)) if (!e.classList.contains('bk-gone')) have.set(e.getAttribute('data-key') ?? '', e);
    const make = (k: string, text: string, box: Box): SVGElement => {
      const line = { fill: 'none', stroke: TEACHER_INK, 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' };
      if (k === '圈') return el('path', { d: pathD(ringPath(box, seedOf(text))), ...line, class: 'bk-mark bk-ring', 'data-text': text, pathLength: '1' });
      if (k === '划') return el('path', { d: pathD(underPath(box)), ...line, class: 'bk-mark bk-ring', 'data-text': text, pathLength: '1' });
      if (k === '加点') {
        const g = el('g', { class: 'bk-mark bk-dots', 'data-text': text });
        for (const d of dotSpots(box, text)) g.append(el('circle', { cx: String(d.cx), cy: String(d.cy), r: String(d.r), fill: TEACHER_INK }));
        return g;
      }
      // 遮:字头上一条(拼音印在字的正上方);盖:印好的字整个盖住(和 book.ts 的 build 一样大)
      const h = box[3] - box[1];
      const r = k === '遮' ? [box[0] - h * 0.1, box[1] - h * 0.95, box[2] - box[0] + h * 0.2, h * 0.9, h * 0.15] : [box[0] - h * 0.25, box[1] - h * 0.2, box[2] - box[0] + h * 0.5, h * 1.4, h * 0.2];
      return el('rect', { x: String(r[0]), y: String(r[1]), width: String(r[2]), height: String(r[3]), rx: String(r[4]), fill: '#f1e6c8', stroke: '#d9c9a3', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke', class: 'bk-cover', 'data-cover': text });
    };
    p.teacher.marks.forEach(({ k, text, box: raw }, i) => {
      const box = paperBox(geo.current?.hw?.space ?? null, raw);
      if ((k === '遮' || k === '盖') && opened.has(text)) return;
      const key = `${k}|${text}|${box.join(',')}`;
      let e = have.get(key);
      if (e) have.delete(key);
      else { e = make(k, text, box); e.setAttribute('data-key', key); layer.append(e); }
      if (e.classList.contains('bk-mark')) e.classList.toggle('bk-old', !fresh[i]);
    });
    // 状态里没了的:圈、划、加点淡出;揭开的、擦掉的盖住的直接拿掉
    for (const e of have.values()) {
      if (!e.classList.contains('bk-mark')) { e.remove(); continue; }
      e.classList.add('bk-gone');
      window.setTimeout(() => e.remove(), MARK_GONE_MS);
    }
  }, []);

  /** 作业本:照片上以前的记号(只看;照片在这一页上的哪儿就挪到哪儿) */
  const pastRef = useRef(past);
  pastRef.current = past;
  const paintPast = useCallback(() => {
    const layer = svg.current?.querySelector('.bk-past');
    if (!layer) return;
    const p = lessonPage(latest.current);
    const out: SVGElement[] = [];
    if (p?.kind === 'photo' && p.day) {
      p.photos.forEach((ph, i) => {
        const got = pastRef.current?.[ph.src];
        if (!got) return;
        const top = geo.current!.sheets[i].top;
        const g = el('g', { transform: `translate(0 ${top})` });
        const line = { fill: 'none', stroke: TEACHER_INK, 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' };
        for (const m of got.marks) {
          const cls = `bk-mark${m.old ? ' bk-old' : ''}`;
          if (m.k === '圈') g.append(el('path', { d: pathD(ringPath(m.box, seedOf(m.text))), ...line, class: cls }));
          else if (m.k === '划') g.append(el('path', { d: pathD(underPath(m.box)), ...line, class: cls }));
          else if (m.k === '加点') {
            const d = el('g', { class: `${cls} bk-dots` });
            for (const s2 of dotSpots(m.box, m.text)) d.append(el('circle', { cx: String(s2.cx), cy: String(s2.cy), r: String(s2.r), fill: TEACHER_INK }));
            g.append(d);
          }
        }
        for (const st of got.ink) g.append(el('path', { d: pathD(st), fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9', class: 'bk-past-ink' }));
        out.push(g);
      });
    }
    layer.replaceChildren(...out);
  }, []);

  /** 孩子画的几笔 */
  const paintInk = useCallback(() => {
    const layer = svg.current?.querySelector('.bk-ink');
    if (!layer) return;
    const common = { fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9' };
    const out = ink.current.map(st => el('path', { d: pathD(st), transform: `translate(0 ${paperOffset(geo.current?.hw?.space ?? null, st[0][1])})`, ...common }));
    layer.replaceChildren(...out);
    // 同一行英文在不同设备上用的字体有差别，只有实际超宽时才收紧。
    for (const line of layer.querySelectorAll<SVGTextElement>(':scope > text.bk-strip-text')) {
      if (line.getComputedTextLength() > STRIP_TEXT_W) {
        line.setAttribute('textLength', String(STRIP_TEXT_W));
        line.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    }
    setMarks(ink.current.length + sInk.current.length);
  }, []);

  /** 白纸条:紧贴题的下沿盖一条白纸,上面照 stripLayout 摆图形、写字;孩子在上面画的跟着它;能转的图形旁边一颗转的钮 */
  const stripKeyRef = useRef('');
  const paintStrip = useCallback(() => {
    const layer = svg.current?.querySelector('.bk-strip');
    if (!layer) return;
    const st = latestStrip.current;
    const p = lessonPage(latest.current);
    if (!st || !p) { layer.replaceChildren(); return; }
    const [x1, y1, x2, y2] = st.lay.rect;
    const out: SVGElement[] = [
      el('rect', { x: String(x1), y: String(y1), width: String(x2 - x1), height: String(y2 - y1), fill: STRIP_FILL, class: 'bk-strip-bg' }),
      el('path', { d: `M${x1} ${y1}H${x2}`, stroke: STRIP_EDGE, 'stroke-width': '2', 'stroke-dasharray': '10 8', 'vector-effect': 'non-scaling-stroke', fill: 'none' }),
    ];
    if (latest.current.practice) {
      // 淡点只用来对齐数位，交给老师的图仍然是一张白纸。
      const pattern = el('pattern', { id: 'bk-paper-dot', patternUnits: 'userSpaceOnUse', width: '32', height: '32' });
      pattern.append(el('circle', { cx: '16', cy: '16', r: '1.6', fill: '#dee6e3' }));
      out.push(pattern, el('rect', { x: '0', y: String(y1 + 6), width: String(BOOK_W), height: String(y2 - y1 - 6), fill: 'url(#bk-paper-dot)' }));
    }
    for (const slot of st.lay.slots) {
      if (slot.item.kind === 'write') {
        const t = el('text', { x: String((slot.box[0] + slot.box[2]) / 2), y: String((slot.box[1] + slot.box[3]) / 2), 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': String(slot.font), fill: '#1e1e1e', class: 'bk-strip-text' });
        t.textContent = slot.item.text;
        out.push(t);
        continue;
      }
      const deg = p.kid.turns[`${st.key}#${slot.n}`] ?? 0;
      const g = el('g', { transform: `translate(${slot.ox} ${slot.oy}) scale(${slot.scale})`, class: 'bk-shape' });
      for (const k of slotSkeletons(slot, deg)) { const e = skeletonEl(k); if (e) g.append(e); }
      out.push(g);
      // 方向盘:右边一颗转的钮(请了转才有)
      if (slot.scene?.turns.length && canTurnRef.current) {
        const r = 34, cx = Math.min(BOOK_W - r - 8, slot.box[2] + r + 12), cy = slot.box[1] + r + 8;
        const b = el('g', { class: 'bk-turn', 'data-item': `${st.key}#${slot.n}`, 'data-deg': String(deg), 'data-x': String(cx), 'data-y': String(cy), 'data-r': String(r) });
        b.append(el('circle', { cx: String(cx), cy: String(cy), r: String(r), fill: '#fff4d6', stroke: '#e0a800', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' }));
        b.append(el('path', { d: `M${cx + 14} ${cy - 6}A16 16 0 1 0 ${cx + 6} ${cy + 14}M${cx + 14} ${cy - 6}l2 -12M${cx + 14} ${cy - 6}l-12 -2`, fill: 'none', stroke: '#b07d00', 'stroke-width': '3', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
        out.push(b);
      }
    }
    const common = { fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9' };
    for (const stroke of sInk.current) out.push(el('path', { d: pathD(stroke), ...common }));
    layer.replaceChildren(...out);
    setMarks(ink.current.length + sInk.current.length);
  }, []);
  const canTurnRef = useRef(canTurn);
  canTurnRef.current = canTurn;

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
    if (geo.current?.key === geoKey) return;
    pendingFrame.current = null;
    // 转屏后可能马上交照片。旧页排队的视口上报不能把新照片的页顶记成孩子最后看的位置。
    window.clearTimeout(reportTimer.current);
    let cancelled = false;
    setPhase('loading');
    (async () => {
      const pdfUrl = p.kind === 'book' ? `/api/kid/textbook/pdf?b=${encodeURIComponent(p.src)}` : null;
      const bookQuery = p.kind === 'book' ? new URLSearchParams({ b: p.src, p: `${p.pages[0]}-${p.pages[p.pages.length - 1]}`, ...(p.entry ? { e: p.entry } : { l: p.title }) }) : null;
      const fetchLines = () => fetch(`/api/kid/textbook/lines?${bookQuery}&summary=1`, { cache: 'no-store' }).catch(() => null);
      const bookLines = bookQuery ? fetchLines()
        .then(r => !cancelled && (!r || r.status >= 500) ? fetchLines() : r)
        .then(async r => r?.ok ? await r.json() as { pages?: BookPage[]; zones?: ZonePage[]; revision?: string; generation?: string; followZones?: string[]; legacyFollow?: Record<string, BookFollow>; activities?: BookActivities; practiceZones?: string[]; blankSizes?: Record<string, BlankSize[]>; gridTools?: Record<string, BookMathTool>; moving?: Record<string, number[][]>; sharing?: Record<string, number[][]> } : null)
        .catch(() => null) : null;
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
      for (const old of Array.from(host.querySelectorAll('.bk-page'))) old.remove();
      tocShow(null, 'press');
      for (const sh of sheets) {
        const cv = document.createElement('canvas');
        cv.className = cut > 0 ? 'bk-page bk-joined' : 'bk-page';
        Object.assign(cv.style, { left: '0px', top: `${sh.top}px`, width: `${BOOK_W}px`, height: `${sh.height}px` });
        host.prepend(cv);
        base.set(sh.n, cv);
      }
      const g: Geo = { key: geoKey, pdf: pdfUrl, sheets, height, aspect, base, drawn: new Set(), lines: photoPages, linesDone: p.kind !== 'book' && p.kind !== 'photo' && p.kind !== 'workbook', hw };
      const sameBook = hw && geo.current?.hw?.today === hw.today;
      const preceding = hw && geo.current?.hw && hw.origin < geo.current.hw.origin;
      geo.current = g;
      dayTold.current = '';
      setGeoRev((n) => n + 1);
      readParts.current = []; sayZones.current = []; readPress.current = null; readPrevK.current = ''; paintRead();
      if (svg.current) {
        const top = hw?.origin ?? 0;
        svg.current.setAttribute('viewBox', `0 ${top} ${BOOK_W} ${height - top}`);
        Object.assign(svg.current.style, { top: `${top}px`, width: `${BOOK_W}px`, height: `${height - top}px` });
      }
      if (sharp.current) sharp.current.style.display = 'none';
      // 这一页上孩子画的、老师的记号照状态摆(换页再回来还在)
      ink.current = (lessonPage(latest.current)?.kid.ink ?? []).map((st) => st.slice());
      paintInk();
      paintTeacher(latest.current);
      // 书上的格只用纸张尺寸和分块，可和 PDF 一起装。讲解要从画好的 PDF 取方格纹理，留到后面再装。
      const material = bookLines?.then(j => {
        if (cancelled || geo.current !== g) return null;
        if (Array.isArray(j?.pages)) g.lines = j.pages;
        if (Array.isArray(j?.zones)) g.zones = j.zones;
        // 整式的原笔存于首格。首次回显前就要合并印刷格，后续加载讲解不会触发笔迹重绘。
        g.activities = j?.activities;
        g.legacyFollow = j?.legacyFollow;
        g.practiceZones = j?.practiceZones;
        g.blankSizes = j?.blankSizes;
        paintCells();
        return j;
      });
      // 换了一页从页宽看起;老师让看过哪里就到那里;录像照孩子停下的窗
      const L = latest.current.look, saved = latest.current.view;
      const freshCard = L?.card && (sameBook ? L.n !== lookedN.current : !saved);
      const keepCam = sameBook && (preceding || !!L?.card);
      if (!keepCam) zoom.current = hw && saved && saved[2] - saved[0] <= BOOK_W * 0.55 ? 2 : 1;
      lookedN.current = L?.n ?? -1;
      // 目录上点了书签那一截:翻过去以后停在书签那一页的页顶
      const want = wantPage.current && p.kind === 'book' && performance.now() - wantPage.current.t < 4000 ? sheets.find((sh) => sh.n === wantPage.current!.n) : undefined;
      if (want) wantPage.current = null;
      if (want) cam.current = pageTop(want.top);
      else if (saved && (readonly || p.kind === 'courseware' || (hw && !sameBook))) {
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
      if (freshCard && !readonly) { moved.current = true; settled(); }
      if (L && !L.card && !readonly && !preceding) flashLook(L.box, L.rows);
      // 有旧答案时让原纸和笔迹一起出现，只等窗里的纸。没写过的课仍能提前点题。
      let restoring = !!material && Object.keys(lessonPage(latest.current)?.kid.cells ?? {}).length > 0;
      const showPaper = () => { restoring = false; host.style.visibility = ''; setPhase('ready'); };
      if (restoring) host.style.visibility = 'hidden';
      else showPaper();
      // 每页先画一张(从窗里看得见的那页起);照片只画窗附近的(drawNear,apply 里已经起了)
      const order = p.kind === 'photo' || p.kind === 'courseware' ? [] : [...sheets].sort((a, b) => Math.abs(a.top + a.height / 2 - cam.current.cy) - Math.abs(b.top + b.height / 2 - cam.current.cy));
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
        if (restoring && visibleDrawn(g, viewBox())) {
          await material;
          if (cancelled || geo.current !== g) return;
          showPaper();
        }
        if (!g.previewed) peek();
      }
      if (restoring) showPaper(); // 某页没画出来，仍可翻看其余页。
      if (!g.sheets.length) peek();
      scheduleSharp();
      // 点字要的行和字:课本照 PDF 的文字层,照片照认出来的(认完以前一直是空的,等一会儿再拉)
      if (p.kind === 'book') {
        const j = await material;
        if (cancelled || geo.current !== g) return;
        g.followZones = j?.followZones; g.generation = j?.generation;
        g.revision = j?.revision; g.gridTools = j?.gridTools;
        g.series = gridSeriesKeys(j?.gridTools);
        if (j?.revision) onMaterial?.(p.id, j.revision, j.generation, g.series);
        geo.current.guides = pageGuides(geo.current.zones ?? [], geo.current.sheets, geo.current.base, doc);
        geo.current.linesDone = true;
        // 朗读块在前，课后题只有讲解编号，没有可点读的截。位置与服务端合成时共用。
        const { lines, sheets, zones } = geo.current;
        const texts = p.title === BOOK_TOC ? [] : bookPlaybackTexts(lines, zoneBlocks(lines, zones ?? [], p.layout), p.layout);
        readParts.current = readPartsOf(lines, sheets, texts);
        if (j?.generation && j.moving) {
          const queries = new Map<string, Promise<void>>();
          for (const part of readParts.current) {
            const guide = part.info.guide;
            guide?.methods.forEach((m, i) => {
              m.moving = j.moving?.[guide.id]?.[i] ?? [];
              m.sharing = j.sharing?.[guide.id]?.[i];
            });
          }
          g.loadGuide = id => {
            const pending = queries.get(id);
            if (pending) return pending;
            const entry = g.guides?.find(e => e.id === id);
            if (!entry) return Promise.resolve();
            const q = new URLSearchParams({ b: p.src, generation: j.generation!, page: String(entry.page), id });
            const task = fetch('/api/kid/textbook/guide?' + q).then(async res => {
              if (!res.ok) throw new Error('讲稿读取失败');
              const script: BookExplanation = await res.json();
              if (g !== geo.current) return;
              const zone = { id, kind: 'problem' as const, label: entry.label, box: entry.box, regions: entry.regions, explanation: script };
              const [full] = pageGuides([{ page: entry.page, zones: [zone] }], g.sheets, g.base, doc);
              if (full) {
                // 只替换与讲稿有关的字段。原书画布是只读 getter，保留题区引用供答卷和跟学复用。
                entry.script = full.script;
                entry.images = full.images;
                entry.detail = full.detail;
                setGeoRev(n => n + 1);
              }
            }).catch(() => { queries.delete(id); });
            queries.set(id, task);
            return task;
          };
        }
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
    })().catch((e: unknown) => onError(e instanceof Error ? e.message : String(e)));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoKey]);

  // ---- 点读:课文切好了告诉页面(它的 ▶ 没点过截也能读);页面说在读哪一块哪一截就铺那一截;读到窗外的一截,孩子一会儿没动手就把窗挪过去(动过就不抢) ----
  // 翻课后新画布尚未装好，上一课也可能仍是 ready。不要给旧分块贴上新课名。
  const partsReady = phase === 'ready' && geo.current?.key === geoKey && geo.current?.linesDone;
  const partsKey = partsReady && (readOn || (guideOn && geo.current?.guides?.length))
    ? JSON.stringify([geoKey, readParts.current.map((pt) => pt.sents.length), readParts.current.map((pt) => [pt.no, pt.info])]) : '';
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
  const sourceGuide = page?.kind === 'book' && read?.guide ? geo.current?.guides?.find(g => g.id === read.guide!.id) : undefined;
  useEffect(() => {
    if (read?.guide) void geo.current?.loadGuide?.(read.guide.id);
  }, [read?.guide?.id, sourceGuide, geoKey]);
  const guidedMethod = sourceGuide?.script.methods.find(m => m.id === read?.guide?.method);
  const guidedSteps = guidedMethod?.steps;
  const guideCue = guidedSteps?.[read?.s ?? 0];
  const notes = guideNotes(guidedSteps ?? [], read?.guide?.from ?? 0, read?.s ?? 0, sourceGuide?.box[0] ?? 0);
  // 课本印出的解题过程在提示时仍被纸盖住，主动要求讲解时才露出来。
  const showingHint = read?.guide?.clip === 'hint' || read?.guide?.clip === 'peek';
  // 提示只露本小问。把点阵和分盘接在可见题干下，取景和交给老师的示范图也用这个位置。
  const placing = !!(guideCue?.groups || guideCue?.share || notes.work);
  const hintBox = showingHint && placing && example ? example.box : undefined;
  const playingGuide = useMemo(() => {
    if (!sourceGuide || !hintBox) return sourceGuide;
    const { box, top, sy } = sourceGuide;
    return { ...sourceGuide, box: [box[0], (hintBox[1] - top) / sy, box[2], (hintBox[3] - top) / sy] as Box };
  }, [sourceGuide, hintBox]);
  const activePart = practice ? readParts.current.findIndex(pt => pt.info.guide?.id === practice.zone && pt.info.guide.page === practice.page) : -1;
  const practiceInfo = readParts.current[activePart]?.info;
  // 播放时暂时让出演示纸。回到本小问才恢复孩子那一副，换版后不套用旧坐标。
  const cutKey = partsReady && question && page?.kind === 'book' && page.layout === 'math' ? practiceKey(question) : undefined;
  const tools = geo.current?.gridTools;
  const savedKey = cutKey && question ? cutToolKey(question, tools?.[practiceKey({ ...question, start: 0 })]) : undefined;
  const cutTool = savedKey ? tools?.[savedKey] : undefined;
  const cutRevision = cutTool && geo.current?.revision;
  const series = cutTool && 'rows' in cutTool && cutKey && geo.current?.series?.includes(cutKey) ? cutTool : undefined;
  const guides = gridSession && !readonly && partsReady && page?.kind === 'book' && page.notebook?.source === SQUARES_SOURCE
    ? geo.current?.guides : undefined;
  const practiceZones = geo.current?.practiceZones;
  const available = useMemo(() => guides?.filter(g => practiceZones?.includes(g.id)), [guides, practiceZones]);
  const questions = useMemo(() => available ? practicePage(available, tools) : [], [available, tools]);
  const squares = currentSquares(questions, question, pad?.id);
  // 只拦下已经配齐题号、讲解和答卷的题。即使某一步没给题图划热点，也不能落回普通点读。
  const onExercise = (x: number, sceneY: number) => {
    const contains = ({ box: [l, t, r, b], top, sy }: BookGuideArea) =>
      x >= l && x <= r && sceneY >= top + t * sy && sceneY <= top + b * sy;
    return questions.some(q => contains(q.area));
  };
  const proseOn = !!gridSession && !readonly && partsReady && page?.kind === 'book' && page.layout === 'prose';
  const places = useMemo(() => proseOn ? prosePlaces(geo.current?.zones ?? [], geo.current?.sheets ?? []) : [], [proseOn, geoKey, geo.current?.revision]);
  const { store: proseStore, query: proseQuery } = useProseStore(gridSession, page?.id, geo.current?.revision, places.length > 0);
  proseWork.current = { places, store: proseStore };
  const [proseOpen, setProseOpen] = useState<ProseOpen>();
  const proseAt = places.find(p => p.key === proseOpen?.key);
  const squareAt = squares && cutKey ? squares.keys.indexOf(cutKey) : -1;
  const squareTutor = questions.length || places.length ? gridSession?.tutor : undefined;
  const voicePath = places.length ? 'prose-voice' : 'grid-voice';
  const [voice, setVoice] = useState<GridVoice>();
  useEffect(() => {
    if (!squareTutor) { setVoice(undefined); return; }
    const generation = geo.current?.generation;
    const player = new GridVoice(squareTutor, page?.kind === 'book' && generation ? { b: page.src, generation } : undefined,
      geo.current?.legacyFollow, voicePath);
    setVoice(player);
    return () => player.dispose();
  }, [squareTutor, voicePath, geoKey]);
  useLayoutEffect(() => { voice?.pause(Boolean(squarePaused)); }, [voice, squarePaused]);
  const follow = squareAt >= 0 && series && voice && squares ? { tool: series, voice, squares } : undefined;
  const squarePad = !!pad && !!squares?.cells.includes(pad.id);
  const grades = usePageGrades(gridSession, page?.id, geo.current?.revision, questions);
  const groupEl = useRef<HTMLDivElement>(null);
  const [learning, setLearning] = useState<{ key: string; past?: number[] }>();
  const viewed = useRef<{ key: string; progress: SquareProgress }>();
  const [writingCell, setWritingCell] = useState('');
  useLayoutEffect(() => {
    setLearning(undefined);
    setProseOpen(undefined);
    setPaperPlace(undefined);
    viewed.current = undefined;
    window.clearTimeout(lastTap.current?.timer);
    lastTap.current = null;
  }, [geoKey, page?.id]);
  const selected = !follow && !squarePad && !read?.guide ? questions.find(q => q.parts.some(p => pad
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
  const matches = pad && selected ? selected.parts.filter(p => p.cells.includes(writingCell)).reverse() : [];
  // 末尾的观察规律借用最后一行，不要挤掉这一行自己的讲解。
  const explainRow = selected && multiplesPlan(selected.zone)?.motif === 'plum' && matches.length > 1 &&
    matches[0].start === selected.parts.at(-1)?.start;
  const part = pad ? matches.find(p => p.cells.length === 1) ?? matches[explainRow ? 1 : 0]
    : selected?.parts.find(p => p.key === learning?.key);
  const writingZone = squarePad ? squares?.area.id : selected?.zone;
  const lessonGuide = selected && !pageTool(selected.zone);
  const area = (follow || squarePad) && squares ? squares.area : selected?.area;
  const script = area && (area.script.follow ?? geo.current?.legacyFollow?.[area.id]);
  const pendingFollow = !pad && area && !script && geo.current?.followZones?.includes(area.id) ? area : undefined;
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
  const squareProgress = useCallback((progress: SquareProgress) => {
    if (!squareCell || !remember) return;
    if (part) pageHelp(part, progress, remember);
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
    const ids = connectionPlan(zone)?.task === 'products' ? q.groups.slice(productRows).flat() : q.groups.flat();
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
    if (q.grid) {
      startGuide(zone, entry.start);
      return;
    }
    unpickHere(true);
    if (practice) onPractice?.(page.id);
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
  const savedCut = savedKey && page?.kid.cuts?.[savedKey];
  const cut = savedCut && savedCut.revision === cutRevision && gridMode(savedCut.pose) === cutTool?.mode ? savedCut : undefined;
  const garden = cutTool?.mode === 'links' || cutTool?.mode === 'petals' ? cutTool : undefined;
  const drawOnPage = garden ? drawGardenMarks : cutTool?.mode === 'mark' ? drawMarkInk : undefined;
  const sheet = question && geo.current?.sheets.find(sh => sh.n === question.page);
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
  const focusStart = (start: number) => {
    if (!page || !question || readonly || !garden?.starts.includes(start)) return;
    if (start === question.start) return cutKey;
    const box = bookPracticeBox(practiceInfo, start);
    if (!box) return;
    const next = { ...question, start, box };
    onPractice?.(page.id, next);
    return practiceKey(next);
  };
  const sendCut = (action: BookCutAction) => {
    // 从莲花反找或直接拖线，松手时才确定是哪道算式。先换问，动作和之后的帮助都记在这一问。
    const key = action.op === 'link' && garden ? focusStart(garden.starts[action.leaf]) : cutKey;
    if (!readonly && page && key && cutRevision) onCut?.(page.id, key, cutRevision, action);
  };
  useLayoutEffect(() => {
    const layer = practiceLayer.current, ctx = layer?.getContext('2d');
    if (!ctx || !layer || !drawOnPage || !cutTool || !cut || !sheet) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, layer.width, layer.height);
    const scale = layer.width / BOOK_W;
    ctx.scale(scale, scale);
    drawOnPage(ctx, cutTool, cut.pose, sheet.h / sheet.w);
  }, [drawOnPage, cutTool, cut, sheet]);
  const closeLesson = () => {
    if (follow && page) {
      sendCut({ op: 'close' });
      onPractice?.(page.id);
    }
    setLearning(undefined);
    const cell = paperPlace && paperCell(paperPlace.cell);
    if (cell) openPad(cell);
  };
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
  const visibleQuestion = question ?? (showingHint ? example : undefined);
  // 追问有时印在上一问的答案下面。上滑、点字和截取当前窗时也要盖住中间的解法。
  const cover = visibleQuestion && practiceInfo?.box && visibleQuestion.box[1] > practiceInfo.box[1]
    ? { top: practiceInfo.box[1], bottom: visibleQuestion.box[1] } : undefined;
  const covered = (y: number) => cover && y >= cover.top && y < cover.bottom;
  const exampleTop = !example ? 0 : playingGuide && !showingHint
    ? guideFrame(playingGuide, 0)[3] : example.box[3] + 1;
  guideBottom.current = example ? exampleTop + Math.max(notes.height, paperHeight)
    : playingGuide && notes.height ? guideFrame(playingGuide, notes.height)[3] : draft && stripLay ? stripLay.rect[3] : 0;
  const figure = guideCue?.grid;
  const figureBox = figure && playingGuide?.script.grids?.[figure.id]?.box;
  useEffect(() => {
    if (readonly) return;
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fit = playingGuide && guideFit(playingGuide, guidedMethod);
    if (playingGuide && (fit || (narrowBook && figureBox))) {
      const prev = beforeGuide.current;
      if (prev?.key !== geoKey) beforeGuide.current = { key: geoKey, cam: { ...cam.current }, zoom: zoom.current };
      beforeGuide.current!.fit = fit;
      if (fit) {
        zoom.current = 1;
        moveTo(lookAt(fit), animate);
      } else if (figureBox) {
        zoom.current = 2;
        const [l, t, r, b] = figureBox;
        moveTo(lookAt([l, playingGuide.top + t * playingGuide.sy, r, playingGuide.top + b * playingGuide.sy + 42]), animate);
      }
      return;
    }
    const saved = beforeGuide.current;
    beforeGuide.current = null;
    if (saved?.key === geoKey) {
      zoom.current = saved.zoom;
      moveTo(playingGuide && narrowBook ? lookAt(guideFrame(playingGuide, notes.height)) : clamp(saved.cam), narrowBook && animate);
      return;
    }
    if (!playingGuide) return;
    const whole = example && showingHint && !placing ? example.box : guideFrame(playingGuide, notes.height);
    const visible = viewBox();
    const margin = LOOK_TOP_PX / cam.current.s;
    // 横屏两行字幕比底栏高，给分盘和点阵再留一行文字的高度。
    if (placing) {
      whole[3] += (LOOK_BOTTOM_PX + 32) / cam.current.s;
      whole[1] = Math.max(whole[1], whole[3] - (visible[3] - visible[1] - 2 * margin));
    }
    const frame = whole[3] - whole[1] > visible[3] - visible[1] - 2 * margin
      ? guideFocus(playingGuide, guideCue, notes.height) : whole;
    if (frame[1] < visible[1] + margin || frame[3] > visible[3] - margin) moveTo(lookAt(frame), animate);
  }, [playingGuide, guidedMethod, guideCue, figureBox, notes.height, showingHint, narrowBook, geoKey, readonly]);
  const readKey = JSON.stringify([readOn, hearOn, read ?? null]);
  useEffect(() => {
    if (phase !== 'ready') return;
    paintRead();
    const r = readNow.current.read, prev = readPrevK.current;
    const now = readOn && r && r.k >= 0 ? `${r.k}.${r.s ?? 0}.${r.pdfPage ?? ''}` : '';
    readPrevK.current = now;
    if (readonly || !readOn || !r || r.guide || r.k < 0 || now === prev || r.mode === 'paused') return;
    // 主动从题名开读或换段要带到起点。播放中自己滚动仍留给孩子看。
    if (r.reader && r.mode === 'loading') lastHand.current = -Infinity;
    const say = speakingBoxes(r);
    if (!say.length || performance.now() - lastHand.current < READ_IDLE_MS) return;
    const top = Math.min(...say.map((b) => b[1])), bottom = Math.max(...say.map((b) => b[3]));
    const vb = viewBox(), h = vb[3] - vb[1];
    if (top >= vb[1] && bottom <= vb[3] - h * 0.2) return;
    const c = cam.current, [, vh] = vsize();
    moveTo(clamp({ ...c, cy: top - (vh * 0.15) / c.s + vh / 2 / c.s }), true);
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
  const stripInk = draft ? page?.kid.drafts?.[draft] : strip ? page?.kid.stripInk[strip.key] : undefined;
  const stripNow = JSON.stringify([strip, draft && paperHeight, readonly ? stripInk : stripInk?.length, page?.kid.turns, canTurn]);
  const cellsNow = JSON.stringify(page?.kid.cells ?? {});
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
    const sk = JSON.stringify([strip, draft && paperHeight, stripInk ?? [], page?.kid.turns, canTurn]);
    // 同一题的小问共用草稿笔迹，切到另一行题面时仍要重新对准纸的上沿。
    const stripId = draft && strip ? strip.key + ':' + strip.box.join(',') : strip?.key ?? '';
    const opened = stripId !== stripKeyRef.current.split('|')[0];
    if (sk !== stripKeyRef.current.slice(stripKeyRef.current.indexOf('|') + 1)) {
      stripKeyRef.current = `${stripId}|${sk}`;
      sInk.current = (stripInk ?? []).map(st => draft && stripLay
        ? st.map(([x, y]): [number, number] => [x, y + stripLay.rect[1]]) : st.slice());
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
      setNarrowBook(size[0] <= 540);
      if (squareFocus.current !== undefined) {
        zoom.current = 1;
        moveTo(pageTop(squareFocus.current), false);
        previous = size;
        return;
      }
      if (readonly && latest.current.view) {
        moveTo(camFor(latest.current.view), false);
      } else {
        const c = cam.current, hw = geo.current?.hw;
        const flipped = !!previous && (size[0] > size[1]) !== (previous[0] > previous[1]);
        const untouched = !!back && same(c, back.after) && back.key === geo.current?.key;
        if (flipped && untouched && back!.wide === size[0] > size[1]) {
          cam.current = clamp(back!.from);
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
        cam.current = anchor ? focusCam(anchor, false) : clamp(from);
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
    return () => { ro.disconnect(); cancelAnimationFrame(glide.current); window.clearTimeout(reportTimer.current); window.clearTimeout(settle.current); window.clearTimeout(shotTimer.current); window.clearTimeout(lastTap.current?.timer); sharpTask.current?.cancel(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readonly]);

  // ---- 手 ----
  const toScene = (x: number, y: number): [number, number] => {
    const r = view.current!.getBoundingClientRect();
    const [vw, vh] = [r.width, r.height];
    const c = cam.current;
    return [(x - r.left - vw / 2) / c.s + c.cx, (y - r.top - vh / 2) / c.s + c.cy];
  };
  /** 挪完了:等一下再报(连着挪就只报最后一次),顺手把窗里那块画清楚;手上动着时老师要看的那块这时去 */
  const settled = (): void => {
    scheduleSharp();
    if (pendingFrame.current && geo.current) {
      const f = pendingFrame.current;
      pendingFrame.current = null;
      if (f.kind === 'strip') goStrip(f.box);
      else if (f.kind === 'marks') goMarks(f.box);
      else if (f.card) goCard(f.box, f.card.first);
      else goLook(frameBox(f.box, geo.current.sheets), f.box, f.rows);
    }
    checkDesk();
    if (!moved.current) return;
    moved.current = false;
    reportMove();
  };
  const reportMove = (): void => {
    window.clearTimeout(reportTimer.current);
    reportTimer.current = window.setTimeout(() => { const b = viewBox(); onView?.([Math.round(b[0]), Math.round(b[1]), Math.round(b[2]), Math.round(b[3])], geo.current?.hw?.space ?? undefined); }, SETTLE_MS);
  };
  const reportTimer = useRef(0);

  // ---- 目录:点一项翻过去 ----
  /** 铺着的那一行(一次只铺一行):按着的、悬着的 */
  // ---- 点读:正在读的那一截铺一层学科色;手指按着的那一截描一圈 ----
  /** 照页面给的 read 铺正在读的那一截(点读一块时是那一块),按着的那一截描一圈;没变不重画,收掉的淡出 */
  function speakingBoxes(r: StageRead): Box[] {
    const boxes = readParts.current[r.k]?.says[r.s ?? 0] ?? [];
    const sheets = geo.current?.sheets;
    if (!sheets || !boxes.length) return boxes;
    const n = r.pdfPage ?? (r.mode === 'loading' ? bookPageAt(sheets, (boxes[0][1] + boxes[0][3]) / 2) : undefined);
    return n ? boxes.filter((b) => bookPageAt(sheets, (b[1] + b[3]) / 2) === n) : boxes;
  }
  const paintRead = (): void => {
    const layer = svg.current?.querySelector('.bk-read'), sayer = svg.current?.querySelector('.bk-say');
    if (!layer || !sayer) return;
    const { on, read: r } = readNow.current;
    const parts = readParts.current;
    const focused = Boolean(r && parts[r.k] && focusClause(parts[r.k]));
    const finished = focused && (r?.whole || (r?.mode === 'paused' && r.reader?.state === 'done'));
    const active = on && r && !r.guide && !finished && r.k >= 0 && r.mode && parts[r.k] ? r : null;
    const press = readNow.current.on && readPress.current && parts[readPress.current.k] ? readPress.current : null;
    // 正在读(等合成、暂停)的那一截;点读一块时是那一块(跨页的两页上各一个框)
    const zr = readNow.current.hear && r?.zone && (r.mode === 'playing' || r.mode === 'loading') ? r.zone : '';
    const lit = zr ? sayZones.current.filter((z) => z.id === zr).map((z) => z.box) : active?.whole ? parts[active.k].says.flat() : active && (active.mode === 'playing' || active.mode === 'loading' || active.mode === 'paused') ? speakingBoxes(active) : [];
    const waiting = page?.kind === 'book' && page.layout === 'english' && r?.mode === 'loading';
    const key = JSON.stringify([active, press, parts.length, zr, lit.length, waiting]);
    if (key === readPainted.current) return;
    readPainted.current = key;
    const c = color ?? TEACHER_INK;
    // 按着的那一截:描一圈(松手、滚起来就拿掉)
    layer.replaceChildren();
    if (press) for (const b of parts[press.k].says[press.s] ?? []) layer.append(el('rect', { x: String(b[0] - SAY_PAD), y: String(b[1] - SAY_PAD), width: String(b[2] - b[0] + SAY_PAD * 2), height: String(b[3] - b[1] + SAY_PAD * 2), rx: '8', fill: c, 'fill-opacity': '0.06', stroke: c, 'stroke-opacity': '0.55', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' }));
    // 截框:换了截旧的淡出、新的淡入;同一截只改深浅(暂停淡一半)
    const sayKey = lit.length && zr ? `z.${zr}` : lit.length && active ? `${active.k}.${active.whole ? 'all' : active.s ?? 0}.${active.pdfPage ?? ''}` : '';
    const cur = sayer.querySelector<SVGGElement>('g:not(.bk-gone)');
    if (cur && cur.dataset.say !== sayKey) { cur.classList.add('bk-gone'); window.setTimeout(() => cur.remove(), MARK_GONE_MS); }
    if (!sayKey) return;
    let g = cur?.dataset.say === sayKey ? cur : null;
    if (!g) {
      g = el('g', { 'data-say': sayKey }) as SVGGElement;
      for (const b of lit) g.append(el('rect', { x: String(b[0] - SAY_PAD), y: String(b[1] - SAY_PAD), width: String(b[2] - b[0] + SAY_PAD * 2), height: String(b[3] - b[1] + SAY_PAD * 2), rx: '6', fill: c }));
      sayer.append(g);
    }
    g.classList.toggle('bk-focused', !zr && focused);
    g.classList.toggle('bk-soft', !zr && active?.mode === 'paused');
    g.classList.toggle('bk-wait', waiting);
  };
  // ---- 点读一块(分块里写了念法的块):不画范围,按住、悬着才铺一层浅的学科色,单击念 ----
  const zoneHinted = useRef<{ id: string; mode: 'press' | 'hover' } | null>(null);
  /** 单击这一点会念哪一块:点读一块开着、不是能写的格、不是点读的一截(那两样先),框住它的最小的一块 */
  const zoneAt = (sx: number, sy: number): SayZone | null => {
    if (!readNow.current.hear || !sayZones.current.length || onExercise(sx, sy) || cellAt(sx, sy)) return null;
    if (readNow.current.on && readClauseAt(readParts.current, sx, sy)) return null;
    return sayZoneAt(sayZones.current, sx, sy);
  };
  const zoneHint = (z: SayZone | null, mode: 'press' | 'hover'): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    const now = zoneHinted.current;
    if (!z) { if (now && (now.mode === mode || mode === 'press')) { hl?.querySelectorAll('.bk-zone-hint').forEach((x) => x.remove()); zoneHinted.current = null; } return; }
    if (now?.id === z.id && now.mode === mode) return;
    hl?.querySelectorAll('.bk-zone-hint').forEach((x) => x.remove());
    for (const b of sayZones.current.filter((x) => x.id === z.id).map((x) => x.box)) hl?.append(el('rect', { x: String(b[0] - SAY_PAD), y: String(b[1] - SAY_PAD), width: String(b[2] - b[0] + SAY_PAD * 2), height: String(b[3] - b[1] + SAY_PAD * 2), rx: '8', class: 'bk-zone-hint', fill: color ?? TEACHER_INK, 'fill-opacity': mode === 'press' ? '0.14' : '0.06' }));
    zoneHinted.current = { id: z.id, mode };
  };
  /** 单击了一块:告诉页面(它念、停) */
  const zoneTap = (z: SayZone): void => {
    zoneHint(null, 'press');
    unpickHere(true);
    onHear?.(z.id, z.label);
  };
  /** 手指点中的那一截;这一页不点读、没点在截上 = null */
  const clauseAt = (x: number, y: number): { k: number; s: number } | null => {
    if (!readNow.current.on) return null;
    const [sx, sy] = toScene(x, y);
    return onExercise(sx, sy) ? null : readClauseAt(readParts.current, sx, sy);
  };
  /** 按着的那一截描一圈(null = 拿掉) */
  const readPressShow = (h: { k: number; s: number } | null): void => {
    const now = readPress.current;
    if (now?.k === h?.k && now?.s === h?.s) return;
    readPress.current = h;
    paintRead();
  };
  /** 轻点了第 k 块第 s 截:告诉页面(它读、跳过去) */
  const readTap = (k: number, sn: number, guideStep?: number, guideMethod?: string, hint?: boolean | 'peek'): void => {
    window.clearTimeout(readPressTimer.current);
    readPress.current = null;
    // 点句子是在选起读位置，紧接着读到下页时可以跟过去。手动滚页或缩放仍保留视口。
    lastHand.current = -Infinity;
    paintRead();
    unpickHere(true);
    const ps = readParts.current;
    const selected = ps[k]?.info.guide;
    if (selected && guideStep !== undefined) void geo.current?.loadGuide?.(selected.id);
    if (page) onRead?.(k, sn, ps.map((pt) => pt.sents.length), ps.map((pt) => pt.no), page.id, ps.map((pt) => pt.info), guideStep, guideMethod, hint);
  };
  const startGuide = (zone: string, start: number) => {
    const k = readParts.current.findIndex(pt => pt.info.guide?.id === zone);
    if (k < 0) return false;
    const info = readParts.current[k].info;
    const box = bookPracticeBox(info, start);
    if (page?.kind === 'book' && page.notebook && onPractice && box && info.guide) {
      unpickHere(true);
      onPractice(page.id, { page: info.guide.page, zone, box, start });
    } else readTap(k, 0, start);
    return true;
  };
  const tocShown = useRef<{ title: string; mode: 'press' | 'hover' } | null>(null);
  const tocPressTimer = useRef(0);
  /** 松手了、那一行停着等翻过去:这时别的手不算 */
  const tocGoing = useRef(false);
  /** 屏幕上这一点在目录的哪一项的范围里 */
  const tocAt = (x: number, y: number): ReturnType<typeof tocAreas>[number] | null => {
    const T = tocNow.current;
    if (!T.on || !view.current) return null;
    const [sx, sy] = toScene(x, y);
    return T.areas.find((a) => sx >= a.hit[0] && sx <= a.hit[2] && sy >= a.hit[1] && sy <= a.hit[3]) ?? null;
  };
  /** 铺那一项的范围(null = 拿掉):按着的深一点,悬着的浅一点 */
  const tocShow = (a: ReturnType<typeof tocAreas>[number] | null, mode: 'press' | 'hover'): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    const old = hl?.querySelector('.bk-toc');
    if (!a || !hl) { old?.remove(); tocShown.current = null; return; }
    const c = tocNow.current.color, press = mode === 'press';
    const [x1, y1, x2, y2] = a.hit;
    const r = el('rect', { x: String(x1), y: String(y1 + 2), width: String(x2 - x1), height: String(Math.max(4, y2 - y1 - 4)), rx: '10', fill: c, 'fill-opacity': press ? '0.14' : '0.06', stroke: c, 'stroke-opacity': press ? '0.6' : '0.42', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke', class: 'bk-toc' });
    old?.remove();
    hl.append(r);
    tocShown.current = { title: a.title, mode };
  };
  /** 目录上轻点了一下:点在一项的范围里就铺上它、停一会儿告诉页面;点在空处什么都不做 */
  const tocTap = (x: number, y: number): void => {
    window.clearTimeout(tocPressTimer.current);
    const a = tocGoing.current ? null : tocAt(x, y);
    if (!a) { if (!tocGoing.current) tocShow(null, 'press'); return; }
    tocShow(a, 'press');
    tocGoing.current = true;
    window.setTimeout(() => {
      tocGoing.current = false;
      onOpen?.(a.title);
      // 页面翻过去了这一层跟着换掉;没翻过去(连不上)也别一直铺着
      window.setTimeout(() => { if (tocShown.current?.title === a.title && tocShown.current.mode === 'press') tocShow(null, 'press'); }, 1500);
    }, TOC_HOLD_MS);
  };

  /** 作业本上这一处(场景 y)能不能落笔:今天拍的照片上能;以前那天的(只看)、分割线、白纸上不能。别的页都能 */
  const inkHere = (y: number): boolean => {
    const g = geo.current, p = lessonPage(latest.current);
    if (!g?.hw || p?.kind !== 'photo' || !p.day) return true;
    const sh = g.sheets.find((x) => y >= x.top && y <= x.top + x.height);
    const ph = sh ? p.photos[sh.n - 1] : undefined;
    return Boolean(ph && photoDay(ph, p.day) === p.day);
  };
  /** 点中了作业本最后那张白纸上的「拍照」「从相册选」(同「下一课」照位置认) */
  const blankHit = (x: number, y: number): boolean => {
    for (const b of Array.from(paper.current?.querySelectorAll<HTMLElement>('.bk-blank [data-go], .bk-card-header [data-go]') ?? [])) {
      const r = b.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { onCapture?.(b.dataset.go === 'camera'); return true; }
    }
    return false;
  };
  /** 点中了一课最后那一行「下一课」:告诉页面翻过去(手指按着时舞台捕获了指针,行上的点按照位置认) */
  const nextHit = (x: number, y: number): boolean => {
    const r = nextNow.current ? nextEl.current?.getBoundingClientRect() : null;
    if (!r || x < r.left || x > r.right || y < r.top || y > r.bottom || !next) return false;
    onOpen?.(next.title);
    return true;
  };
  /** 点中了一个字(长按到了、老师请着点时轻点):那个字一直标着(卡收了才拿掉),告诉页面弹卡 */
  const pickHit = (hit: { c: string; py?: string; box: Box }): void => {
    const hl = svg.current?.querySelector('.bk-hl');
    if (hl) {
      const r = el('rect', { x: String(hit.box[0] - 3), y: String(hit.box[1] - 3), width: String(hit.box[2] - hit.box[0] + 6), height: String(hit.box[3] - hit.box[1] + 6), rx: '5', class: 'bk-hit' });
      hl.querySelector('.bk-hit')?.remove();
      hl.append(r);
    }
    picked.current = hit.box;
    onPick?.(hit.c, screenOf(hit.box), hit.py);
  };
  /** 长按到了:按着的是一个字(英文是一个词)就点中它;能写的格照旧(松手开白板),标点、数字不算(松手照轻点)。true = 点中了,松手不再算轻点 */
  const longPick = (x: number, y: number): boolean => {
    if (!canLong || readonly) return false;
    const [sx, sy] = toScene(x, y);
    if (covered(sy) || cellAt(sx, sy)) return false;
    const g = geo.current;
    const hit = g ? bookPick(g.lines, g.sheets, sx, sy) : null;
    if (!hit) return false;
    window.clearTimeout(readPressTimer.current); readPressShow(null);
    if (cellHinted.current?.mode === 'press') cellHint(null, 'press');
    if (zoneHinted.current?.mode === 'press') zoneHint(null, 'press');
    if (padCell.current) closePad();
    cancelBookTap();
    pickHit(hit);
    return true;
  };
  /** 轻点:盖住的拼音揭开 → 能写的格开白板 → (老师请着点时)点字 → 一截(读) → 写了念法的一块(念);都不是就收卡。笔不选截、不点块、不点字 */
  const tap = (x: number, y: number, byPen = false): void => {
    if (focusArea) return;
    if (choosing) { setChoosing(''); return; }
    if (nextHit(x, y) || blankHit(x, y)) return;
    const [sx, sy] = toScene(x, y);
    if (covered(sy)) return;
    // 白纸条里方向盘的转钮:一下转一格(90°)
    for (const b of Array.from(svg.current?.querySelectorAll<SVGGElement>('.bk-strip .bk-turn') ?? [])) {
      const bx = Number(b.dataset.x), by = Number(b.dataset.y), br = Number(b.dataset.r);
      if (Math.hypot(sx - bx, sy - by) <= br * 1.4) { onTurn?.(b.dataset.item ?? '', (Number(b.dataset.deg) + 90) % 360); return; }
    }
    const layer = svg.current?.querySelector('.bk-teacher');
    for (const c of Array.from(layer?.querySelectorAll<SVGRectElement>('.bk-cover') ?? [])) {
      const bx = Number(c.getAttribute('x')), by = Number(c.getAttribute('y')), bw = Number(c.getAttribute('width')), bh = Number(c.getAttribute('height'));
      const pad = bh * 0.3;
      if (sx >= bx - pad && sx <= bx + bw + pad && sy >= by - pad && sy <= by + bh + pad) {
        const t = c.getAttribute('data-cover') ?? '';
        c.remove();
        onReveal?.(t);
        return;
      }
    }
    if (playingGuide && notes.height) {
      const frame = guideFrame(playingGuide, notes.height);
      if (sy > playingGuide.top + playingGuide.box[3] * playingGuide.sy && sy <= frame[3]) return;
    }
    if ((example && sy >= exampleTop) || (draft && stripLay && sy >= stripLay.rect[1])) return;
    // 原书括号很小，给指尖留余量。笔尖落在空格外仍可做记号。
    const cell = cellAt(sx, sy) ?? (!byPen && questions.length > 0 && cellsHere().find(c => {
      const target = questions.find(q => q.parts.some(p => p.cells.includes(c.id)));
      if (!target) return false;
      if (!target.grid) {
        const [l, t, r, b] = c.box;
        const dx = Math.min(9, Math.max(3, (44 / cam.current.s - r + l) / 2));
        const dy = Math.min(12, Math.max(4, (44 / cam.current.s - b + t) / 2));
        return sx >= l - dx && sx <= r + dx && sy >= t - dy && sy <= b + dy;
      }
      const [l, t, r, b] = c.box, margin = Math.max(0, (44 / cam.current.s - b + t) / 2);
      return sx >= l - 16 && sx <= r + 16 && sy >= t - Math.min(13, margin) && sy <= b + margin;
    }));
    // 跟学题里的空进答卷，不单开白板
    const blank = cell && !byPen && proseBlank(places, b => overlaps(b, cell.box));
    if (blank) { openProse(blank); return; }
    if (cell) {
      if (practice && page && questions.some(q => q.groups.flat().includes(cell.id))) onPractice?.(page.id);
      openPad(cell); return;
    }
    if (padCell.current) closePad();
    // 老师请着点([[请 点]]):轻点一个字照旧点中它
    const g = geo.current;
    if (g && !partsReady && !byPen && !readonly && guideOn && page?.kind === 'book' && (page.layout === 'math' || readNow.current.read?.reader !== undefined)) {
      g.pendingBookTap = { x: sx, y: sy, hand: lastHand.current };
      return;
    }
    const asked = !byPen && canPick && !readonly && g ? bookPick(g.lines, g.sheets, sx, sy) : null;
    if (asked) { pickHit(asked); return; }
    if (onExercise(sx, sy)) return;
    if (!byPen && !readonly && guideOn && page?.kind === 'book' && page.layout === 'math') {
      const hit = guideHit(g?.guides ?? [], sx, sy);
      if (hit && startGuide(hit.id, hit.start)) return;
    }
    if (!byPen && !readonly && page?.kind === 'book' && readNow.current.read?.reader !== undefined) {
      const k = readTitleAt(readParts.current, sx, sy);
      if (k !== null) { unpickHere(true); onReader?.(page.id, k); return; }
    }
    // 一截:读它(笔不选截)
    if (!byPen) { const h = clauseAt(x, y); if (h) { readTap(h.k, h.s); return; } }
    // 页上别处:开着的卡收起来;落在写了念法的块上就念它(笔不点块,照旧写画)
    unpickHere(true);
    const z = byPen ? null : zoneAt(sx, sy);
    if (z) zoneTap(z);
  };

  // 等双击期间可能刚好装好互动题。按触发时的题号和空格决定这次轻点。
  const latestTap = useRef(tap);
  latestTap.current = tap;
  /** 手指轻点:等一下看是不是双击;双击切窗的大小,不是双击就照轻点 */
  const fingerTap = (x: number, y: number): void => {
    const L = lastTap.current, now = performance.now();
    if (L && now - L.t < DOUBLE_MS && Math.hypot(x - L.x, y - L.y) < TAP_PX * 4) {
      window.clearTimeout(L.timer);
      lastTap.current = null;
      toggleZoom(x, y);
      return;
    }
    if (L) { window.clearTimeout(L.timer); tap(L.x, L.y); }
    lastTap.current = { t: now, x, y, timer: window.setTimeout(() => { lastTap.current = null; latestTap.current(x, y); }, DOUBLE_MS) };
  };
  /** 双击:页宽 ↔ 两倍,点的那一点留在手指底下 */
  const toggleZoom = (x: number, y: number): void => {
    const [ax, ay] = toScene(x, y);
    zoom.current = zoom.current === 1 ? 2 : 1;
    const r = view.current!.getBoundingClientRect();
    const s = viewScale(r.width, r.height);
    moveTo(clamp({ s, cx: ax - (x - r.left - r.width / 2) / s, cy: ay - (y - r.top - r.height / 2) / s }), true);
    moved.current = true;
    settled();
  };
  /** 松手还在动:顺着滑一段慢慢停,停了才算挪完 */
  const fling = (): boolean => {
    const tr = trail.current;
    trail.current = [];
    if (readonly || tr.length < 2) return false;
    const a = tr[0], b = tr[tr.length - 1];
    const dt = b.t - a.t;
    if (dt <= 0 || performance.now() - b.t > 80) return false;
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    if (Math.hypot(vx, vy) < FLING_MIN) return false;
    let t0 = performance.now();
    const tick = (now: number): void => {
      const dt = Math.min(48, now - t0);
      t0 = now;
      const c = cam.current;
      const to = clamp({ ...c, cx: c.cx - (vx * dt) / c.s, cy: c.cy - (vy * dt) / c.s });
      // 撞到边就不再往那边走
      if (to.cx === c.cx) vx = 0;
      if (to.cy === c.cy) vy = 0;
      camTo.current = undefined;
      cam.current = to;
      apply();
      const k = Math.pow(FLING_KEEP, dt / 16);
      vx *= k; vy *= k;
      if (Math.hypot(vx, vy) > 0.02) glide.current = requestAnimationFrame(tick);
      else settled();
    };
    glide.current = requestAnimationFrame(tick);
    return true;
  };

  const notebook = page?.kind === 'book' && page.notebook && !readonly && !pad && phase === 'ready' ? page : null;
  const currentSheet = question?.page ?? paperN;
  const sheetInk = notebook?.kid.ink.some(st => inkSheet(notebook, st[0][1]) === currentSheet);
  const original = notebook?.layout === 'math' && !practice && !read?.guide && !focusArea && canMark;
  const inView = (n: number) => visibleSheets.length ? visibleSheets.includes(n) : n === currentSheet;
  const hasInk = original && notebook.kid.ink.some(line => inView(inkSheet(notebook, line[0][1])));
  const restore = notebook?.kid.erased?.target;
  const originalRestore = original && restore && inView(Number(restore)) ? restore : undefined;
  const pencil = usePencil(hasInk ? notebook.id + '/' + currentSheet : undefined, () => !!pen.current);
  // WebKit 可能在抬笔后给起笔处的按钮补发 click。此时最后一笔已擦完，不能再用工具状态判断。
  const rubClick = useRef(false);
  const cancelPen = () => {
    const p = pen.current;
    if (!p) return;
    pen.current = null;
    setDrawing(false);
    if ('rub' in p) { pencil.lift(); paintInk(); }
    else p.el.remove();
  };
  usePencilCancel(pen, cancelPen);
  useLayoutEffect(() => {
    if (pen.current && 'rub' in pen.current && !pencil.erasing) cancelPen();
  }, [pencil.erasing]);

  const rubAt = (rub: ReturnType<typeof bookRub>, e: React.PointerEvent) => {
    pencil.point(e);
    const [x, y] = toScene(e.clientX, e.clientY);
    rub.move(x, y, cam.current.s);
  };

  const isPen = (e: React.PointerEvent) => e.pointerType === 'pen' || (!!mousePen && e.pointerType === 'mouse' && canMark);
  const down = (e: React.PointerEvent): void => {
    if (readonly || phase !== 'ready' || focusArea) return;
    cancelAnimationFrame(glide.current);
    if (tip) setTip(false);
    lastHand.current = performance.now();
    // 气泡外落手先收起。轻点不跳读，拖动、长按查字和落笔仍交给这次手势。
    const r = readNow.current.read;
    const dismiss = r?.reader?.open === true || r?.dismiss === true;
    if (dismiss && page) onReader?.(page.id);
    // 目录上笔、鼠标都当手指(只滚和点一项)
    if (!tocNow.current.on && isPen(e)) {
      // 笔:写画(开放了圈、画);点一下当轻点
      if (questions.length) cancelBookTap();
      touchId.current = null; gesture.current = null;
      if (pen.current) cancelPen();
      capturePencil(e);
      const p = toScene(e.clientX, e.clientY);
      setDrawing(true);
      const contact = { pointer: e.pointerId, surface: e.currentTarget };
      if (pencil.erasing && notebook && svg.current) {
        const rub = bookRub(notebook, p[1], ink.current, svg.current);
        pen.current = { ...contact, rub };
        rubAt(rub, e);
        return;
      }
      const path = el('path', { d: pathD([p]), fill: 'none', stroke: KID_INK, 'stroke-width': String(KID_INK_WIDTH * 0.7), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', opacity: '0.9' });
      const stripBox = latestStrip.current?.lay.rect;
      const onStrip = stripBox && p[0] >= stripBox[0] && p[0] <= stripBox[2] && p[1] >= stripBox[1] && p[1] <= stripBox[3];
      const ok = canMark && !covered(p[1]) && inkHere(onStrip && strip ? (strip.box[1] + strip.box[3]) / 2 : p[1]);
      if (ok) { svg.current?.querySelector('.bk-writing')?.append(path); unpickHere(true); if (padCell.current) closePad(true); }
      const eligible = page?.kind === 'book' ? page.layout !== 'prose' && page.title !== BOOK_TOC :
        page?.kind === 'workbook' && ['数学', '科学'].includes(geo.current?.workbookSubject ?? '');
      const ringPage = ok && eligible && !onStrip && !open.some((o) => PEN_ASKS.includes(o)) ? page!.id : null;
      const temporary = example && p[1] >= exampleTop ? svg.current?.querySelector<SVGGElement>('.bk-example-ink') : null;
      pen.current = { ...contact, pts: [p], el: path, x0: e.clientX, y0: e.clientY, dismiss, ok, ringPage, temporary };
      return;
    }
    // 笔在纸上:别的手(手掌)不算;孩子的窗不两指缩放,第二根手指不算
    if (pen.current || touchId.current !== null) return;
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* 同上 */ }
    touchId.current = e.pointerId;
    gesture.current = { kind: 'tap', dismiss, x0: e.clientX, y0: e.clientY, cam0: { ...cam.current } };
    trail.current = [];
    // 按住一会儿还没滚起来:能写的格铺上那一格,不然点读的那一截描一圈,不然写了念法的那一块铺一层
    const pressY = toScene(e.clientX, e.clientY)[1];
    if (!tocNow.current.on && !covered(pressY) && !(practice && pressY > practice.box[3])) {
      window.clearTimeout(cellPressTimer.current);
      cellPressTimer.current = window.setTimeout(() => {
        const g = gesture.current;
        if (g?.kind !== 'tap' || touchId.current === null) return;
        const [sx, sy] = toScene(g.x0, g.y0);
        const c = cellAt(sx, sy);
        if (c) { cellHint(c, 'press'); return; }
        const h = clauseAt(g.x0, g.y0);
        if (h) { readPressShow(h); return; }
        const z = zoneAt(sx, sy);
        if (z) zoneHint(z, 'press');
      }, TOC_PRESS_MS);
      // 长按:到时候还按着、没滚起来,就点那个字(那一截的圈换成这个字)
      longFired.current = false;
      window.clearTimeout(longTimer.current);
      longTimer.current = window.setTimeout(() => { const g = gesture.current; if (g?.kind !== 'tap' || touchId.current === null) return; if (longPick(g.x0, g.y0)) longFired.current = true; }, LONG_MS);
    }
    // 目录:按住一会儿还没滚起来,铺上按着的那一项
    if (tocNow.current.on && !tocGoing.current) {
      window.clearTimeout(tocPressTimer.current);
      tocPressTimer.current = window.setTimeout(() => { const g = gesture.current; const a = g?.kind === 'tap' && touchId.current !== null ? tocAt(g.x0, g.y0) : null; if (a) tocShow(a, 'press'); }, TOC_PRESS_MS);
    }
  };
  const move = (e: React.PointerEvent): void => {
    if (readonly) return;
    // 目录:鼠标、悬着的笔(没按下)移到哪一项上就浅浅铺一层
    if (tocNow.current.on && e.pointerType !== 'touch' && touchId.current !== e.pointerId && !pen.current) {
      if (tocGoing.current) return;
      const a = e.buttons ? null : tocAt(e.clientX, e.clientY);
      if (a && (tocShown.current?.title !== a.title || tocShown.current.mode !== 'hover')) tocShow(a, 'hover');
      else if (!a && tocShown.current?.mode === 'hover') tocShow(null, 'hover');
      return;
    }
    // 能写的格:鼠标、悬着的笔(没按下)移上去浅浅铺一层
    if (e.pointerType !== 'touch' && !e.buttons && !pen.current && touchId.current !== e.pointerId) {
      const [sx, sy] = toScene(e.clientX, e.clientY);
      const c = cellAt(sx, sy);
      if (c) cellHint(c, 'hover'); else if (cellHinted.current?.mode === 'hover') cellHint(null, 'hover');
      // 点读一块:悬着的那一块浅浅铺一层(按着的那块不动)
      if (zoneHinted.current?.mode !== 'press') {
        const z = c ? null : zoneAt(sx, sy);
        zoneHint(z?.quiet ? null : z, 'hover');
      }
    }
    // 手指按着的那一格、那一块:滚起来就拿掉
    if (cellHinted.current?.mode === 'press' && gesture.current?.kind !== 'tap') cellHint(null, 'press');
    if (zoneHinted.current?.mode === 'press' && gesture.current?.kind !== 'tap') zoneHint(null, 'press');
    if (readPress.current && gesture.current?.kind !== 'tap') { window.clearTimeout(readPressTimer.current); readPressShow(null); }
    const p = pen.current;
    if (p && e.pointerId === p.pointer) {
      if ('rub' in p) { rubAt(p.rub, e); return; }
      if (!p.ok) return;
      const q = toScene(e.clientX, e.clientY);
      const last = p.pts[p.pts.length - 1];
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) * cam.current.s < INK_STEP_PX) return;
      p.pts.push(q);
      p.el.setAttribute('d', pathD(p.pts));
      return;
    }
    if (touchId.current !== e.pointerId) return;
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (g.kind === 'tap' && Math.hypot(dx, dy) < TAP_PX) return;
    // 滚起来了:不是点,按着的那一项拿掉
    if (g.kind === 'tap' && tocNow.current.on) { window.clearTimeout(tocPressTimer.current); if (!tocGoing.current) tocShow(null, 'press'); }
    g.kind = 'pan';
    moved.current = true;
    trail.current = [...trail.current, { t: performance.now(), x: e.clientX, y: e.clientY }].filter((p, _, all) => all[all.length - 1].t - p.t <= 100);
    camTo.current = undefined;
    cam.current = clamp({ ...g.cam0, cx: g.cam0.cx - dx / g.cam0.s, cy: g.cam0.cy - dy / g.cam0.s });
    apply();
  };
  const up = (e: React.PointerEvent): void => {
    const p = pen.current;
    if (p && e.pointerId === p.pointer) {
      if ('rub' in p) {
        const { rub } = p;
        if (e.type !== 'pointerup' || !pencil.erasing || rub.ink !== ink.current || rub.page !== notebook?.id) {
          cancelPen(); settled(); return;
        }
        rubAt(rub, e);
        pencil.lift();
        pen.current = null;
        setDrawing(false);
        const removed = rub.removed();
        if (removed.length) {
          const gone = new Set(removed);
          ink.current = ink.current.filter(line => !gone.has(line));
          paintInk();
          onEditInk?.(rub.page, rub.target, 'erase', removed);
        }
        settled(); return;
      }
      if (original && e.type !== 'pointerup') { cancelPen(); settled(); return; }
      pen.current = null;
      setDrawing(false);
      p.el.remove();
      // 互动题上从落笔处判定手势。达到采样距离就是一笔，短划的末端碰到空格也不开答卷。
      const exercise = onExercise(...p.pts[0]);
      const distance = Math.hypot(e.clientX - p.x0, e.clientY - p.y0);
      const tiny = exercise ? distance < INK_STEP_PX && p.pts.length === 1 : distance < TAP_PX && p.pts.length < 6;
      if (tiny || !p.ok) {
        if (tiny && e.type === 'pointerup' && !p.dismiss && !ribbonHit(e.clientX, e.clientY)) {
          tap(exercise ? p.x0 : e.clientX, exercise ? p.y0 : e.clientY, e.pointerType === 'pen');
        }
        settled(); return;
      }
      if (exercise && p.pts.length === 1 && e.type === 'pointerup') p.pts.push(toScene(e.clientX, e.clientY));
      // 讲解纸上的涂画只随这次演示显示，不能写到底下那道题里。
      if (p.temporary) { p.temporary.append(p.el); settled(); return; }
      const step = Math.ceil(p.pts.length / LESSON_INK_POINTS);
      const pts = p.pts.filter((_, i) => i % step === 0 || i === p.pts.length - 1).slice(-LESSON_INK_POINTS).map(([x, y]) => [Math.round(x), Math.round(y)] as [number, number]);
      // 落在开着的白纸条上(中点在白纸条里):跟着白纸条
      const st = latestStrip.current;
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
      if (st && mx >= st.lay.rect[0] && mx <= st.lay.rect[2] && my >= st.lay.rect[1] && my <= st.lay.rect[3]) {
        sInk.current = [...sInk.current, pts];
        paintStrip();
        onStroke(latest.current.practice ? pts.map(([x, y]) => [x, y - st.lay.rect[1]]) : pts, st.key);
      } else {
        const space = geo.current?.hw?.space;
        const onPhoto = space && pts[0][1] >= space.after + space.height ? pts.map(([x, y]): [number, number] => [x, Math.round(y - space.height)]) : pts;
        ink.current = [...ink.current, onPhoto];
        paintInk();
        const ring = e.type === 'pointerup' && p.ringPage && p.ringPage === latest.current.at ? recognize(pts) : undefined;
        onStroke(onPhoto, undefined, ring);
      }
      settled();
      return;
    }
    if (touchId.current !== e.pointerId) return;
    touchId.current = null;
    const g = gesture.current;
    gesture.current = null;
    window.clearTimeout(cellPressTimer.current);
    if (cellHinted.current?.mode === 'press') cellHint(null, 'press');
    if (zoneHinted.current?.mode === 'press') zoneHint(null, 'press');
    window.clearTimeout(readPressTimer.current);
    window.clearTimeout(longTimer.current);
    if (readPress.current) readPressShow(null);
    // 长按点中了字:松手不再算轻点(卡留着)
    const long = longFired.current;
    longFired.current = false;
    if (long) { /* 长按了一个字 */ }
    else if (g?.kind === 'tap' && g.dismiss) { /* 只收起气泡，不跳读 */ }
    else if (g?.kind === 'tap' && e.type === 'pointerup' && nextHit(e.clientX, e.clientY)) { /* 翻到下一课 */ }
    else if (g?.kind === 'tap' && e.type === 'pointerup' && ribbonHit(e.clientX, e.clientY)) { /* 书签 */ }
    // 目录不等双击:点一下就是点一项;别的等一下看是不是双击
    else if (g?.kind === 'tap' && e.type === 'pointerup') { if (tocNow.current.on) tocTap(e.clientX, e.clientY); else fingerTap(e.clientX, e.clientY); }
    else if (tocNow.current.on && !tocGoing.current) { window.clearTimeout(tocPressTimer.current); tocShow(null, 'press'); }
    if (g?.kind === 'pan' && e.type === 'pointerup' && fling()) return;
    settled();
  };
  /** 鼠标、笔离开了课本:悬着铺的那一项拿掉 */
  const leave = (): void => { if (tocShown.current?.mode === 'hover') tocShow(null, 'hover'); if (cellHinted.current?.mode === 'hover') cellHint(null, 'hover'); if (zoneHinted.current?.mode === 'hover') zoneHint(null, 'hover'); };
  /** 孩子用滚轮挪窗，两倍时也能横滚。 */
  const wheel = (e: React.WheelEvent): void => {
    if (readonly || phase !== 'ready' || focusArea || e.ctrlKey) return;
    lastHand.current = performance.now();
    leave();
    cancelAnimationFrame(glide.current);
    const c = cam.current;
    camTo.current = undefined;
    cam.current = clamp({ ...c, cx: c.cx + e.deltaX / c.s, cy: c.cy + e.deltaY / c.s });
    moved.current = true;
    apply();
    window.clearTimeout(wheelTimer.current);
    wheelTimer.current = window.setTimeout(settled, 200);
  };
  const wheelTimer = useRef(0);

  const wipe = useCallback(() => {
    if (readonly || (!ink.current.length && !sInk.current.length)) return;
    const p = lessonPage(latest.current);
    if (p?.kind !== 'book' || !p.notebook) ink.current = [];
    sInk.current = [];
    paintInk();
    paintStrip();
    onWipe();
    scheduleShot();
  }, [readonly, paintInk, paintStrip, onWipe]);

  function drawCovers(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#f1e6c8';
    for (const e of svg.current?.querySelectorAll<SVGRectElement>('.bk-teacher .bk-cover') ?? []) ctx.fillRect(e.x.baseVal.value, e.y.baseVal.value, e.width.baseVal.value, e.height.baseVal.value);
  }

  function drawStroke(ctx: CanvasRenderingContext2D, st: [number, number][]): void {
    ctx.beginPath();
    st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (st.length === 1) ctx.lineTo(st[0][0] + 0.1, st[0][1]);
    ctx.stroke();
  }

  function drawCells(ctx: CanvasRenderingContext2D): void {
    const written = lessonPage(latest.current)?.kid.cells ?? {};
    for (const c of cellsHere()) {
      if (!written[c.id]?.length || inProse(c.box)) continue;
      ctx.strokeStyle = cellInk(c);
      const line = oralLine(c, written[c.id]);
      if (line) {
        ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = cellInk(c);
        ctx.font = line.size + 'px sans-serif'; ctx.fillText(line.text, line.x, line.y); ctx.restore();
        continue;
      }
      if (c.equation) {
        const [l, t, r, b] = c.box;
        ctx.save(); ctx.fillStyle = '#fff'; ctx.fillRect(l - 2, t - 2, r - l + 4, b - t + 4); ctx.restore();
      }
      ctx.lineWidth = cellWidth(c);
      for (const st of cellPaths(c, written[c.id])) drawStroke(ctx, st);
    }
    if (proseWork.current) drawProseInk(ctx, proseWork.current.places, proseWork.current.store);
  }

  /** 窗此刻的样子导成一张图(交板是 png,交给老师看的窗是 jpeg):每页先画的那张、重画清楚的那一块 + 老师的圈 + 孩子的笔画,纸色打底 */
  const windowCanvas = useCallback((opts: ShotOptions & { splitGuide?: boolean } = {}) => {
    const { crop, asSeen, rings = lessonPage(latest.current)?.kid.rings ?? [], side = SHOT_SIDE } = opts;
    const g = geo.current;
    if (!g) return undefined;
    try {
      const window = viewBox();
      const [x0, y0, x1, y1] = crop ? [Math.max(window[0], crop[0]), Math.max(window[1], crop[1]), Math.min(window[2], crop[2]), Math.min(window[3], crop[3])] : window;
      if (x0 >= x1 || y0 >= y1) return undefined;
      const k = crop ? cam.current.s * devicePixelRatio : side / Math.max(x1 - x0, y1 - y0);
      const cv = document.createElement('canvas');
      cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((y1 - y0) * k);
      const ctx = cv.getContext('2d');
      if (!ctx) return undefined;
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      for (const sh of g.sheets) { const b = g.base.get(sh.n); if (b && b.width) ctx.drawImage(b, 0, sh.top, BOOK_W, sh.height); }
      // 窗那一块重画过的清楚的那张(盖在上面,和屏幕上一样)
      const sc = sharp.current;
      if (sc && sc.style.display === 'block' && sc.width) ctx.drawImage(sc, parseFloat(sc.style.left), parseFloat(sc.style.top), parseFloat(sc.style.width), parseFloat(sc.style.height));
      const marks = practiceLayer.current;
      if (marks) ctx.drawImage(marks, 0, parseFloat(marks.style.top), BOOK_W, parseFloat(marks.style.height));
      for (const slot of g.hw?.cards ?? []) {
        if (slot.box[1] < y1 && slot.box[3] > y0) drawHomeworkCard(ctx, slot.card, slot.content);
      }
      for (const header of g.hw?.headers ?? []) {
        if (header.top + 56 < y0 || header.top > y1) continue;
        ctx.fillStyle = '#302e29'; ctx.font = '22px "Kaiti SC",KaiTi,serif';
        ctx.fillText('问过的字', 18, header.top + 36);
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // 老师的圈、划、加点:只画新的(淡了的画进去,老师会以为还圈着)
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      if (asSeen) {
        for (const rect of svg.current?.querySelectorAll<SVGRectElement>('.bk-look rect, .bk-read-preview rect, .bk-say rect') ?? []) {
          ctx.globalAlpha = rect.parentElement ? Number(getComputedStyle(rect.parentElement).opacity) : 1;
          ctx.fillStyle = getComputedStyle(rect).fill;
          ctx.fillRect(rect.x.baseVal.value, rect.y.baseVal.value, rect.width.baseVal.value, rect.height.baseVal.value);
        }
      }
      ctx.fillStyle = KID_INK; ctx.strokeStyle = KID_INK; ctx.lineWidth = 2 / cam.current.s;
      for (const ring of rings) {
        const fresh = ringFresh(ring);
        if (!asSeen && !fresh) continue;
        const opacity = fresh ? 1 : 0.35;
        for (const d of outlinePaths(ring.outline)) {
          const path = new Path2D(d);
          ctx.globalAlpha = opacity * 0.08; ctx.fill(path); ctx.globalAlpha = opacity;
          if ('boxes' in ring.outline) ctx.stroke(path);
        }
      }
      ctx.strokeStyle = TEACHER_INK; ctx.fillStyle = TEACHER_INK; ctx.lineWidth = 3 / k;
      for (const mark of svg.current?.querySelectorAll<SVGElement>('.bk-teacher .bk-mark:not(.bk-gone)') ?? []) {
        if (!asSeen && mark.classList.contains('bk-old')) continue;
        ctx.globalAlpha = asSeen ? Number(getComputedStyle(mark).opacity) : 1;
        if (mark instanceof SVGPathElement) ctx.stroke(new Path2D(mark.getAttribute('d') ?? ''));
        else for (const dot of mark.querySelectorAll('circle')) { ctx.beginPath(); ctx.arc(dot.cx.baseVal.value, dot.cy.baseVal.value, dot.r.baseVal.value, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      // 窗图留着孩子看到的淡记号；交给老师看的图只画新记号。
      const pp = lessonPage(latest.current);
      if (pp?.kind === 'photo' && pp.day) pp.photos.forEach((ph, i) => {
        const got = pastRef.current?.[ph.src];
        if (!got) return;
        const top = g.sheets[i].top;
        ctx.save();
        ctx.translate(0, top);
        ctx.strokeStyle = TEACHER_INK; ctx.fillStyle = TEACHER_INK; ctx.lineWidth = 3 / k;
        for (const m of got.marks) {
          if (!asSeen && m.old) continue;
          ctx.globalAlpha = asSeen ? (m.old ? 0.3 : 0.85) : 1;
          if (m.k === '加点') { for (const d of dotSpots(m.box, m.text)) { ctx.beginPath(); ctx.arc(d.cx, d.cy, d.r, 0, Math.PI * 2); ctx.fill(); } continue; }
          ctx.stroke(new Path2D(pathD(m.k === '圈' ? ringPath(m.box, seedOf(m.text)) : underPath(m.box))));
        }
        ctx.globalAlpha = 1; ctx.strokeStyle = KID_INK; ctx.lineWidth = (KID_INK_WIDTH * 0.7) / k;
        for (const st of got.ink) { ctx.beginPath(); st.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
        ctx.restore();
      });
      ctx.restore();
      // 盖住的(遮、盖):孩子眼前就是盖着的
      drawCovers(ctx);
      // 随书示范夹在老师记号与孩子笔迹之间。按下瞬间分别定格两层，异步解 SVG 时两层都已固定。
      let below: HTMLCanvasElement | undefined;
      const mask = svg.current?.querySelector<SVGRectElement>('.bk-example-bg');
      if (mask) {
        ctx.fillStyle = STRIP_FILL;
        ctx.fillRect(0, mask.y.baseVal.value, BOOK_W, mask.height.baseVal.value);
      }
      if (opts.splitGuide) {
        below = document.createElement('canvas'); below.width = cv.width; below.height = cv.height;
        below.getContext('2d')!.drawImage(cv, 0, 0);
        ctx.save(); ctx.resetTransform(); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
      }
      // 孩子在田字格里写的字(铅笔色,线宽跟着格)
      if (mask) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, BOOK_W, mask.y.baseVal.value); ctx.clip(); }
      drawCells(ctx);
      ctx.strokeStyle = KID_INK; ctx.lineWidth = (KID_INK_WIDTH * 0.7) / k;
      for (const st of ink.current) {
        const dy = paperOffset(g.hw?.space ?? null, st[0][1]);
        ctx.beginPath(); st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy))); ctx.stroke();
      }
      if (mask) {
        ctx.restore();
        ctx.strokeStyle = KID_INK; ctx.lineWidth = (KID_INK_WIDTH * 0.7) / k;
        for (const path of svg.current?.querySelectorAll('.bk-example-ink path') ?? []) ctx.stroke(new Path2D(path.getAttribute('d')!));
      }
      // 白纸条:白纸、摆的图形、写的字、孩子在上面画的
      const strip = latestStrip.current, p = lessonPage(latest.current);
      if (strip && p) {
        const [sx1, sy1, sx2, sy2] = strip.lay.rect;
        ctx.fillStyle = STRIP_FILL; ctx.fillRect(sx1, sy1, sx2 - sx1, sy2 - sy1);
        for (const slot of strip.lay.slots) {
          if (slot.item.kind === 'write') { ctx.fillStyle = '#1e1e1e'; ctx.font = `${slot.font}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(slot.item.text, (slot.box[0] + slot.box[2]) / 2, (slot.box[1] + slot.box[3]) / 2, STRIP_TEXT_W); continue; }
          ctx.save();
          ctx.transform(slot.scale!, 0, 0, slot.scale!, slot.ox!, slot.oy!);
          for (const sk of slotSkeletons(slot, p.kid.turns[`${strip.key}#${slot.n}`] ?? 0)) skeletonDraw(ctx, sk);
          ctx.restore();
        }
        ctx.strokeStyle = KID_INK; ctx.lineWidth = (KID_INK_WIDTH * 0.7) / k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const st of sInk.current) { ctx.beginPath(); st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
      }
      const cover = svg.current?.querySelector<SVGRectElement>('.bk-practice-cover');
      if (cover) {
        ctx.fillStyle = STRIP_FILL;
        ctx.fillRect(0, cover.y.baseVal.value, BOOK_W, cover.height.baseVal.value);
      }
      return { canvas: cv, below, box: [x0, y0, x1, y1] as Box };
    } catch {
      return undefined;
    }
  }, []);

  const snapshot = useCallback((type: 'image/png' | 'image/jpeg' = 'image/png', opts?: ShotOptions) =>
    windowCanvas(opts)?.canvas.toDataURL(type, 0.8), [windowCanvas]);

  /** 方格练习保留整道原题。与交给老师的图共用纸面坐标，避免只截到一张空底图。 */
  function drawQuestion(ctx: CanvasRenderingContext2D, paper: HTMLCanvasElement, sh: Geo['sheets'][number], [l, t, r, b]: Box) {
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.save();
    ctx.beginPath(); ctx.rect(l, t, r - l, b - t); ctx.clip();
    ctx.drawImage(paper, 0, sh.top, BOOK_W, sh.height);
    if (drawOnPage && cutTool && cut) {
      ctx.save();
      ctx.translate(0, sh.top);
      drawOnPage(ctx, cutTool, cut.pose, sh.h / sh.w);
      ctx.restore();
    }
    drawCovers(ctx);
    drawCells(ctx);
    ctx.strokeStyle = KID_INK; ctx.lineWidth = KID_INK_WIDTH * 0.7;
    for (const st of page?.kid.ink ?? []) drawStroke(ctx, st);
    ctx.restore();
  }

  /** 交题不受窗的位置、缩放和转屏影响。题框沿用当前小问的试做范围，原页和格内笔迹只画框内。
   * 草稿按本题纸内的笔迹单独拼接，不取下方的 PDF，也不取演示时的临时纸。 */
  function practiceShot(base: string, key: string): string | undefined {
    const g = geo.current;
    const shotArea = part?.key === key ? selected?.area : squares?.keys.includes(key) ? squares.area : undefined;
    if (shotArea) {
      if (readonly || page?.id !== base || key !== squareKey || !g || g.key !== geoKey || !g.drawn.has(shotArea.page)) return;
      const paper = g.base.get(shotArea.page);
      const review = viewed.current?.key === key ? viewed.current.progress.reviewStart : undefined;
      const target = review === undefined ? part : selected?.parts.find(p => p.start === review);
      const script = shotArea.script;
      const start = review ?? squares?.parts[squareIndexNow]?.start;
      const hit = start !== undefined ? script.methods[0].steps[start]?.hit : undefined;
      const box = target ? pageQuestionBox(shotArea, target) : hit ? script.grids?.[hit]?.box ?? script.targets?.[hit]?.[0] : undefined;
      if (!paper?.width || !box) return;
      // 三幅图追问只截当前图和该空的答数，放大格中的同一份笔迹不重复交。
      const input = squarePad || part ? groupEl.current?.querySelector<SVGSVGElement>('svg[data-cell="' + squareCell + '"]') : null;
      // 课本画布已裁掉页脚，题框仍按整页千分比。沿用书页的纵向比例。
      const [x, y, r, b] = box, sx = paper.width / 1000, sy = shotArea.sy * sx;
      const width = (r - x + 6) * sx, height = (b - y + 6) * sy;
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      const h = Math.ceil(height * 600 / width);
      const piano = part && pageTool(part.zone) === 'keys' ? groupEl.current : null;
      const answer = lessonGuide && groupEl.current ? lessonPaperShot(groupEl.current) : undefined;
      const answerH = answer?.width ? Math.ceil(600 * answer.height / answer.width) : 0;
      canvas.height = h + 40 + (answerH || (piano ? 300 : input ? 200 : 0));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(paper, (x - 3) * sx, (y - 3) * sy, width, height, 20, 20, 600, h);
      if (answer && answerH) ctx.drawImage(answer, 20, h + 28, 600, answerH);
      else if (piano) {
        // 摘要课页只下发入口的触点。用整架琴的触点对齐圈画，示范没有独立答卷的 ref。
        const keyboard = script.methods[0].steps[0].hit;
        const keys = keyboard ? script.targets?.[keyboard]?.[0] : undefined;
        const dx = sx * 600 / width, dy = sy * h / height;
        drawPianoPaper(ctx, piano, shotArea.id, h, keys && [
          20 + (keys[0] - x + 3) * dx, 20 + (keys[1] - y + 3) * dy,
          (keys[2] - keys[0]) * dx, (keys[3] - keys[1]) * dy,
        ]);
      } else if (input) {
        const marks = squarePad && groupEl.current?.querySelector<SVGSVGElement>('svg[data-cell="' + illustrationInk(shotArea.id).marks[squareIndexNow] + '"]');
        if (marks) {
          const dx = sx * 600 / width, dy = sy * h / height;
          drawPaperInk(ctx, marks, 20 + 3 * dx, 20 + 3 * dy, (r - x) * dx, (b - y) * dy, false);
        }
        drawPaperInk(ctx, input, 40, h + 40, 560, 180, true);
      }
      return canvas.toDataURL('image/jpeg', 0.86);
    }
    if (readonly || !question || page?.id !== base || practiceKey(question) !== key || !draft ||
        phase !== 'ready' || !g || g.key !== geoKey || !g.drawn.has(question.page)) return;
    const sh = g.sheets.find(s => s.n === question.page), paper = g.base.get(question.page);
    const box = bookPracticeBox(practiceInfo, question.start);
    if (!sh || !paper?.width || !box || box.some((v, i) => v !== question.box[i])) return;
    const [l, t, r, b] = box, pad = 16;
    const strokes = page.kid.drafts?.[draft] ?? [];
    const area = unionBounds(strokes.map(boundsOfPoints));
    const left = Math.min(l, area?.minX ?? l) - pad;
    const width = Math.max(r, area?.maxX ?? r) + pad - left;
    const cutWidth = !drawOnPage && cut && (cut.open || cut.actions.length) ? Math.min(520, width - 2 * pad) : 0;
    const extra = cutWidth ? cutHeight(cutWidth) + pad : 0;
    const height = b - t + 2 * pad + extra + (area ? area.maxY - area.minY + 2 * pad : 0);
    const k = Math.min(2, BASE_PX / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * k); canvas.height = Math.ceil(height * k);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = STRIP_FILL; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, -left * k, (pad - t) * k);
    drawQuestion(ctx, paper, sh, box);
    if (cut && cutTool && cutWidth) drawCut(ctx, cutTool, cut.pose, left + (width - cutWidth) / 2, b + pad, cutWidth, undefined, paper, sh.h / sh.w);
    if (area) {
      ctx.fillStyle = STRIP_EDGE; ctx.fillRect(left, b + pad + extra, width, 1);
      ctx.strokeStyle = KID_INK; ctx.lineWidth = KID_INK_WIDTH * 0.7;
      ctx.translate(0, b + 2 * pad + extra - area.minY);
      for (const st of strokes) drawStroke(ctx, st);
    }
    for (const quality of [0.86, 0.65]) {
      const image = canvas.toDataURL('image/jpeg', quality);
      if (image.startsWith('data:image/jpeg;base64,') && image.length <= BOOK_SHOT_B64_MAX) return image;
    }
  }

  async function guideShot(position: BookGuidePosition): Promise<string | undefined> {
    if (readonly || latest.current.at !== position.base) return;
    if (position.closed) {
      if (svg.current?.querySelector('.bk-guide')) return;
      return snapshot('image/jpeg', { asSeen: true });
    }
    const layerAtPress = () => {
      const el = svg.current?.querySelector<SVGGElement>('.bk-guide');
      if (readonly || latest.current.at !== position.base || !el) return;
      const d = el.dataset;
      if (d.zone === position.id && d.method === position.method && Number(d.from) === position.from &&
          Number(d.step) === position.step && Number(d.fraction) === position.fraction) return el;
    };
    let layer = layerAtPress();
    // 父页刚刚发来的最后一帧可能还在等 React 提交。
    if (!layer) { await new Promise<void>(ok => requestAnimationFrame(() => ok())); layer = layerAtPress(); }
    if (!layer) return;
    const shot = windowCanvas({ asSeen: true, splitGuide: true });
    if (!shot?.below) return;
    const { canvas, below, box } = shot;
    await drawGuideFrame(layer, below, box, loadImage);
    below.getContext('2d')!.drawImage(canvas, 0, 0);
    return below.toDataURL('image/jpeg', 0.8);
  }

  function peek(onlyChanged = false): void {
    const g = geo.current, p = lessonPage(latest.current);
    if (readonly || !onPreview || !g || !p || p.kind === 'courseware' || g.key !== sourceKey(p, whiteH)) return;
    if (p.kind === 'book') {
      const n = latest.current.practice?.page ?? bookPageAt(g.sheets, cam.current.cy);
      if (p.notebook && n) {
        setPaperN(n);
        // 横跨两张纸时，边缘那一张的笔迹也能擦，不能只看视口正中。
        const [, top, , bottom] = viewBox();
        const pages = g.sheets.filter(s => s.top < bottom && s.top + s.height > top).map(s => s.n);
        setVisibleSheets(old => old.length === pages.length && old.every((v, i) => v === pages[i]) ? old : pages);
      }
      if (n && (!onlyChanged || g.pdfPage !== n)) {
        g.pdfPage = n;
        g.previewed = true;
        onPreview({ page: p.id, pdfPage: n });
      }
      return;
    }
    if (!visibleDrawn(g, viewBox())) return;
    const image = snapshot('image/jpeg', { side: PREVIEW_SIDE });
    if (image) { g.previewed = true; onPreview({ page: p.id, image }); }
  }

  // 两个课名可能共用完全相同的几张 PDF 页，换课名时画布可以复用，页码要记给新的一课。
  useEffect(() => { if (page?.kind === 'book') peek(); }, [lesson.at]);

  /** 只在落笔时允许指着问的纸面上调用;传给页面的笔、录像的描线和局部图都从同一笔得到。 */
  function recognize(pts: [number, number][]): StageRing | undefined {
    const g = geo.current;
    const got = g?.zones && bookRingAt(pts, g.lines, g.sheets, g.zones);
    if (!got || !('poly' in got.result)) return;
    const r = got.result;
    let outline: RingOutline;
    if (r.kind === 'figure') outline = { poly: r.poly.map(([x, y]) => [x, y]) };
    else if (r.kind === 'words') outline = { boxes: r.segs.map((s) => paddedBox(s.box, 3)) };
    else outline = { boxes: r.zones.slice(0, 3).map((z) => paddedBox(z.box, 4)) };
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('');
    const state = lessonStep(latest.current, { t: 'stroke', pts, ring: { id, outline } });
    const crop = (r.kind === 'words' || r.kind === 'figure') ? snapshot('image/jpeg', { crop: paddedBox(r.box, got.charHeight), rings: lessonPage(state)?.kid.rings }) : undefined;
    return { ring: true, ringId: id, outline, ...(crop ? { crop } : {}) };
  }

  const paperDone = useRef('');
  useEffect(() => {
    if (readonly || !requestPaper || requestPaper.job === paperDone.current || requestPaper.page !== page?.id || phase !== 'ready') return;
    let timer = 0, tries = 0;
    const capture = () => {
      const g = geo.current;
      if (!g || g.key !== geoKey || latest.current.at !== requestPaper.page) return;
      if (!visibleDrawn(g, viewBox())) { if (++tries < 20) timer = window.setTimeout(capture, 150); return; }
      const image = snapshot('image/jpeg', { asSeen: true });
      if (image) { paperDone.current = requestPaper.job; onPaper?.(requestPaper.job, requestPaper.page, image); }
    };
    timer = window.setTimeout(capture, GLIDE_MS + 50);
    return () => window.clearTimeout(timer);
  }, [requestPaper?.job, requestPaper?.page, page?.id, phase, geoKey, readonly, onPaper, snapshot]);

  useImperativeHandle(ref, () => ({
    guideShot,
    practiceShot,
    submit() {
      // 「给老师看」:窗里的图这时就交(不等停下来),老师这一轮看到的是他刚写完的样子
      const g = geo.current;
      const image = g && onShot && !readonly ? snapshot('image/jpeg') : undefined;
      if (image) { const b = viewBox().map((v) => Math.round(v)) as Box; shotKey.current = shotKeyOf(g!, b); onShot!(b, image, g!.hw?.space ?? undefined); }
      onSubmit(g && !readonly && visibleDrawn(g, viewBox()) ? snapshot('image/jpeg', { asSeen: true }) : undefined);
    },
    peek,
    unpick() { unpickHere(false); },
    bookmarkTip() { if (ribbonNow.current) setTip(true); },
  }));

  const practiceMethod = practiceInfo?.guide?.methods[0];
  // 动手面板可以跟随同题的另一种讲法。草稿上的提示和讲解仍从原来的小问起步。
  const demo = cutTool?.mode === 'share' && cutTool.demo;
  const cutMethod = demo ? practiceInfo?.guide?.methods.find(m => m.id === demo) : practiceMethod;
  const cutStep = question && cutMethod && (demo ? cutMethod.starts?.[question.start] ?? 0 : question.start);
  const clips = cutStep != null ? cutMethod?.clips?.[cutStep] : undefined;
  const firstLook = series && clips?.peek && read?.suggestion !== 'hint' && cutKey &&
    !page?.kid.guideVisits?.[cutKey]?.some(v => v.method === cutMethod?.id && v.done);
  const showHint = clips?.hint && cutMethod && cutStep != null
    ? () => readTap(activePart, 0, cutStep, cutMethod.id, firstLook ? 'peek' : true) : undefined;
  const showDemo = () => { if (cutMethod && cutStep != null) readTap(activePart, 0, cutStep, cutMethod.id); };
  const previewK = read?.reader?.preview;
  const previewPart = readOn && previewK !== undefined ? readParts.current[previewK] : undefined;
  const firstOnly = previewPart && focusClause(previewPart);
  const preview = !previewPart || geo.current?.key !== geoKey ? []
    : !firstOnly ? readPreviewBoxes(previewPart, geo.current.sheets)
    : read?.mode || read?.reader?.state === 'done' ? []
    : speakingBoxes({ k: previewK!, mode: 'loading' }).map(box => paddedBox(box, SAY_PAD));
  const edit = (target: string, op: 'undo' | 'clear' | 'restore') => {
    if (notebook) onEditInk?.(notebook.id, target, op);
  };
  const editButtons = (target: string, hasInk: boolean, name: string) => <>
    {hasInk && <button type="button" aria-label={'撤回' + name + '最后一笔'} onClick={() => edit(target, 'undo')}>撤回</button>}
    {notebook?.kid.erased?.target === target && <button type="button" aria-label={'恢复' + name + '笔迹'} onClick={() => edit(target, 'restore')}>恢复</button>}
    {hasInk && <button type="button" aria-label={'清空' + name} onClick={() => edit(target, 'clear')}>清空</button>}
  </>;
  return (
    <div className={`kt-wrap${hand === 'left' ? ' kt-hand-left' : ''}`}>
      <div className="kt-board bk-board" data-phase={phase} data-marks={marks}>
        <div className="bk-view" ref={view}
          onPointerDownCapture={e => {
            // 题号和页边铅笔会自己接住按下事件。橡皮从按钮上起笔也要先交给纸，手指仍能点题。
            rubClick.current = pencil.erasing && isPen(e);
            if (rubClick.current) { e.stopPropagation(); down(e); }
          }}
          onClickCapture={e => {
            if (rubClick.current && e.detail) { e.stopPropagation(); e.preventDefault(); }
          }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onLostPointerCapture={e => { if (pen.current?.pointer === e.pointerId) cancelPen(); }}
          onPointerLeave={leave} onWheel={wheel}>
          <div className="bk-paper" ref={paper}>
            <canvas className="bk-sharp" ref={sharp} />
            {sheet && cut && !cut.open && <canvas ref={practiceLayer} className={garden ? 'bk-garden-marks' : 'bk-mark-ink'}
              width={BOOK_W * 2} height={Math.ceil(sheet.height * 2)}
              style={{ position: 'absolute', pointerEvents: 'none', left: 0, top: sheet.top, width: BOOK_W, height: sheet.height }} />}
            <svg className="bk-svg" ref={svg} xmlns={SVG_NS}>
              <g className="bk-hl" />
              {preview.length > 0 && <g className="bk-read-preview" fill={color ?? TEACHER_INK}>
                {preview.map(([l, t, r, b], i) =>
                  <rect key={i} x={l} y={t} width={r - l} height={b - t} rx={firstOnly ? 6 : 16} />)}
              </g>}
              <g className="bk-say" />
              <g className="bk-past" />
              <g className="bk-kid-rings">
                {page?.kid.rings?.map((r) => <g key={r.id} className={ringFresh(r) ? undefined : 'bk-old'} fill={KID_INK} fillOpacity={0.08} stroke={'boxes' in r.outline ? KID_INK : 'none'}>
                  {outlinePaths(r.outline).map((d, i) => <path key={i} d={d} strokeWidth={2} vectorEffect="non-scaling-stroke" />)}
                </g>)}
              </g>
              <g className="bk-teacher" />
              {example && <>
                <rect className="bk-example-bg" y={exampleTop} width={BOOK_W} height={guideBottom.current - exampleTop} fill={STRIP_FILL} />
                <clipPath id="above-example"><rect width={BOOK_W} height={exampleTop} /></clipPath>
              </>}
              {playingGuide && read?.guide && <BookExplanationLayer guide={playingGuide} play={read.guide} step={read.s ?? 0} notes={notes} cells={page?.kid.cells} />}
              <g className="bk-cells" clipPath={example ? 'url(#above-example)' : undefined} />
              <g className="bk-ink" clipPath={example ? 'url(#above-example)' : undefined} />
              {example && <g className="bk-example-ink" key={example.zone + read?.guide?.method} />}
              <g className="bk-strip" />
              <g className="bk-writing" />
              <g className="bk-read" />
              {cover && <rect className="bk-practice-cover" y={cover.top} width={BOOK_W} height={cover.bottom - cover.top} fill={STRIP_FILL} />}
            </svg>
            {focusArea && <div className="bk-square-matte" aria-hidden="true" style={{
              top: focusArea.top + focusArea.sy * focusArea.box[1] - 10, height: (focusArea.box[3] - focusArea.box[1]) * focusArea.sy + 18,
            }} />}
            {!focusArea && !practice && !read?.guide && guideOn && questions.length > 0 &&
              <PageMarks questions={questions} ink={page?.kid.cells} written={written}
                onLearn={(zone, start) => learnNumber(zone, undefined, start)} onWrite={openQuestion}
                earned={zone => grades[zone].medal} />}
            {!focusArea && !read?.guide && phase === 'ready' && places.length > 0 && <ProseMarks places={places} store={proseStore}
              onLearn={p => openProse(proseEntry(p, proseStore.of(p.key)))} onWrite={p => openProse({ key: p.key, phase: 'do', from: 0 })}/>}
            {/* 三图逐空交题，作答和接着跟学时保留本题的累计进度，不显示相邻题的勋章。 */}
            {!read?.guide && questions.map(q => q.groups.length > 0 && (!focusArea || q.grid && q.area === focusArea) &&
              <SquareMedal key={q.zone} area={q.area} total={q.groups.flat().length}
                earned={grades[q.zone].medal} count={grades[q.zone].passed.length} />)}
            {notebook && !read?.guide && !draft && geo.current?.guides?.map(g => {
              const key = g.page + '.' + g.id;
              if (questions.some(q => q.area === g) || !notebook.kid.drafts?.[key]?.length) return null;
              const saved = notebook.kid.draftStarts?.[key] ?? 0;
              const start = g.script.methods[0].steps[saved]?.hit ? saved : 0;
              const info = readParts.current.find(pt => pt.info.guide?.id === g.id)?.info;
              const box = bookPracticeBox(info, start);
              return box && <button key={g.id} type="button" className="bk-noted" aria-label={'打开' + g.label + '的草稿纸'}
                style={{ top: box[1] + 'px', left: '5%' }} onPointerDown={e => e.stopPropagation()}
                onClick={() => onPractice?.(notebook.id, { page: g.page, zone: g.id, box, start })}>
                {icon('<path d="M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h4"/>')}
              </button>;
            })}
            {phase === 'ready' && !readonly && !pad && !canPick && guideOn && page?.kind === 'book' && page.layout === 'prose' && !read?.guide &&
              geo.current?.guides?.map(g => {
                const k = readParts.current.findIndex(p => p.info.guide?.id === g.id);
                if (k < 0) return null;
                return <GuideEntry key={g.id} guide={g} picking={choosing === g.id}
                  choose={() => {
                    if (choosing === g.id) { setChoosing(''); return; }
                    unpickHere(true);
                    onChooseTopic?.(page.id);
                    setChoosing(g.id);
                    zoom.current = 1;
                    moveTo(lookAt(guideFrame(g, 0)), !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
                  }}
                  play={method => { setChoosing(''); readTap(k, 0, 0, method); }} />;
              })}
            {phase === 'ready' && page?.kind === 'courseware' && geo.current?.sheets.map((s, i, all) => {
              if (i === 0 || s.n === all[i - 1].n + 1) return null;
              const a = all[i - 1].n + 1, b = s.n - 1;
              const nums = b - a > 3 ? a + '–' + b : Array.from({ length: b - a + 1 }, (_, i) => a + i).join('、');
              return <div className="bk-div bk-skip" key={s.n} style={{ top: s.top - 64, height: 64 }}>
                <div className="dy"><i /><span>跳过第 {nums} 页</span><i /></div>
              </div>;
            })}
            {phase === 'ready' && geo.current?.hw ? geo.current.hw.dividers.map((d) => (
              <div className="bk-div" key={`${d.day}|${d.top}`} style={{ top: `${d.top}px`, height: `${d.h}px` }}>
                {d.week ? <div className="wk"><span>{d.week}</span></div> : null}
                <div className="dy"><i /><span>{dayLabel(d.day, geo.current!.hw!.today)}</span><i /></div>
              </div>
            )) : null}
            {phase === 'ready' && geo.current?.hw?.headers.map(d => (
              <div className="bk-card-header" key={d.day} style={{ top: d.top }}>
                <span>问过的字</span>
                {d.day === geo.current!.hw!.today && !readonly && <div>{(['camera', 'album'] as const).map((action, i) =>
                  <button type="button" key={action} data-go={action} onClick={e => { if (e.detail === 0) onCapture?.(action === 'camera'); }}>{i ? '从相册选' : '拍照'}</button>)}</div>}
              </div>
            ))}
            {phase === 'ready' && geo.current?.hw?.cards.map(({ card, box, content }) => {
              const again = !!lesson.look?.card?.repeat && box.every((v, i) => v === lesson.look!.box[i]);
              return <PrintedCard key={JSON.stringify([card.day, card.char, card.reading, card.word, again && lesson.look?.n])} card={card} box={content} again={again} />;
            })}
            {phase === 'ready' && geo.current?.hw && !geo.current.hw.hasCards ? (
              <div className={geo.current.hw.more ? 'bk-blank bk-more' : 'bk-blank'} style={{ top: `${captureTop(geo.current.hw)}px`, ...(color ? { ['--bk-c' as string]: color } : {}) }}>
                <div className="in">
                  {icon('<path d="M4 8h3.5l2-3h5l2 3H20v11H4z"></path><circle cx="12" cy="13" r="3.2"></circle>')}
                  <b>{geo.current.hw.shot ? '接着拍下一页' : blankText[0]}</b>
                  {geo.current.hw.shot ? null : <small>{blankText[1]}</small>}
                  <div className="go">
                    <span className="cam" data-go="camera">{icon('<path d="M4 8h3.5l2-3h5l2 3H20v11H4z"></path><circle cx="12" cy="13" r="3.2"></circle>')}拍照</span>
                    <span className="alb" data-go="album">{icon('<rect x="4" y="5" width="16" height="14" rx="2"></rect><path d="M4 16l5-5 4 4 2.5-2.5L20 17"></path>')}从相册选</span>
                  </div>
                </div>
              </div>
            ) : null}
            {nextOn && phase === 'ready' && geo.current ? (
              <div className="bk-next" ref={nextEl} style={{ left: `${BOOK_W / 2}px`, top: `${Math.max(geo.current.height, guideBottom.current) + NEXT_GAP}px` }}>
                <span className="k">{next!.k ?? '下一课'}</span><span className="t">{next!.title}</span>{icon('<path d="M9 5l7 7-7 7"></path>')}
              </div>
            ) : null}
            {ribbonSheet ? (
              <div className={`bk-ribbon${drop ? ' drop' : ''}${playingGuide ? ' dim' : ''}`} key={'rb' + bmN} ref={ribbonEl} style={{ top: `${ribbonSheet.top}px`, height: `${ribbonSheet.height}px` }} aria-label={ribbonText(bookmark!)}>
                <i className="fold" /><b className="lb" ref={ribbonLabel}>学到这儿</b><i className="tail" />
              </div>
            ) : null}
            {tocOn && phase === 'ready' && toc?.mark ? (() => {
              const a = tocNow.current.areas.find((x) => x.title === toc.mark!.title);
              return a ? (
                <div className="bk-toc-ribbon" ref={tocRibbon} style={{ left: `min(${a.hit[2] + 6}px, calc(${BOOK_W}px - 40px * var(--inv, 1)))`, top: `${a.box[1] - 8}px`, ['--row' as string]: `${a.box[3] - a.box[1] + 16}px` }} aria-label={'书签在第 ' + toc.mark.printed + ' 页'}>
                  <b>{toc.mark.printed}</b><i className="tail" />
                </div>
              ) : null;
            })() : null}
          </div>
        </div>
        {/* 课本铺满屏宽,没有工具那一栏:「擦掉」贴着屏幕边、在「给老师看」下方,画了才出现 */}
        {proseAt && proseOpen && page && <ProseSheet key={proseAt.key} place={proseAt} open={proseOpen} store={proseStore} query={proseQuery} voice={voice}
          paused={!!squarePaused} onOpen={setProseOpen} onDesk={setPaperDesk} onClose={closeProse}
          onPosition={position => onProseProgress?.({ page: page.id, key: proseAt.key, prose: position,
            top: proseAt.top + proseAt.sy * proseAt.box[1], bottom: proseAt.top + proseAt.sy * proseAt.box[3] })}/>}
        {pendingFollow ? null : part && voice && !pad && lessonGuide ? <LessonGuide script={script} key={part.key} zone={part.zone} start={part.start} voice={voice}
          past={learning?.past} onReview={reviewSquare}
          onNext={paperPlace && (studyPlan(part.zone)?.task === 'divisionTable' || connectionPlan(part.zone)?.task === 'products') ? undefined : nextPageGuide}
          onProgress={squareProgress} onClose={closeLesson} />
        : part && voice && !pad ? <PageGuide script={script} key={part.key} zone={part.zone} start={part.start} voice={voice}
          past={learning?.past} onReview={reviewSquare} onNext={nextPageGuide}
          onProgress={squareProgress} onClose={closeLesson} />
        : follow && !pad ? <SquareLesson key={follow.squares.area.id} zone={follow.squares.area.id} start={follow.squares.parts[squareAt].start}
          script={script} tool={follow.tool} voice={follow.voice} index={squareAt}
          tools={follow.squares.keys.map(k => tools![k] as BookGridTool)}
          onNext={i => {
            sendCut({ op: 'close' });
            startGuide(follow.squares.area.id, follow.squares.parts[i].start);
          }}
          onReview={i => reviewSquare(i === undefined ? undefined : follow.squares.parts[i].start)}
          onProgress={squareProgress} onAction={sendCut} onClose={closeLesson} />
        : !squarePad && cut?.open && series && question && sheet ? <GridPractice key={savedKey} tool={series} state={cut}
          readonly={readonly} onAction={sendCut} onHint={showHint} onDemo={showDemo} suggestion={read?.suggestion}
          box={question.box} draw={ctx => {
            const source = geo.current?.base.get(sheet.n);
            if (source) drawQuestion(ctx, source, sheet, question.box);
          }} />
        : !squarePad && cut?.open && cutTool ? <BookCutPanel key={savedKey} tool={cutTool} state={cut} readonly={readonly} onAction={sendCut}
          paper={sheet && geo.current?.base.get(sheet.n)} pageRatio={sheet && sheet.h / sheet.w} onFocusStart={focusStart}
          suggestion={read?.suggestion}
          onHint={showHint} onDemo={showDemo} />
        : notebook ? <>
          {original ? (hasInk || originalRestore || !!stripInk?.length) && <div className="bk-ink-tools bk-pencil-tools" data-writing={writing}
            role="group" aria-label="这页的笔迹">
            <PencilButton pencil={pencil}/>
            {originalRestore && <button type="button" aria-label="恢复本页笔迹"
              onClick={() => { if (!pen.current) edit(originalRestore, 'restore'); }}>恢复</button>}
            {!!stripInk?.length && <button type="button" onClick={wipe}>擦白纸</button>}
          </div> : !focusArea && !read?.guide && (sheetInk || notebook.kid.erased?.target === String(currentSheet) || (!draft && stripInk?.length)) ?
            <div className="bk-ink-tools" data-writing={writing} role="group" aria-label="这页的笔迹">
              {draft && <span>原页</span>}
              {editButtons(String(currentSheet), Boolean(sheetInk), '本页笔迹')}
              {!draft && !!stripInk?.length && <button type="button" onClick={wipe}>擦白纸</button>}
            </div> : null}
          {question && draft && <div className="bk-practice" data-grid={series?.mode} role="group" aria-label="题下草稿纸" data-writing={writing}>
            <button type="button" className="bk-fold" aria-label="收起草稿纸" onClick={() => onPractice?.(notebook.id)}>
              {icon('<path d="M6 6l12 12M6 18L18 6"/>')}
            </button>
            {!series && editButtons(draft, Boolean(stripInk?.length), '草稿')}
            {series && <span className="bk-grid-predict">{gridPrediction(series.mode, cut)}</span>}
            {cutTool && cutRevision && practiceMethod && <button type="button" className="bk-cut-open"
              onClick={() => sendCut({ op: 'open', mode: cutTool.mode, tool: cutTool })}>{series && !cut?.moves ? '我想好了' : gridLabels[cutTool.mode]}</button>}
            {series ? <GridMore entry onHint={showHint} onDemo={showDemo} suggestion={read?.suggestion}>
              {editButtons(draft, Boolean(stripInk?.length), '草稿')}
            </GridMore> : <>
              {practiceMethod?.clips?.[question.start]?.hint && <button type="button" className="bk-hint" data-suggested={read?.suggestion === 'hint' ? true : undefined}
                onClick={() => readTap(activePart, 0, question.start, practiceMethod.id, true)}>给点提示</button>}
              {practiceMethod && <button type="button" className="bk-explain" data-suggested={read?.suggestion === 'example' ? true : undefined}
                onClick={() => readTap(activePart, 0, question.start, practiceMethod.id)}>讲一讲</button>}
            </>}
          </div>}
        </> : !canMark || !marks || phase !== 'ready' || readonly ? null : <button type="button" className="bk-wipe" onClick={wipe} aria-label="擦掉">{icon(WIPE)}<span>擦掉</span></button>}
        {ribbonSheet && undo ? <button type="button" ref={undoEl} className={`bk-rb-undo${undo === 2 ? ' out' : ''}`} onClick={() => { undoStop(); setUndo(0); onBookmarkUndo?.(); }}>{icon('<path d="M9 14L4 9l5-5"></path><path d="M4 9h10a6 6 0 0 1 0 12h-3"></path>')}放错了</button> : null}
        {ribbonSheet && tip ? <div className="bk-rb-tip" ref={tipEl} role="status"><b>学校学到这儿</b><span>{ribbonText(bookmark!)}</span></div> : null}
        {phase === 'loading' && <div className="stage-wait">翻课本…</div>}
        {pad && selected && pageTool(selected.zone) === 'keys' && paperCells ? <PianoPad zone={selected.zone} key={pad.id} ref={groupEl} voice={voice}
          start={pad.id} written={page?.kid.cells} grade={grades[selected.zone]} place={paperPlace} onGuide={place => learnNumber(selected.zone, place)}
          onWrite={writeInGroup}
          save={(id, strokes) => onCell?.(id, strokes, null, true, true)}
          onSubmit={() => squareProgress({ phase: 'submitted' })} onClose={() => closePad()} />
        : pad && writingZone && focusArea && paperCells ? <LessonPaper key={writingZone} ref={groupEl} voice={voice}
          zone={writingZone} crop={geo.current?.base.get(focusArea.page)} sy={focusArea.sy}
          sizes={geo.current?.blankSizes?.[writingZone]} browse={browsePaper}
          start={pad.id} cells={paperCells} written={page?.kid.cells} grade={grades[writingZone]}
          place={paperPlace} onGuide={place => learnNumber(writingZone, place)}
          groups={selected?.groups ?? [groupIds!]}
          onWrite={writeInGroup} save={(id, strokes) => onCell?.(id, strokes, null, true, true)}
          onSubmit={() => squareProgress({ phase: 'submitted' })} onClose={() => closePad()} />
        : pad ? <CellDesk cell={pad} py={padPinyin} written={page?.kid.cells}
          onWrite={(id, strokes) => { lastHand.current = performance.now(); onCell?.(id, strokes, pad.m ?? null, pad.kind === 'blank'); }}
          onNext={following && (() => openPad(following))}
          onHeight={px => { deskHeight.current = px; revealCell(); }} /> : null}
      </div>
    </div>
  );
});
