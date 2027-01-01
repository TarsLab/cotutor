/**
 * 舞台包与孩子端页面之间的 postMessage 协议:页面在 iframe 里装 /stage/?card=<id>,
 * 小课堂、一节课的页的交互都在包里做,页面只管顶栏与字幕行。两边都只认带 source 的消息。
 * 这份文件不能有运行时 import(页面那边不用它,只照着写;这里是包的真相)。
 */

import type { SquareProgress } from '../../schema/book-squares.ts';
import type { ReadPartInfo } from '../../chalk/index.ts';
import type { SceneLayers } from '../../schema/scene-layers.ts';
import type { BookInkEdit, LandscapeDesign, ProsePosition } from '../../schema/index.ts';
import type { Box, PhotoSpace, RingOutline, ZonePage } from '../../schema/index.ts';

export const STAGE_SOURCE = 'cotutor-stage';

/** 作业本里的课本例题单独挂一个同源舞台。父页只发这一题和要演的步骤，声音、字幕和时钟都留在父页。 */
export type ToExample =
  | { source: typeof STAGE_SOURCE; type: 'exampleLoad'; view?: import('./book-explanation.tsx').ExampleView & { generation: string }; file: string; zonePage: ZonePage }
  | { source: typeof STAGE_SOURCE; type: 'exampleFrame'; step: number; fraction: number };
export type FromExample = { source: typeof STAGE_SOURCE; type: 'exampleReady' | 'exampleLoaded' | 'exampleError' };

/** 数学、语文课本的跟学与独立作答。只在当前孩子课页提供会话定位，不写进回放。 */
export interface GridSession {
  tutor: string; date: string; thread: string;
  /** 旧页只传定位。能否口述还取决于本次通话及设备，识图和合成由服务端再次检查。 */
  oral?: boolean; vision?: boolean; synthesize?: boolean;
  firstUnit?: 'challenge' | 'next' | 'toc';
}

/**
 * 页面告诉舞台的点读:k / s = 在读第几块第几截(-1 没在读),mode = playing / loading / paused(空 = 没在读);whole = 第 k 块整块读完了;
 * zone = 在念分块里的哪一块(块的 id;舞台铺它);clauses = 这一页能点读(这位老师有点读的声音):舞台切截、手指轻点一截告诉页面(read)
 * reader = 老师气泡控制朗读。preview 是预览的块号，语文课文和字词表只淡示起读的一截。prev / next 记录可用时的前后单位名，供录像回放。
 * reader.open 或 dismiss（作业本的例题气泡）时点纸面先收起气泡。舞台报 reader 带 k 打开题名，不带 k 收起。
 */
export interface StageRead {
  k: number; s?: number; mode: string; whole?: boolean; zone?: string; clauses?: boolean; pdfPage?: number;
  reader?: {
    open: boolean;
    state?: 'start' | 'title' | 'waiting' | 'reading' | 'paused' | 'done';
    /** 等待期间可以取消，英语课本的慢提示另计时。 */
    quietWait?: boolean;
    title?: number; preview?: number; prev?: string; next?: string;
  };
  dismiss?: boolean;
}

/** 课本原页插画。每次开启递增 session，底图和动景稿仅首帧一起传。后续帧更新分镜和远近，水流另计自然时间。 */
export type LandscapeFrame = { type: 'landscape'; page: string; session: number } & (
  { off: true } | ({ off?: false; time: number; distance: number; frame?: boolean; manual?: boolean } & (
    { ink: string; design: LandscapeDesign; sheet: number; layers: SceneLayers } | { ink?: never; design?: never; sheet?: never; layers?: never }
  ))
);
export type LandscapeEvent = { page: string; session: number } & (
  { type: 'landscapeReady'; ok: boolean } | { type: 'landscapeSlide'; distance: number } | { type: 'landscapeOff' }
);

