/**
 * 一节课的课本舞台。课本、课件、练习册、作业照片和白纸按页宽 1000 的场景坐标从上到下排成一张纸。
 * 页面发来这一课的状态，舞台组合书页、记号、跟学和作答。组件接口与共享状态见 book-stage-scene.ts。
 * 同一课的绘制、朗读、指针和交图共用同一个视口，录制回放沿用记录的视口。翻课换来源时只重铺纸面。
 * 题号、答格和铅笔先按摘要决定入口，打开一题才通过 BookResources 给当前版的跟学和答卷提供资源范围。
 */
import { captureTop, dayLabel, paddedBox, readPreviewBoxes } from './book-geometry.ts';
import { outlinePaths, SVG_NS, TEACHER_INK } from './book-annotations.ts';
import { BookResources } from './book-resources.tsx';
import './book-english-reading.css';
import './workbook.css';
import { forwardRef } from 'react';
import { moduleLoader } from './book-module.ts';
import { PrintedCard } from './homework-card.tsx';
import { HomeworkCamera } from './homework-camera.tsx';
import { BookLandscape } from './book-landscape.tsx';
import { BOOK_TOC, BOOK_W, KID_INK } from '../../chalk/index.ts';
import { ringFresh } from '../../board/lesson.ts';
import { guidePeek } from '../../schema/book-explanation.ts';
import { PageGuide, SquareLesson, SquareMedal } from './book-square-lesson.tsx';
import { PageMarks } from './book-practice-page.tsx';
import { LessonGuide, LessonPaper } from './book-lesson-entry.tsx';
import { PencilButton } from './pencil.tsx';
import { ProseMarks, ProseSheet, proseEntry } from './book-prose.tsx';
import { PAPER_CSS } from '../shared/paper.ts';
import { CellDesk } from './cell-desk.tsx';
import { NEXT_GAP, SAY_PAD, useBookScene, useBookCanvas, useBookContacts, useBookDesk, useBookNavigation,
  type BookStageHandle, type BookStageProps } from './book-stage-scene.ts';
export type { BookStageHandle, BookStageProps, StagePast } from './book-stage-scene.ts';
import { useBookPractice, useBookAnswers } from './book-stage-answers.ts';
import { useBookCamera } from './book-stage-camera.ts';
import { useBookCells } from './book-stage-cells.ts';
import { useBookLayers } from './book-stage-layers.ts';
import { useBookReading } from './book-stage-reading.ts';
import { useBookPages } from './book-stage-pages.ts';
import { useBookSync } from './book-stage-sync.ts';
import { useBookTaps } from './book-stage-taps.ts';
import { useBookCapture } from './book-stage-capture.ts';
import { useBookPointer } from './book-stage-pointer.ts';

const useEnglish = moduleLoader(() => import('./book-english-study.tsx'));
const icon = (paths: string): JSX.Element => (
  <svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths }} />
);
const WIPE = '<path d="M4 15l8-8 6 6-6 6H8z"></path><path d="M12 21h8"></path>';

