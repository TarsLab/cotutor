/**
 * 单元专用答卷。只有使用独立布局的题才读原图、应用题与动手题的画法和交卷提示。
 * 作答、订正和交卷由公共面板管理，各行共用同一支笔及一份滚动位置。
 */
import type { BookInk } from '../../schema/index.ts';
import { lessonExtras } from '../../schema/book-squares.ts';
import type { Grade } from './book-square-grade.ts';
import type { usePaperDesk } from './book-paper-desk.ts';
import type { usePaperPen } from './paper-pen.ts';
import type { PaperImage } from './lesson-paper-tools.tsx';
import { divisionPlan } from '../../schema/book-division.ts';
import { reviewPlan } from '../../schema/book-review.ts';
import { OperationPaper } from './book-operation-paper.tsx';
import { SharingPaper } from './book-sharing-paper.tsx';
import { DistancePaper } from './book-distance-paper.tsx';
import { CampusPaper } from './book-campus-paper.tsx';
import { SortingPaper } from './book-sorting-paper.tsx';
import { operationFor, distanceMove, campusMove, isSortingMark, sortingMove, timesMove } from '../../schema/book-operations.ts';
import { TimesPaper, timesPicture } from './book-times-paper.tsx';
import { TimesChoice } from './book-times-choice.tsx';
import { SharingChoice } from './book-sharing-choice.tsx';
import { RelationPaper } from './book-relation-paper.tsx';
import { tableHeaders } from '../../schema/book-practice-tables.ts';
import { PracticePaper } from './book-practice-paper.tsx';
import { ProductPaper } from './book-product-paper.tsx';
import { StudyPaper } from './book-study-paper.tsx';
import { TrackPaper } from './book-track-paper.tsx';
import { activityPlan, sharingOperation, hasQuestionPair, trackPlan, wordPlan, bookPlan, multiplesPlan, reasoningPlan } from '../../schema/book-activity.ts';
import { AnswerSheet, onSheet, ReasoningTask } from './book-reasoning-paper.tsx';
import { MultiplesPaper } from './book-multiples-paper.tsx';
import { ActivityPaper } from './book-activity-paper.tsx';
import { DivisionPaper } from './book-division-paper.tsx';
import { IllustrationStem, PageExercises } from './book-page-pad.tsx';

type Ink = BookInk['ink'];
interface Body {
  input: ReturnType<typeof usePaperPen>; desk: ReturnType<typeof usePaperDesk>;
  grade: Grade; image: PaperImage; active: string; correction?: string; pending: boolean; blocked: boolean; marks: string[];
  groupOf(id: string): number; at(id: string): Ink; edit(): void; select(id: string): void;
  change(id: string, strokes: Ink): void; storeMove(id: string, strokes: Ink): void;
  fieldAt(group: number, index: number): React.ReactNode; illustration(group: number): React.ReactNode;
  area(id: string, label: string, kind: 'work' | 'marks', w: number, h: number): React.ReactNode;
  oral: string; say(hint: string): React.ReactNode;
}

// 原始 PDF 中的题图，坐标为横纵方向各千分之一。
type Illustration = [string, number, number, number, number];
function picture(zone: string, group: number): Illustration | undefined {
  const spec = bookPlan(zone);
  if (spec?.layout === 'illustration') {
    // 花瓣格、连线端点和数列追问另取题图，不在卷面再放一张可圈画的副本。
    if (spec.task === 'petals' || spec.task === 'links' || spec.task === 'jump') return;
    return spec.pictures?.[group] ?? undefined;
  }
  if (spec?.layout === 'lengthLesson') return 'pictures' in spec.material ? spec.material.pictures[group] : undefined;
  if (spec?.layout === 'campus') {
    if (spec.task === 'clues') return spec.material.items[group]?.picture;
    return 'pictures' in spec.material ? spec.material.pictures[group] : undefined;
  }
  if (spec?.layout === 'sorting') return !group && 'picture' in spec.material ? spec.material.picture : undefined;
  if (spec?.layout === 'timesLesson') return timesPicture(spec, group);
  if (spec?.layout === 'sharingLesson') return 'pictures' in spec.material ? spec.material.pictures[group] : undefined;
  if (spec?.layout === 'relations' && !group && 'picture' in spec.model) return spec.model.picture;
  if (spec?.layout === 'practice' && !group && 'picture' in spec.material) return spec.material.picture;
  const review = reviewPlan(zone);
  if (review?.material && !group && 'picture' in review.material) return review.material.picture;
  const reasoning = reasoningPlan(zone);
  if (reasoning?.task === 'intervals') return reasoning.material.picture;
  if (reasoning?.task === 'patterns') return reasoning.material.pictures[group];
  if (spec?.layout === 'multiples' || spec?.layout === 'array' || spec?.layout === 'meaning') return spec.picture;
}