/** 页面 → 舞台 */
export type ToStage =
  | ({ source: typeof STAGE_SOURCE } & LandscapeFrame)
  | { source: typeof STAGE_SOURCE; type: 'squarePause'; paused: boolean }
  /** 外层正显示老师的字幕，方格练习暂时让出自己的问题，避免同时问两句。 */
  | { source: typeof STAGE_SOURCE; type: 'caption'; visible: boolean }
  /** 交题。页和小问都对得上，才通过 MessagePort 回传题目与孩子作答的 JPEG。 */
  | { source: typeof STAGE_SOURCE; type: 'practiceShot'; base: string; key: string }
  /** 一节课此刻的样子(src/schema/lesson.ts):页面一句一句落好老师的动作、孩子做的事也落上,变了就发;舞台照它画页(book.tsx:课本、作业照片、白纸;lecture.tsx:小课堂) */
  | { source: typeof STAGE_SOURCE; type: 'lesson'; id: string; lesson: unknown; readonly?: boolean; hand?: 'left' | 'right';
    /** 试用(sandbox):电脑上没有 Apple Pencil,能落笔时鼠标就是笔 */
    mousePen?: boolean;
    gridSession?: GridSession;
    /** 语音签占住的窗，占舞台宽高的比例。作业本出卡时避开它。 */
    avatar?: [number, number, number, number];
    /** 这一轮的回应已经落到纸上，纸画好以后取一次原图。 */
    paper?: { job: string; page: string };
    /** 现在这一页是小课堂:课包 / 视频在哪、孩子手上还没交的画、录像跟着放(follow);play = 页面要放老师那一段了(look 的 n,变了就放) */
    lecture?: { url: string; marks: unknown[]; follow?: boolean; play?: number };
    /** 现在这一页是课本的目录:能点的那几项(课名、印在哪一行,场景坐标)、按下去那一行铺的颜色(老师的学科色);点中了回 open */
    toc?: { color: string; entries: { title: string; box: [number, number, number, number] }[] };
    /** 「学到这儿」的线停在这一册的哪一页、多高(千分比)。没有线、不是在学的那一册 = 不给 */
    learned?: StageLearned;
    /** 现在这一页是课本的一课、目录上还有下一项:这一课最后一页下面摆一行「下一课」,点中了回 open */
    next?: { title: string; k?: string };
    /** 作业本:滚到那一天(页面的目录上点的);n 变了才滚 */
    go?: { day: string; n: number };
    /** 作业本:照片上以前的话题留下的记号(键是照片的 src,照片自己的坐标;book.tsx 的 StagePast) */
    past?: Record<string, { marks: { k: string; text: string; box: [number, number, number, number]; old?: boolean }[]; ink: [number, number][][] }>;
    /** 老师的学科色(按着的那一格) */
    color?: string;
    /** 点读(课本的一课,这位老师有点读的声音):给了舞台才切课文、认分块里写了念法的块 */
    read?: StageRead }
  /** pause = 小课堂在放就停下;peek = 取课本的页码或板上的小图(话题的预览图,首页入口用;回 peek);unpick = 页面把点字的卡收了(舞台不再跟着那个字、不再标着它) */
  | { source: typeof STAGE_SOURCE; type: 'control'; action: 'pause' | 'submit' | 'peek' | 'unpick' }
  /** 家长看录像时的小课堂(lesson 的 lecture.follow):录像这一刻停在课里的哪儿、在不在放、倍速、到这一刻画过的几处;页面每 100 毫秒发一次 */
  | { source: typeof STAGE_SOURCE; type: 'follow'; ms: number; playing: boolean; rate: number; marks: unknown[] };

/** 识别时的描线,供页面和录像照画;块里的字或图另带圈附近的 jpeg。 */
export interface StageRing {
  ring: true; ringId: string;
  outline: RingOutline;
  crop?: string;
}

export interface StageLearned { page: number; y: number }

/** 停在哪一页:课本报 PDF 页码,其他页交窗图。练习册的窗图是首页半开的内页。 */
export type StagePreview = { page: string; pdfPage: number } | { page: string; image: string };

/** 英语点读预备。只交给页面触点和场景坐标，实际念法由服务端按教材版本取。 */
export type EnglishTarget = { box: Box } & ({ k: number; s: number } | { z: string });

