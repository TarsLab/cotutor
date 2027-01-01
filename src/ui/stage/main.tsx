/**
 * 舞台包入口(打成 dist/stage/stage.js,页面在 iframe 里装 /stage/?card=<id>):照页面发来的一节课的状态画现在那一页——
 * 课本、作业照片(作业本)、白纸 = book.tsx;小课堂 = lecture.tsx。所有对外说话都走 postMessage(protocol.ts)。
 * ?homeworkExample=1 只画作业本上借看的课本例题，不接收或改写一节课的状态。
 * ?bundle=<课包 URL> 不用页面也能开小课堂(调试、截图);?chalk=bake|snap 是做课包时 CDP 开的(chalk/tool.ts),不是孩子端。
 * 界面上没有错误文案:装不上就发 error,什么都不显示。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReadPartInfo } from '../../chalk/index.ts';
import { createRoot } from 'react-dom/client';
import { LectureStage, type LectureStageHandle, type LectureWatch, type StageMark, type WatchEntry } from './lecture.tsx';
import { BookStage, type BookStageHandle } from './book.tsx';
import type { BookInkEdit, Box, Lesson, PhotoSpace } from '../../schema/index.ts';
import { STAGE_SOURCE, type FromStage, type StagePreview, type StageRing, type ToStage } from './protocol.ts';
import './stage.css';

type LessonMsg = Extract<ToStage, { type: 'lesson' }>;
type Outgoing = FromStage extends infer U ? (U extends FromStage ? Omit<U, 'source'> : never) : never;

const post = (m: Outgoing, courseView?: string): void => { window.parent.postMessage({ source: STAGE_SOURCE, ...m, ...(courseView ? { courseView } : {}) }, '*'); };

function App(): JSX.Element {
  /** 调试:?bundle= 直接开的小课堂 */
  const [debug, setDebug] = useState<{ url: string; title: string } | null>(null);
  /** 一节课:页面发来的此刻的样子 */
  const [squarePaused, setSquarePaused] = useState(false);
  const [lesson, setLesson] = useState<LessonMsg | null>(null);
  const book = useRef<BookStageHandle>(null);
  const lecture = useRef<LectureStageHandle>(null);
  /** 录像的 follow 比播放器先到(卡刚到、还没挂上):记着最后那条,挂上了交给它(它自己再等课装好) */
  const pendingFollow = useRef<Extract<ToStage, { type: 'follow' }> | null>(null);

  useEffect(() => {
    // 调试 / 截图:?bundle=<课包 URL> 不用页面也能开小课堂(/stage/?bundle=/api/bundles/<id>/)
    const q = new URLSearchParams(location.search);
    const bundle = q.get('bundle');
    if (bundle) setDebug({ url: bundle.endsWith('/') ? bundle : `${bundle}/`, title: q.get('title') ?? '' });
    const onMsg = (e: MessageEvent<ToStage>): void => {
      const m = e.data;
      if (!m || m.source !== STAGE_SOURCE) return;
      if (m.type === 'lesson') setLesson(m);
      else if (m.type === 'landscape' && e.source === window.parent) {
        if (book.current) book.current.landscape(m);
        else if (!m.off && m.ink) post({ type: 'landscapeReady', page: m.page, session: m.session, ok: false });
      }
      else if (m.type === 'squarePause' && e.source === window.parent) setSquarePaused(m.paused);
      else if (m.type === 'caption' && e.source === window.parent) document.documentElement.classList.toggle('stage-caption', m.visible);
      else if (m.type === 'practiceShot' && e.source === window.parent && e.ports[0]) {
        const port = e.ports[0];
        Promise.resolve().then(() => book.current?.practiceShot(m.base, m.key)).catch(() => undefined).then(image => {
          port.postMessage(image); port.close();
        });
      }
      else if (m.type === 'follow') { if (lecture.current) lecture.current.follow(m.ms, m.playing, m.rate, m.marks as StageMark[]); else pendingFollow.current = m; }
      else if (m.type === 'control') {
        if (m.action === 'submit') book.current?.submit();
        else if (m.action === 'unpick') book.current?.unpick();
        else if (m.action === 'peek') book.current?.peek();
        else lecture.current?.pause();
      }
    };
    window.addEventListener('message', onMsg);
    post({ type: 'ready' });
    return () => window.removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    const f = pendingFollow.current;
    if (f && lecture.current) { pendingFollow.current = null; lecture.current.follow(f.ms, f.playing, f.rate, f.marks as StageMark[]); }
  });

  const l = lesson?.lesson as Lesson | undefined;
  const page = l ? l.pages.find((p) => p.id === l.at) : undefined;
  // 选页重排前发出的笔、窗和截图可能还在父页的消息队列里。
  const courseView = page?.kind === 'courseware' ? page.id : undefined;
  const onError = useCallback((message: string) => post({ type: 'error', message }), []);
  const onPick = useCallback((text: string, at: [number, number, number, number] | null, py?: string) => post({ type: 'pick', text, ...(at ? { at } : {}), ...(py ? { py } : {}) }), []);
  const onHanziAt = useCallback((n: number, at: [number, number, number, number] | null) => post({ type: 'hanziAt', n, at }), []);
  const onPickAt = useCallback((at: [number, number, number, number] | null) => post({ type: 'pickAt', at }), []);
  const onReveal = useCallback((text: string) => post({ type: 'reveal', text }), []);
  const onOpen = useCallback((title: string) => post({ type: 'open', title }), []);
  const onRead = useCallback((k: number, s: number, parts: number[], nos: number[], page: string, info: ReadPartInfo[]) => post({ type: 'read', k, s, parts, nos, page, info }), []);
  const onReadParts = useCallback((parts: number[], nos: number[], page: string, info: ReadPartInfo[], english?: Extract<FromStage, { type:'readParts' }>['english']) => post({ type: 'readParts', parts, nos, page, info, english }), []);
  const onHear = useCallback((id: string, label: string) => post({ type: 'hear', id, label }), []);
  const onBookView = useCallback((box: Box, space?: PhotoSpace, page?: string) => post({ type: 'view', page, box, space }, courseView), [courseView]);
  const onSquareProgress = useCallback((frame: Omit<Extract<Outgoing, { type: 'squareProgress' }>, 'type'>) =>
    post({ type: 'squareProgress', ...frame }), []);
  const onProseProgress = useCallback((frame: Omit<Extract<Outgoing, { type: 'proseProgress' }>, 'type'>) =>
    post({ type: 'proseProgress', ...frame }), []);
  const onSquareFocus = useCallback((page: string, active: boolean) => post({ type: 'squareFocus', page, active }), []);
  const onDeskOpen = useCallback((open: boolean) => post({ type: 'desk', open }), []);
  const onBookPaint = useCallback((page: string) => post({ type: 'bookPaint', page }), []);
  const onMaterial = useCallback((page: string, revision: string, generation?: string) => post({ type: 'material', page, revision, generation }), []);
  const onPreview = useCallback((preview: StagePreview) => post({ type: 'peek', ...preview }), []);
  const onBookShot = useCallback((box: Box, image: string, space?: PhotoSpace, page?: string) => post({ type: 'shot', page, box, image, space }, courseView), [courseView]);
  const onLessonSubmit = useCallback((image?: string) => post({ type: 'submit', image }, courseView), [courseView]);
  const onPaper = useCallback((job: string, page: string, image: string) => post({ type: 'paper', job, page, image }), []);
  const onStroke = useCallback((pts: [number, number][], strip?: string, ring?: StageRing) => post({ type: 'stroke', pts, ...(strip ? { strip } : {}), ...ring }, courseView), [courseView]);
  const onTurn = useCallback((item: string, deg: number) => post({ type: 'turn', item, deg }), []);
  const onCell = useCallback((id: string, strokes: [number, number][][], model: string | null, blank: boolean, grading?: boolean) => post({ type: 'cell', id, strokes, model, grading, ...(blank ? { blank } : {}) }), []);
  const onEditInk = useCallback((page: string, target: string, op: BookInkEdit['op'], strokes?: [number, number][][]) => {
    if (op !== 'erase') post({ type: 'editInk', page, target, op });
    else if (strokes?.length) post({ type: 'editInk', page, target, op, strokes });
  }, []);
  const onWipe = useCallback(() => post({ type: 'wipe' }, courseView), [courseView]);
  const onDay = useCallback((day: string, visible: string[], older?: string) => post({ type: 'day', day, visible, older }, courseView), [courseView]);
  const onCapture = useCallback((camera: boolean) => post({ type: 'capture', camera }), []);
  const onLectureDone = useCallback((w: LectureWatch) => post({ type: 'lecture', event: 'finished', ...w }), []);
  const onRangeDone = useCallback(() => post({ type: 'phase', phase: 'done' }), []);
  const onMarks = useCallback((marks: StageMark[]) => post({ type: 'marks', marks }), []);
  const onWatch = useCallback((e: WatchEntry) => post({ type: 'watch', ...e }), []);
  const noMarks = useCallback(() => {}, []);

  if (debug) return <LectureStage ref={lecture} bundleUrl={debug.url} title={debug.title} marks={[]} onMarks={noMarks} onFinished={onLectureDone} onError={onError} />;
  // 小课堂那一页:一堂课一个播放器(换了课重装);readonly = 只看，follow = 跟随录像时钟
  if (lesson && l && page?.kind === 'lecture' && lesson.lecture) {
    const lc = lesson.lecture;
    return <LectureStage ref={lecture} key={`lc:${page.bundle}`} bundleUrl={lc.url} title={page.title} video={page.video} marks={lc.marks as StageMark[]} view={lesson.readonly === true} follow={lc.follow === true} left={lesson.hand === 'left'} look={l.look?.at ?? null} play={lc.play} onRangeDone={onRangeDone} onLog={onWatch} onMarks={onMarks} onFinished={onLectureDone} onError={onError} />;
  }
  if (lesson) return <BookStage ref={book} key={courseView ?? lesson.id} id={lesson.id} lesson={lesson.lesson as Lesson} readonly={lesson.readonly === true} avatar={lesson.avatar} hand={lesson.hand === 'left' ? 'left' : 'right'} mousePen={lesson.mousePen === true} toc={lesson.toc ?? null} learned={lesson.learned ?? null} next={lesson.next ?? null} go={lesson.go ?? null} onDay={onDay} onCapture={onCapture} past={lesson.past ?? null} onOpen={onOpen} read={lesson.read ?? null} onEditInk={onEditInk} onRead={onRead} onLandscape={post} onReader={(page, k) => post({ type: 'reader', page, k })} onReadParts={onReadParts} onReadWindow={(page, box) => post({ type: 'readWindow', page, box })} onHear={onHear} onStroke={onStroke} onTurn={onTurn} onWipe={onWipe} onSubmit={onLessonSubmit} onPick={onPick} onPickAt={onPickAt} onHanziAt={onHanziAt} onCell={onCell} gridSession={lesson.gridSession} squarePaused={squarePaused} onSquareProgress={onSquareProgress} onUnitNext={page => post({ type: 'unitNext', page })} onProseProgress={onProseProgress} onSquareFocus={onSquareFocus} onDeskOpen={onDeskOpen} color={lesson.color} onReveal={onReveal} onView={onBookView} onShot={onBookShot} paper={lesson.paper} onPaper={onPaper} onBookPaint={onBookPaint} onMaterial={onMaterial} onPreview={onPreview} onError={onError} />;
  return <div className="stage-wait" />;
}

// 做课包(cotutor chalk bake / snap):?chalk=bake|snap 不装舞台,只烤画面或停在某一步给 CDP 截图(./chalk/tool.ts,按需装)
const tool = new URLSearchParams(location.search);
if (tool.get('chalk')) void import('./chalk/tool.ts').then((m) => m.runTool(tool));
else if (tool.get('homeworkExample') === '1') {
  // 例题在独立的 iframe 中播放。加载失败时由作业页收窗，保留原页笔迹。
  void import('./homework-example.tsx').then(({ HomeworkExample }) => {
    createRoot(document.getElementById('root')!).render(<HomeworkExample />);
  }, () => window.parent.postMessage({ source: STAGE_SOURCE, type: 'exampleError' }, location.origin));
} else {
  const root = createRoot(document.getElementById('root')!);
  // 移除 iframe 只会让页面离场，未必会卸载组件。真正离开时同步解绑监听、停配音和作答任务。
  // 往返缓存还会把课页整体交还，不能拆掉；原书画布在捕获阶段先行释放。
  function leave(event: PageTransitionEvent) {
    if (event.persisted) return;
    window.removeEventListener('pagehide', leave);
    root.unmount();
  }
  window.addEventListener('pagehide', leave);
  root.render(<App />);
}