export function unitPaper(zone: string, groups: string[][]) {
  const plan = divisionPlan(zone);
  const activity = activityPlan(zone), multiples = multiplesPlan(zone);
  const spec = bookPlan(zone), track = trackPlan(zone);
  const practice = spec?.layout === 'practice' ? spec : undefined;
  const relation = spec?.layout === 'relations' ? spec : undefined;
  const sharing = spec?.layout === 'sharingLesson' ? spec : undefined;
  const times = spec?.layout === 'timesLesson' ? spec : undefined;
  const distance = spec?.layout === 'lengthLesson' ? spec : undefined;
  const campus = spec?.layout === 'campus' ? spec : undefined;
  const sorting = spec?.layout === 'sorting' ? spec : undefined;
  const moveTask = timesMove(zone);
  const choice = sharingOperation(zone) ?? moveTask ?? sortingMove(zone) ?? campusMove(zone) ?? distanceMove(zone);
  const asking = relation?.model.kind === 'ask';
  const matching = practice?.task === 'matchFacts';
  const review = reviewPlan(zone), operation = operationFor(zone);
  const reasoning = reasoningPlan(zone), writtenTask = reasoning ?? wordPlan(zone) ?? review, sheet = onSheet(writtenTask);
  const fingers = reasoning?.task === 'fingers', pose = asking || hasQuestionPair(zone);
  const illustrated = spec?.layout === 'illustration' ? spec : undefined;
  const task = illustrated?.task;
  const cake = task === 'cake', links = task === 'links' || track?.layout === 'lotus';
  const card = illustrated?.task === 'cards' ? illustrated.card : undefined;
  const ids = groups.flat();
  const arithmetic = spec?.layout === 'arithmetic' ? new Map(ids.map((id, i) => [id, spec.expressions[i]])) : undefined;
  const grid = task === 'grid';
  const headers = practice?.task === 'classify' || practice?.task === 'cars' ? tableHeaders(practice).map(i => ids[i]) : [];
  const checking = (oral: string) => distance && choice ? (choice === 'line' || choice === 'tick' ? '我在看你选的刻度…'
      : choice === 'join' || choice === 'match' ? '我在看你的连线…' : '我在看你选的结果…')
      : campus?.task === 'plan' ? '我在看你标的地点和路线…' : sorting ? '我在看你分的结果…' : choice === 'check' ? '我在看你选的分法…' : choice === 'match' ? '我在看你连的线…'
      : moveTask === 'river' ? '我在看你走的路线…' : moveTask === 'triples' ? '我在看你圈的点…'
      : moveTask === 'houses' ? '我在看你连的线…'
      : operation?.kind === 'order' ? '我在看你排的算式…'
      : operation?.kind === 'partition' ? '我在看你分的图形…'
      : practice?.task === 'homes' ? '我在看你安排的' + practice.material.words.place + '和方向…'
      : practice?.task === 'cars' ? '我在看你的两张分类表…'
      : practice?.task === 'poultry' && pose ? '我在看你的问题和解答…'
      : matching ? '我在看你的连线和得数…' : practice?.task === 'factsLife' ? '我在看你的计算和生活题…'
      : asking ? '我在看你的问题…' : links ? '我在看你连的线…' : cake || pose ? '我在看你的问题和解答…' : oral ? '我在看你的口诀…'
      : fingers ? '我在看你的手势和答案…' : sheet ? '我在看你的算式和答句…' : '我在看你的答案…';
  const incomplete = (count: number) => operation?.kind === 'partition' ? '还有 ' + count + ' 个图形没分，可以先交。'
      : operation?.kind === 'order' ? '还有 ' + count + ' 张卡没放，可以先交。'
      : spec?.layout === 'connections' && count > 9 ? '还有空没填，可以先交写好的部分。'
      : matching ? '还有 ' + count + ' 处没完成，可以先交。'
      : links || choice === 'match' ? '还有 ' + count + ' 条线没连，可以先交。'
      : '还有 ' + count + ' 处没写，可以先交。';

  function body({ input, grade, active, correction, pending, blocked, marks, desk, groupOf, at, edit, select, change, storeMove,
    fieldAt, image, illustration, area, oral, say }: Body) {
    const { pencil } = input;
    const cakeAnswer = cake && grade.medal ? grade.openAnswers?.[ids[0]] : undefined;
    const blank = (text: string) => <span>{text}</span>;
    const gesture = { image, blocked, onSave: storeMove };
    const headings = illustrated?.headings;
    const question = (ids: string[], group: number) => {
      const field = (i: number) => fieldAt(group, i);
      const illustrate = () => illustration(group);
      return <div className="bk-paper-row" data-group={group} key={ids[0]}>
        <div className="bk-lesson-stem">
          {headings && headings.length > 1 && <div className="bk-row-heading">{headings[group]}</div>}
          {track ? <TrackPaper plan={track} field={fieldAt} {...gesture} blocked={pending} edit={edit}
            pencil={pencil} ids={groups.flat()} at={at}/>
            : writtenTask ? <ReasoningTask plan={writtenTask} ids={ids} group={group}
            openAnswer={grade.openAnswers?.[ids.at(-1)!]}
            disabled={pending} field={field} illustrate={illustrate} at={at} change={change}/>
            : multiples ? <MultiplesPaper plan={multiples} group={desk.zoom ? groupOf(desk.zoom) : -1} field={fieldAt} illustration={illustrate}/>
            : activity ? <ActivityPaper {...gesture} blocked={blocked || pencil.erasing} zone={zone} active={ids.indexOf(active)}
            plan={activity} field={field} illustration={illustrate} at={at}/>
            : plan ? <DivisionPaper plan={plan} field={field} illustration={illustrate}/> : illustrate()}
          {illustrated && <IllustrationStem {...gesture} plan={illustrated} ids={ids} group={group} field={field}
            input={input} marks={marks} layout={lessonExtras(zone, group)[2]} at={at} edit={edit} pending={pending}/>}
        </div>
        <div className="bk-lesson-answers">
          {illustrated && <PageExercises plan={illustrated} group={group} ids={ids} field={field}/>}
          {arithmetic && <div className="bk-lesson-facts bk-arithmetic" data-cols={ids.length}>{ids.map((id, i) =>
            <div key={id}>{blank(arithmetic.get(id)!.replace('-', '−') + ' =')}{field(i)}</div>)}</div>}
          {card && <div className="bk-lesson-card-answer">
            {!oral && <div className="bk-lesson-equation">{blank(card.join(' × ') + ' =')}{field(0)}</div>}
            {say(oral ? '说出口诀' : '或用键盘听写说出口诀')}
          </div>}
          {cake && <div className="bk-cake-question">
            {say('用键盘听写或写下你的问题')}
            {cakeAnswer?.value && <span className="bk-open-answer" data-paper-nav="">
              答：{cakeAnswer.value}<span className="bk-open-unit">{cakeAnswer.unit}</span>。
            </span>}
          </div>}
        </div>
      </div>;
    };
    const choiceProps = {
      groups, field: fieldAt, illustrate: illustration, ids, active, correction, disabled: pending, pencil,
      edit: () => { edit(); desk.close(); }, select, save: input.save, at,
    };
    return operation ? <OperationPaper operation={operation} ids={ids} active={active} select={select} correction={correction}
        blocked={pending} pencil={pencil} at={at} save={(id, strokes) => {
          if (pending) return;
          edit(); select(id); input.save(id, strokes);
        }}/>
        : distance ? <div className="bk-lesson-stem bk-relation-paper bk-distance-paper">
          <DistancePaper plan={distance} {...choiceProps}/>
        </div>
        : campus ? <div className="bk-lesson-stem bk-relation-paper bk-campus-paper">
          <CampusPaper plan={campus} {...choiceProps}/>
        </div>
        : sorting ? <div className="bk-lesson-stem bk-relation-paper bk-sorting-paper">
          <SortingPaper plan={sorting} {...choiceProps}/>
        </div>
        : times ? <div className="bk-lesson-stem bk-relation-paper bk-times-paper">
          {moveTask ? <TimesChoice plan={times} ids={ids} active={active} correction={correction}
            disabled={pending} pencil={pencil} edit={edit} select={select} save={input.save} at={at}/>
            : <TimesPaper plan={times} groups={groups} field={fieldAt} illustrate={illustration}
              disabled={pending} at={at} change={change} openAnswer={grade.openAnswers?.[ids.at(-1)!]}
              scratch={g => <div className="bk-times-scratch">{area(lessonExtras(zone, g)[1], '画圆', 'marks', 1000, 280)}</div>}/>}
        </div>
        : sharing ? <div className="bk-lesson-stem bk-relation-paper bk-division-work">
          {choice ? <SharingChoice plan={sharing} ids={ids} active={active} correction={correction}
            disabled={pending} pencil={pencil} edit={edit} select={select} save={input.save} at={at}/>
            : <SharingPaper plan={sharing} field={fieldAt} illustrate={illustration}/>}
        </div>
        : relation ? <div className="bk-lesson-stem bk-relation-paper">
          <RelationPaper plan={relation} groups={groups} field={fieldAt} illustrate={() => illustration(0)}
            disabled={pending} at={at} change={change} openAnswer={grade.openAnswers?.[ids.at(-1)!]}/>
        </div>
        : practice ? <div className="bk-lesson-stem">
          <PracticePaper plan={practice} groups={groups} ids={ids} field={fieldAt} illustrate={() => illustration(0)}
            {...gesture} blocked={pending} pencil={pencil} edit={() => { edit(); desk.close(); }} at={at} change={change}
            openAnswer={grade.openAnswers?.[ids.at(-1)!]} correction={correction}/>
        </div>
        : spec?.layout === 'connections' && spec.task === 'products' ? <ProductPaper material={spec.material} field={fieldAt}/>
        : spec?.layout === 'study' ? <StudyPaper plan={spec} field={fieldAt}/>
        : multiples || track || review ? question(groups[0], 0) : groups.map(question);
  }
  const extra = ({ at, input, correction }: Pick<Body, 'at' | 'input' | 'correction'>) =>
    sheet && writtenTask && <AnswerSheet plan={writtenTask} ids={ids} at={at} input={input} correction={correction}/>;
  return {
    body, extra, checking, incomplete, headers, choice, operation, fingers, pose, matching, cake, links, card, grid, sheet, task,
    name: reasoning?.task ?? review?.task ?? practice?.task ?? relation?.model.kind ?? sharing?.task ?? times?.task ?? sorting?.task ?? campus?.task ?? distance?.task,
    circles: times?.task === 'circles', onFirst: !!multiples,
    isMark: (id: string) => !!sorting && isSortingMark(zone, id),
    figure: (i: number) => activity && 'picture' in activity ? activity.picture : picture(zone, i),
  };
}