/** 舞台 → 页面 */
export type FromStage =
  | ({ source: typeof STAGE_SOURCE } & LandscapeEvent)
  | { source: typeof STAGE_SOURCE; type: 'ready' }
  /** 小课堂上老师那一段放完了(停在末帧):页面接着念 */
  | { source: typeof STAGE_SOURCE; type: 'phase'; phase: 'done' }
  /** 点字:孩子点中了页上一个字(汉字)或一个英文单词,页面在页上面弹它的田字格 / 四线三格,贴着那个字(at:它在舞台里的屏幕框 [左, 上, 右, 下],CSS 像素) */
  | { source: typeof STAGE_SOURCE; type: 'pick'; text: string; at?: [number, number, number, number]; /** 课本上这个字印着的拼音 */ py?: string }
  /** 老师写的田字格(lesson.hanzi 的第 n 张)贴着的那一处在屏幕上的框;null = 出了窗、没贴着哪(卡回到角上) */
  | { source: typeof STAGE_SOURCE; type: 'hanziAt'; n: number; at: [number, number, number, number] | null }
  /** 点中的那个字挪了(页滚了、换了大小):卡跟着它;null = 卡该收了(字出了窗、点了页上别处、落笔) */
  | { source: typeof STAGE_SOURCE; type: 'pickAt'; at: [number, number, number, number] | null }
  /** 课本的目录上点了一项(toc 里的课名):页面自己先翻过去,再报给服务端 */
  | { source: typeof STAGE_SOURCE; type: 'open'; title: string }
  /** 点读:这一课课文分好了;parts = 每块(标题、一段、诗的一节)几截,nos = 每块是标题(0)还是第几段(src/chalk/kit/book.ts 的 bookReadParts) */
  | { source: typeof STAGE_SOURCE; type: 'reader'; page: string; k?: number }
  | { source: typeof STAGE_SOURCE; type: 'readParts'; parts: number[]; nos: number[]; page: string; info: ReadPartInfo[]; english?: { view: Box; targets: EnglishTarget[] } }
  /** 轻点了第 k 块第 s 截(parts、nos 同上)。页面读、跳过去 */
  | { source: typeof STAGE_SOURCE; type: 'read'; k: number; s: number; parts: number[]; nos: number[]; page: string; info: ReadPartInfo[] }
  /** 点读一块:单击落到分块里写了念法的一块(id 是块的 id,label 是它的叫法);页面念、再点停 */
  | { source: typeof STAGE_SOURCE; type: 'hear'; id: string; label: string }
  /** 点开了一块盖住的(老师写的「遮」「盖」) */
  | { source: typeof STAGE_SOURCE; type: 'reveal'; text: string }
  /** 语文书停稳时先给朗读气泡当前视口。只在本页用，不写课状态。 */
  | { source: typeof STAGE_SOURCE; type: 'readWindow'; page: string; box: Box }
  /** 一节课:孩子自己挪了窗、放大了,停下来的地方(场景坐标 [左, 上, 右, 下]);页面报给服务端说成一句给老师 */
  | { source: typeof STAGE_SOURCE; type: 'view'; page?: string; box: Box; space?: PhotoSpace }
  /** 一节课:窗停下来以后窗里那一块的图(jpeg data URL,长边 1024);页面交给服务端,下一轮附给老师 */
  | { source: typeof STAGE_SOURCE; type: 'shot'; page?: string; box: Box; image: string; space?: PhotoSpace }
  /** 作业本:窗停在哪一天(YYYY-MM-DD;最后那张白纸是今天);页面顶栏写它 */
  | { source: typeof STAGE_SOURCE; type: 'day'; day: string; visible: string[]; older?: string }
  /** 作业本最后那张白纸上按了拍照(camera)/ 从相册选:页面开相机或相册 */
  | { source: typeof STAGE_SOURCE; type: 'capture'; camera: boolean }
  /** 撤回、清空或恢复自己的笔迹。只改页，不开教学轮次。 */
  | ({ source: typeof STAGE_SOURCE; type: 'editInk'; page: string } & BookInkEdit)
  | { source: typeof STAGE_SOURCE; type: 'squareProgress'; page: string; key: string; square: SquareProgress & { cell: string }; top: number; bottom: number }
  /** 语文跟学停在哪一步，孩子按住老师说话时带上。key 是 <PDF 页>.<题> */
  | { source: typeof STAGE_SOURCE; type: 'unitNext'; page: string }
  | { source: typeof STAGE_SOURCE; type: 'proseProgress'; page: string; key: string; prose: ProsePosition; top: number; bottom: number }
  | { source: typeof STAGE_SOURCE; type: 'squareFocus'; page: string; active: boolean }
  /** 书上写字、语文答卷的白板开了、收了。开着时页面把字幕挪到上面，老师签让开白板 */
  | { source: typeof STAGE_SOURCE; type: 'desk'; open: boolean }
  /** 笔尖从纸面滑过悬浮工具，父页同步淡出老师签。 */
  | { source: typeof STAGE_SOURCE; type: 'paperTrace'; active: boolean }
  /** 跟学收尾和交卷讲评点亮外层老师签，只有批改中才转动外环。 */
  | { source: typeof STAGE_SOURCE; type: 'paperFeedback'; active: boolean; checking: boolean; guideFinished: boolean }
  | { source: typeof STAGE_SOURCE; type: 'bookPaint'; page: string }
  | { source: typeof STAGE_SOURCE; type: 'material'; page: string; revision: string; generation?: string }
  /** 「给老师看」(窗里的图已经先交了,shot) */
  | { source: typeof STAGE_SOURCE; type: 'submit'; image?: string }
  | { source: typeof STAGE_SOURCE; type: 'paper'; job: string; page: string; image: string }
  /** 一节课:孩子落了一笔(场景坐标)/ 擦掉了自己画的;页面照 lessonStep 改状态、报给服务端 */
  | ({ source: typeof STAGE_SOURCE; type: 'stroke'; pts: [number, number][]; strip?: string } & Partial<StageRing>)
  /** 一节课:在课本的一个田字格(或填空:blank)里写了一笔、擦掉了:格的 id(<PDF 第几页>.<第几格>)、这一格现在的笔画(格里的坐标,长边 0–1000)、照着写的字;空的笔画 = 擦干净了 */
  | { source: typeof STAGE_SOURCE; type: 'cell'; id: string; strokes: [number, number][][]; model: string | null; blank?: boolean; grading?: boolean }
  /** 一节课:白纸条里的方向盘转到了多少度(item = <白纸条>#<第几样>) */
  | { source: typeof STAGE_SOURCE; type: 'turn'; item: string; deg: number }
  | { source: typeof STAGE_SOURCE; type: 'wipe' }
  /** 课本进页、跨页报 PDF 页码；其他页画好后报长边 480 的 JPEG。control peek 也回这一份。 */
  | ({ source: typeof STAGE_SOURCE; type: 'peek' } & StagePreview)
  /** 小课堂:放到结尾一次 = finished(停在最后一帧);带看了多久、停过几次 */
  | { source: typeof STAGE_SOURCE; type: 'lecture'; event: 'finished'; watchedMs: number; finished: boolean; pauses: number }
  /** 小课堂看的过程一条(录像用):那一刻(Date.now())停在课里的哪儿、之后在不在放 */
  | { source: typeof STAGE_SOURCE; type: 'watch'; at: number; pos: number; play: boolean }
  /** 小课堂里画了 / 擦了 / 截好图了:整张单子(时刻、SVG 停在哪、课包坐标的几笔、截图);页面是画的主人(卡 props.marks 发进来的就是它) */
  | { source: typeof STAGE_SOURCE; type: 'marks'; marks: { atMs: number; svgMs: number; strokes: [number, number][][]; image?: string; at?: number }[] }
  | { source: typeof STAGE_SOURCE; type: 'error'; message: string };