export const BookStage = forwardRef<BookStageHandle, BookStageProps>(function BookStage(props, ref) {
  const scene = useBookScene(props.lesson);
  const canvas = useBookCanvas();
  const nav = useBookNavigation(scene.page, props);
  const contacts = useBookContacts();
  const desk = useBookDesk();
  // 只在事件和动效中调用这些回调，此时本次渲染的控制器都已就绪。
  const scheduleShot = (): void => capture.scheduleShot();
  const peek = (onlyChanged?: boolean): void => capture.peek(onlyChanged);
  const practice = useBookPractice({ props, scene, desk });
  const camera = useBookCamera({ props, scene, canvas, nav, contacts }, {
    drawNear: () => pages.drawNear(), scheduleSharp: () => pages.scheduleSharp(), checkDesk: () => cells.checkDesk(), peek,
  });
  const cells = useBookCells({ props, scene, canvas, contacts, desk, camera, practice }, scheduleShot);
  const layers = useBookLayers({ props, scene, canvas, nav });
  const reading = useBookReading({ props, scene, canvas, nav, contacts, camera, practice, cells });
  const pages = useBookPages({ props, scene, canvas, nav, contacts, camera, cells, layers, reading }, {
    scheduleShot, peek, tap: (x, y) => taps.tap(x, y),
  });
  const answers = useBookAnswers({ props, scene, contacts, desk, camera, practice, cells }, scheduleShot);
  const taps = useBookTaps({ props, scene, canvas, nav, contacts, desk, camera, practice, cells, reading, answers });
  const { markInk, focusReading } = useBookSync({ props, scene, canvas, nav, contacts, camera, cells, layers, reading, answers, pages }, scheduleShot);
  const capture = useBookCapture({ props, scene, canvas, contacts, desk, camera, practice, cells, layers, answers, focusReading }, ref);
  const pointer = useBookPointer({
    props, scene, canvas, nav, contacts, desk, camera, practice, cells, layers, reading, answers, taps, capture,
  });

  const {
    readonly, learned, read, onEditInk, hand, onLandscape, color, onCell, onCapture, lesson, next,
    squarePaused, onProseProgress
  } = props;
  const { page, phase, geo, geoKey, stripInk } = scene;
  const englishReading = page?.kind === 'book' ? page.layout === 'english' : page?.kind === 'photo' && page.read;
  // 词卡只依赖本页图与分块。首屏可点时，后面的 PDF 页可能还没画完。
  const english = useEnglish(!readonly && page?.kind === 'book' && page.layout === 'english' && !!page.notebook);
  const { view, paper, sharp, landscape, svg } = canvas;
  const { readOn, nextOn, nextEl, canMark } = nav;
  const { pen, lastHand } = contacts;
  const { pad, paperPlace } = desk;
  const { deskHeight } = camera;
  const { questions, learning, setLearning } = practice;
  const { browsePaper, closePad, openPad, revealCell } = cells;
  const { marks } = layers;
  const { readParts, focusClause, speakingBoxes } = reading;
  const {
    setPaperDesk, generation, area, focusArea, learnNumber, openQuestion, grades, places,
    proseStore, openProse, proseAt, proseOpen, proseQuery, voice, setProseOpen, closeProse, part,
    lessonGuide, pendingFollow, script, writeHere, attempts, reviewSquare, nextPageGuide, squareProgress,
    closeLesson, follow, squareAt, writingZone, paperCells, groupEl, selected, groupIds, writeInGroup,
    padPinyin, following
  } = answers;
  // 先留在本课。第一课可以直接试一试，其余口头题优先接同课下一题，最后才翻课。
  const unit = props.gridSession?.firstUnit;
  const nextProse = proseAt && places[places.indexOf(proseAt) + 1];
  const onward = nextProse && unit !== 'challenge'
    ? { label: '下一题', go: () => openProse(proseEntry(nextProse, proseStore.of(nextProse.key))) }
    : unit && page && props.onUnitNext ? {
      label: unit === 'challenge' ? '自己试一试' : unit === 'next' ? '下一课' : '回目录',
      go: () => {
        closeProse();
        // 等末步停点送达再翻课。外层仍须复核当前课页。
        void proseStore.flush().then(() => props.onUnitNext?.(page.id));
      },
    } : undefined;
  const { paperN } = capture;
  const {
    writing, notebook, rubClick, pencil, isPen, down, move, up, cancelPen, leave, wheel, original, hasInk,
    originalRestore, wipe, sheetInk
  } = pointer;

  const blankText = page?.title === '看图说话本' ? ['把要说的那幅图拍进来', '整幅图都拍进来;没有图,直接说也行']
    : page?.title === '英语书' ? ['把今天学的那一页拍进来', '拍好了老师就开始;想练以前那一页,往上翻到它,跟老师说']
    : page?.kind === 'photo' && page.directAnswers ? ['把作业拍进来', '拍清整页。只想问其中几题，就圈出来。']
    : ['把写好的作业拍进来', '拍正一点,整页都拍进来;几张都行'];

  // 「学到这儿」的线:只在它停着的那一页，在那道题下面。改它要从学科页的方砖进(src/ui/kid/learned.ts)
  const learnedSheet = !readonly && learned && page?.kind === 'book' && page.title !== BOOK_TOC && phase === 'ready' && geo.current?.key === geoKey
    ? geo.current.sheets.find((sh) => sh.n === learned.page) : undefined;
  const landscapeBook = !readonly && page?.kind === 'book' && page.layout === 'prose' && phase === 'ready' && geo.current?.key === geoKey
    ? geo.current : undefined;
  const learnedTop = learnedSheet && page?.kind === 'book'
    ? learnedSheet.top + Math.min(learnedSheet.height, learned!.y / 1000 * (learnedSheet.height + (page.cut ?? 0))) : 0;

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
    <BookResources query={page?.kind === 'book' && generation && area
      ? new URLSearchParams({ b: page.src, generation, page: String(area.page), id: area.id }).toString() : undefined}>
    <div className={`kt-wrap${hand === 'left' ? ' kt-hand-left' : ''}`}>
      <style>{PAPER_CSS}</style>
      <div className="kt-board bk-board" data-page-kind={page?.kind} data-phase={phase} data-marks={marks} data-english={englishReading || undefined}>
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
            <canvas className="bk-sharp" ref={sharp} width={0} height={0} />
            {page && landscapeBook?.pdf && <BookLandscape key={page.id} ref={landscape} page={page.id} sheets={landscapeBook.sheets} pdf={landscapeBook.pdf} notify={onLandscape} />}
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
              <g className="bk-answers" />
              <g className="bk-cells" />
              <g className="bk-ink" />
              <g className="bk-strip" />
              <g className="bk-writing" />
              <g className="bk-read" />
            </svg>
            {focusArea && <div className="bk-square-matte" aria-hidden="true" style={{
              top: focusArea.top + focusArea.sy * focusArea.box[1] - 10, height: (focusArea.box[3] - focusArea.box[1]) * focusArea.sy + 18,
            }} />}
            {/* 保留原页入口的布局，避免开收卷反复排整课。隐藏的按钮不能响应触摸和键盘。 */}
            {questions.length > 0 && <div style={focusArea ? { visibility: 'hidden' } : undefined}>
              <PageMarks questions={questions} ink={markInk} grades={grades}
                mark={(id, strokes) => onCell?.(id, strokes, null, true, true)}
                onLearn={(zone, start) => learnNumber(zone, undefined, start)} onWrite={openQuestion} />
            </div>}
            {!focusArea && phase === 'ready' && places.length > 0 && <ProseMarks places={places} store={proseStore}
              onLearn={p => openProse(proseEntry(p, proseStore.of(p.key)))} onWrite={p => openProse({ key: p.key, phase: 'do' })}/>}
            {/* 三图逐空交题，作答和接着跟学时保留本题的累计进度，不显示相邻题的勋章。 */}
            {questions.map(q => grades[q.zone].passed.length > 0 && q.groups.length > 0 && (!focusArea || q.grid && q.area === focusArea) &&
              <SquareMedal key={q.zone} area={q.area} total={q.groups.reduce((n, group) => n + group.length, 0)}
                earned={grades[q.zone].medal} count={grades[q.zone].passed.length} />)}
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
                  <HomeworkCamera />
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
              <div className="bk-next" ref={nextEl} style={{ left: `${BOOK_W / 2}px`, top: `${geo.current.height + NEXT_GAP}px` }}>
                <span className="k">{next!.k ?? '下一课'}</span><span className="t">{next!.title}</span>{icon('<path d="M9 5l7 7-7 7"></path>')}
              </div>
            ) : null}
            {learnedSheet ? <div className="bk-learned" style={{ top: `${learnedTop}px` }} aria-hidden="true"><span>学到这儿</span></div> : null}
          </div>
        </div>
        {english && phase === 'ready' && geo.current?.key === geoKey && paper.current && page?.kind === 'book' && <english.EnglishActivities key={geoKey}
          geo={geo.current} host={paper.current} fingerprint={page.notebook?.source} onOpen={() => camera.unpickHere(true)}
          onFocus={active => props.onSquareFocus?.(page.id, active)}/>}
        {/* 课本铺满屏宽,没有工具那一栏:「擦掉」贴着屏幕边、在「给老师看」下方,画了才出现 */}
        {proseAt && proseOpen && page && <ProseSheet key={proseQuery + '/' + proseAt.key} place={proseAt} open={proseOpen} onward={onward} store={proseStore} query={proseQuery} voice={voice}
          paused={!!squarePaused} onOpen={setProseOpen} onDesk={setPaperDesk} onClose={closeProse}
          onPosition={position => onProseProgress?.({ page: page.id, key: proseAt.key, prose: position,
            top: proseAt.top + proseAt.sy * proseAt.box[1], bottom: proseAt.top + proseAt.sy * proseAt.box[3] })}/>}
        {part && voice && !pad && lessonGuide ? <LessonGuide loadPaper={geo.current?.loadPaper} pending={!!pendingFollow} script={script} key={part.zone} zone={part.zone} start={part.start} voice={voice}
          peek={area && guidePeek(area.script, part.start)} onWrite={writeHere} attempts={attempts}
          records={{ ink: page?.kid.cells, save: (id, strokes) => onCell?.(id, strokes, null, true, true),
            image: area && { crop: geo.current?.base.get(area.page), sy: area.sy } }}
          past={learning?.past} onReview={reviewSquare}
          onChoose={paperPlace ? undefined : start => learnNumber(part.zone, undefined, start)}
          onNext={nextPageGuide}
          onProgress={squareProgress} onClose={closeLesson} />
        : pendingFollow ? null : part && voice && !pad ? <PageGuide script={script} key={part.key} zone={part.zone} start={part.start} voice={voice}
          past={learning?.past} onReview={reviewSquare} onNext={nextPageGuide}
          onProgress={squareProgress} onClose={closeLesson} />
        : follow && !pad ? <SquareLesson key={follow.squares.area.id} zone={follow.squares.area.id} start={follow.squares.parts[squareAt].start}
          script={script} voice={follow.voice} index={squareAt}
          onNext={i => setLearning({ key: follow.squares.keys[i] })}
          onReview={i => reviewSquare(i === undefined ? undefined : follow.squares.parts[i].start)}
          onProgress={squareProgress} onClose={closeLesson} />
        : notebook ? <>
          {original ? (hasInk || originalRestore || !!stripInk?.length) && <div className="bk-ink-tools bk-pencil-tools" data-writing={writing}
            role="group" aria-label="这页的笔迹">
            <PencilButton pencil={pencil}/>
            {originalRestore && <button type="button" aria-label="恢复本页笔迹"
              onClick={() => { if (!pen.current) edit(originalRestore, 'restore'); }}>恢复</button>}
            {!!stripInk?.length && <button type="button" onClick={wipe}>擦白纸</button>}
          </div> : !focusArea && (sheetInk || notebook.kid.erased?.target === String(paperN) || stripInk?.length) ?
            <div className="bk-ink-tools" data-writing={writing} role="group" aria-label="这页的笔迹">
              {editButtons(String(paperN), Boolean(sheetInk), '本页笔迹')}
              {!!stripInk?.length && <button type="button" onClick={wipe}>擦白纸</button>}
            </div> : null}
        </> : !canMark || !marks || phase !== 'ready' || readonly ? null : <button type="button" className="bk-wipe" onClick={wipe} aria-label="擦掉">{icon(WIPE)}<span>擦掉</span></button>}
        {phase === 'loading' && <div className="stage-wait">翻课本…</div>}
        {pad && writingZone && focusArea && paperCells ? <LessonPaper loadPaper={geo.current?.loadPaper} key={writingZone} ref={groupEl} voice={voice}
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
    </BookResources>
  );
});
