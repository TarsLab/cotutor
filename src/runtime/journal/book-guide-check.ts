/**
 * 在制作、会员发布与安装切换前，按家庭服务的真实判题、配音和备课入口逐一核对。
 * 只依赖讲稿里的题区和示范，不需要读取家庭原件。其余教材沿用原讲稿的版本门槛。
 */
import { DRAWING_MIN_VERSION, DRAWING_PROGRAM_MIN_VERSION } from '../../schema/math-drawing.ts';
import { drawingKinds } from '../../memory/textbook-stage.ts';
import { STAGE_MIN_VERSION } from '../../schema/book-stage.ts';
import { legacyRelation } from '../../schema/book-relation-source.ts';
import { withBookActivities } from '../../memory/textbook-activities.ts';
import { bookPages } from '../../chalk/index.ts';
import { guideAudioObjects } from '../../memory/textbook-guide-audio.ts';
import { checkedActivityIndex, interactiveMath } from '../../memory/textbook-activity-index.ts';
import { GUIDE_MIN_VERSION, memberCompatible, zonesKidPage, type PackedZone, type Zone, type ZonePage, type ZonePack } from '../../schema/index.ts';
import { pageCues } from '../../schema/book-grid-voice.ts';
import { followFrames } from '../../schema/book-follow.ts';
import { MATH_2B_SOURCE, pageParts, SQUARES_SOURCE } from '../../schema/book-squares.ts';
import { squareContext } from '../context/book-teaching.ts';
import { squareRule, guideOnly } from './book-grade-rules.ts';

// 播放器要同时认识题型和跟学帧。语文的跟学与自己做从 0.6.5 起才认识。嵌套小问也能提高整包门槛。
export function checkGuideRelease({ content }: ZonePack, declaredMinimum?: string) {
  const math = interactiveMath(content);
  const dynamic = math && checkBookActivities(content).dynamic;
  const hasFollow = (q: PackedZone): boolean => !!(q.explanation?.follow || q.children?.some(hasFollow));
  const hasProse = (q: PackedZone): boolean => !!(q.prose || q.children?.some(hasProse));
  // 排序、填标点、填词和「查过」的印从 0.6.6 起才认识
  const hasNewTask = (q: PackedZone): boolean => {
    const t = q.prose?.task;
    return t?.kind === 'order' || t?.kind === 'write' && t.blanks.some(b => b.as) || t?.kind === 'oral' && t.seal === '查过' || !!q.children?.some(hasNewTask);
  };
  const hasIllustration = (q: PackedZone): boolean => q.teacher?.activity?.layout === 'illustration' || !!q.children?.some(hasIllustration);
  const hasParameters = (q: PackedZone): boolean => {
    const a = q.teacher?.activity;
    return !!(a && (a.layout === 'review' && (a.operation?.kind === 'order' ? a.operation.direction : a.operation?.boxes) ||
      a.layout === 'relations' && !legacyRelation.safeParse(a.model).success ||
      'material' in a && a.material || (a.layout === 'multiples' || a.layout === 'array' || a.layout === 'meaning') && a.picture ||
      a.layout === 'reasoning' && (a.relay || a.fingers || a.poster) ||
      a.layout === 'machine' && a.machines || a.layout === 'missing' && a.equations || a.layout === 'game' && a.examples)
      || q.children?.some(hasParameters));
  };
  const hasMathLesson = (q: PackedZone): boolean => q.teacher?.activity?.layout === 'mathLesson' ||
    q.teacher?.activity?.layout === 'explore' || !!q.children?.some(hasMathLesson);
  const hasProgram = (q: PackedZone): boolean => !!(q.teacher?.activity?.layout === 'explore' &&
    q.teacher.activity.parts.some(p => p.work?.program) || q.children?.some(hasProgram));
  const needsProjectOrPair = (q: PackedZone): boolean => !!(q.teacher?.activity?.layout === 'explore' &&
    q.teacher.activity.parts.some(p => p.work?.project || p.divisionPair) || q.children?.some(needsProjectOrPair));
  const audio = guideAudioObjects(content);
  const hasStage = (q: PackedZone): boolean => !!(q.explanation?.follow?.entries.some(e => e.stage) || q.children?.some(hasStage));
  const staged = content.pages.some(p => p.zones.some(hasStage));
  // 旧册可以整册没有编排。新册漏掉一个单元会错误地走旧画法，须在发布和安装前截住。
  const missing = (q: PackedZone): boolean => !!(q.teacher?.activity &&
    !q.explanation?.follow?.entries.every(e => e.stage) || q.children?.some(missing));
  if (staged && math && content.pages.some(p => p.zones.some(missing))) throw Error('数学讲稿缺少部分教具编排');
  let drawingVersion: number | undefined, missingDrawing = false;
  function scanDrawings(q: PackedZone) {
    if (q.explanation?.follow?.drawings && (!math || q.teacher?.activity?.layout !== 'mathLesson'))
      throw Error(q.id + ' 教具画法缺少逐问题面');
    const f = q.explanation?.follow;
    if (f?.drawings) {
      for (const drawing of Object.values(f.drawings)) {
        if (drawingVersion && drawingVersion !== drawing.v) throw Error('同一册混用了两版数学教具画法');
        drawingVersion = drawing.v;
      }
    } else if (f && drawingKinds(f).size) missingDrawing = true;
    q.children?.forEach(scanDrawings);
  }
  for (const page of content.pages) page.zones.forEach(scanDrawings);
  if (drawingVersion && missingDrawing) throw Error('数学讲稿缺少部分教具画法');
  const minimum = drawingVersion === 2 ? DRAWING_PROGRAM_MIN_VERSION : drawingVersion ? DRAWING_MIN_VERSION : staged ? STAGE_MIN_VERSION
    : content.pages.some(p => p.zones.some(needsProjectOrPair)) ? '0.6.9'
    : content.pages.some(p => p.zones.some(hasProgram)) ? '0.6.8'
    : audio.size || content.source.sha256 === MATH_2B_SOURCE ||
      math && (content.source.sha256 !== SQUARES_SOURCE || content.pages.some(p => p.zones.some(hasMathLesson))) ? '0.6.7'
    : content.pages.some(p => p.zones.some(hasNewTask)) ? '0.6.6' : content.pages.some(p => p.zones.some(hasProse)) ? '0.6.5' : dynamic || content.pages.some(p => p.zones.some(hasParameters)) ? '0.6.4' : content.pages.some(p => p.zones.some(hasIllustration)) ? '0.6.3'
    : math || content.pages.some(p => p.zones.some(hasFollow)) ? '0.6.2' : GUIDE_MIN_VERSION;
  if (declaredMinimum !== undefined && !memberCompatible(declaredMinimum, minimum))
    throw new Error('讲稿清单低估了所需的播放器版本');
  return minimum;
}

// 制作命令可传入舞台的入口装配函数。会员服务本身不引用界面，也不需要挂载舞台。
type PracticeZones = (page: ZonePage) => ReadonlySet<string>;
export function checkBookActivities(content: ZonePack['content'], practice?: PracticeZones) {
  const index = checkedActivityIndex(content);
  return withBookActivities(Object.fromEntries(index.rows), () => checkLessons(content, index, practice), content.source.sha256);
}

function checkLessons(content: ZonePack['content'], { rows, interactive, dynamic }: ReturnType<typeof checkedActivityIndex>, practice?: PracticeZones) {
  const lessons: string[] = [];
  const unpack = ({ label, say, children, ...q }: PackedZone): Zone =>
    ({ ...q, label: q.id, children: children?.map(unpack) });
  const covered = new Set<number>();
  let papers = 0, positions = 0;
  // 纸质目录单列的实践课（如四下的营养午餐）也能单独点开，页段在所属单元之外。
  for (const lesson of content.lessons) {
    if (lesson.parent && (!lesson.toc || content.lessons.some(l => l.title === lesson.parent &&
        l.pages[0] <= lesson.pages[0] && l.pages[1] >= lesson.pages[1]))) continue;
    const pages = bookPages(lesson.pages.join('-'));
    if (!pages.length) throw new Error(lesson.title + '：整课页数超出打开范围');
    const items = [...rows.values()].filter(q => pages.includes(q.page));
    lessons.push(lesson.title + '  ' + new Set(items.map(q => q.page)).size + '/' + pages.length + ' 页，' + items.length + ' 个互动条目');
    for (const n of pages) covered.add(n);
  }
  for (const page of content.pages) {
    const sheet = { page: page.page, zones: page.zones.map(unpack) };
    const kid = zonesKidPage(sheet), visible = practice?.(kid);
    const cells = new Set<string>();
    function check(q: Zone, shown: Zone) {
      q.children?.forEach((child, i) => check(child, shown.children![i]));
      if (!q.teacher?.activity) {
        if (content.revision >= 24 && q.explanation && interactive.has(sheet.page))
          throw new Error(q.id + '：互动页缺少教学入口');
        return;
      }
      if (shown.teacher) throw new Error(q.id + '：备课不能下发给孩子');
      if (visible && !visible.has(q.id)) throw new Error(q.id + '：孩子端缺少这道题的跟学入口');
      if (!covered.has(sheet.page)) throw new Error(q.id + '：没有整课入口');
      const rule = squareRule(sheet, q.id);
      if (rule) papers++;
      if (!rule && !guideOnly(sheet, q.id)) throw new Error(q.id + '：未通过交题规则');
      if (rule && (content.source.sha256 !== SQUARES_SOURCE || content.revision >= 19) && (!rule.feedback || rule.feedback.complete !== q.teacher.feedback?.complete ||
          rule.feedback.retry !== q.teacher.feedback.retry))
        throw new Error(q.id + '：批改时找不到对应的整题讲评和再试提醒');
      for (const id of rule?.answers.keys() ?? []) {
        if (cells.has(id)) throw new Error(q.id + '：同页多题使用同一个作答格 ' + id);
        cells.add(id);
      }
      for (const part of pageParts(q.id)) {
        const hit = q.explanation!.methods[0].steps[part.start].hit;
        const notes = q.teacher.teaching!.parts.find(p => p.hit === hit)!;
        if (!pageCues(q.id, part.start, q.explanation!.follow).length) throw new Error(part.key + '：缺少跟学配音');
        if (!part.cells.length) {
          const frame = followFrames(q.id, part.start, q.explanation!.follow)[0];
          const context = frame && squareContext({ base: '讲稿核对', key: part.key, revision: '0'.repeat(16),
            square: { cell: part.key, step: frame.step, phase: frame.phase } }, [sheet]);
          if (!context?.teacher.includes('本问「' + hit + '」重点：' + notes.focus) || context.cell)
            throw new Error(part.key + '：观察步骤缺少备课或误绑答格');
        }
        for (const cell of part.cells) {
          const context = squareContext({ base: '讲稿核对', key: part.key, revision: '0'.repeat(16),
            square: { cell, phase: 'write' } }, [sheet]);
          if (!rule?.answers.has(cell) || !context?.teacher.includes('本问「' + hit + '」重点：' + notes.focus))
            throw new Error(part.key + '：写到这一格时找不到对应的备课或批改 ' + cell);
        }
      }
    }
    sheet.zones.forEach((q, i) => check(q, kid.zones[i]));
    positions += cells.size;
  }
  return { rows, dynamic, lessons, pages: interactive.size, papers, positions, guides: rows.size - papers };
}
