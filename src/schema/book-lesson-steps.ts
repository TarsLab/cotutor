/**
 * 数学课本跟学画面与揭晓位置。当前题稿和旧版回放共用同一套教具坐标与动作。
 * 舞台用同一帧的动作和图示画指尖。step 是本入口里的帧号，换一个小问就从零起。
 * 示范写法只留在跟做里，独立交卷另起白纸，开放题的示范只取一种做法。
 */
import { sumRevealed } from './book-math-place-sum.ts';
import { puzzleRevealed } from './book-math-division-puzzle.ts';
import { divisionRevealed } from './book-math-division.ts';
import { longProductRevealed } from './book-math-long-product.ts';
import { placeValueRevealed } from './book-math-place-value.ts';
import { integerLineRevealed } from './book-math-integer-line.ts';
import { batchScaleRevealed } from './book-math-batch-scale.ts';
import { latticeRevealed } from './book-math-lattice.ts';
import { decimalPuzzleRevealed } from './book-math-decimal-puzzle.ts';
import { productRevealed } from './book-math-product.ts';
import { mathDrawing, type MathPicture } from './book-math-lesson.ts';
import { exploreSteps, type ExplorePicture } from './book-explore-steps.ts';
import type { PagePart, SquarePhase } from './book-squares.ts';
import { cardLines, machineTerms, missingTerm } from './book-division.ts';
import { drag, multiplicationFact, num, product, quotient, swipe, tap, type Action, type Point } from './book-lesson-story.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import { legacyBook } from './book-legacy.ts';
import type { CakeMaterial } from './book-figure-material.ts';
import { missingFactor, type CakeDiagram, type IllustrationPlan } from './book-illustration.ts';
import { arithmeticLayoutSteps, type ArithmeticPicture } from './book-arithmetic-steps.ts';
import { wordLayoutSteps, wordReveal, type WordPicture } from './book-word-steps.ts';
import { trackLayoutSteps, trackReveal, type TrackPicture } from './book-track-steps.ts';
import { hasQuestionPair, connectionPlan, bookPlan, trackPlan, wordPlan, activityPlan, multiplesPlan, reasoningPlan, studyPlan, practicePlan } from './book-activity.ts';
import { distanceLayoutSteps, distanceReveal, type DistancePicture } from './book-distance-steps.ts';
import { campusLayoutSteps, campusReveal, type CampusPicture } from './book-campus-steps.ts';
import { sortingLayoutSteps, sortingReveal, type SortingPicture } from './book-sorting-steps.ts';
import { timesLessonLayoutSteps, type TimesLessonPicture } from './book-times-lesson.ts';
import { sharingLessonLayoutSteps, type SharingLessonPicture } from './book-sharing-lesson.ts';
import { relationLayoutSteps, type RelationPicture } from './book-relation-steps.ts';
import { practiceLayoutSteps, type PracticePicture } from './book-practice-steps.ts';
import { overview } from './book-study.ts';
import { studyLayoutSteps, type StudyPicture } from './book-study-steps.ts';
import { reviewPlan } from './book-review.ts';
import { connectionReveal, connectionLayoutSteps, type ConnectionPicture } from './book-connections-steps.ts';
import { reviewLayoutSteps, type ReviewPicture } from './book-review-steps.ts';
import { multiplesReveal, multiplesLayoutSteps, type MultiplesPicture } from './book-multiples-steps.ts';
import { reasoningReveal, reasoningLayoutSteps, type ReasoningPicture } from './book-reasoning-steps.ts';
import { basketReveal, baskets, distribute, type SharingPicture } from './book-sharing-steps.ts';
export { multiplicationFact } from './book-lesson-story.ts';

export type DivisionPicture =
  | { kind: 'array'; rows: number; cols: number; vertical: boolean; turn: boolean; item: 'square' | 'disc' | 'dot';
      lines: { prompt: string; answer: string; reveal: number; pick?: boolean }[] }
  | { kind: 'machine'; total: number; each: number; first: boolean }
  | { kind: 'formula'; a: number; b: number; fact: string; equations: string[] };
export type LessonPicture =
  | MathPicture
  | ExplorePicture
  | ConnectionPicture
  | ReviewPicture
  | StudyPicture
  | DistancePicture
  | CampusPicture
  | SortingPicture
  | TimesLessonPicture
  | SharingLessonPicture
  | RelationPicture
  | PracticePicture
  | ArithmeticPicture
  | TrackPicture
  | WordPicture
  | DivisionPicture
  | SharingPicture
  | MultiplesPicture
  | ReasoningPicture
  | { kind: 'share'; item: 'apple' | 'brush' | 'dot'; each: number; groups: number; by: 'pack' | 'round' }
  | { kind: 'berries'; groups: number; each: number }
  | { kind: 'columns'; each: number; groups: number }
  | { kind: 'week'; weeks: number; columns: string[]; days: number }
  | { kind: 'lotus'; index: number; factor: number; leaves: number[]; flowers: number[] }
  | { kind: 'cards'; example: [number, number] }
  | { kind: 'petals'; factor: number; center: number; factors: number[] }
  | { kind: 'objects'; item: 'fish' | 'wall' | 'dots'; groups: number; each: number; unit: string }
  | ({ kind: 'objects'; item: 'cake'; material: CakeMaterial } & CakeDiagram);

export interface LessonFrame {
  step: number;
  phase: SquarePhase;
  speech: string;
  ms: number;
  summary: string;
  title: string;
  picture: LessonPicture;
  caption: string;
  action?: Action;
  demo?: string[];
  // 按手指经过的顺序念，和整句配音共用当前小问的声音队列。
  counts?: string[];
}

// 教具坐标系为 800 × 340。动作的起点和终点也供舞台摆放图形，用同一条线算手势进度。
export const lotusX = (i: number) => 88 + 156 * i;
export const columnX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 74;
export const columnY = (i: number, each: number) => 148 + (i - (each - 1) / 2) * 30;
export const weekY = (i: number) => 90 + 51 * i;
export function petalPoint(position: number, radius: number, count: number): Point {
  const angle = (position - .5) * 2 * Math.PI / count;
  return [400 + radius * Math.sin(angle), 164 - radius * Math.cos(angle)];
}
export const berryX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 120;
export const objectX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 112;
export const sourcePitch = (total: number) => Math.min(68, 700 / total);
export const sourceX = (i: number, total: number) => 400 + (i - (total - 1) / 2) * sourcePitch(total);
export const trayPitch = (each: number, groups: number) => Math.min(62, (720 / groups - 14) / each - 5);
export const trayX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * (720 / groups);

function share(item: 'apple' | 'brush' | 'dot', by: 'pack' | 'round', total: number, groups: number) {
  const apple = item === 'apple', pack = by === 'pack', each = total / groups;
  const plan = layout({ kind: 'share', item, each, groups, by });
  const turns = pack ? groups : each, batch = pack ? each : groups;
  for (let i = 0; i < turns; i++) {
    // 给小熊分一轮时，指尖跟着其中一个苹果落到它所在的盘子，避开盘子的接缝。
    const bear = apple && !pack ? Math.floor(i * groups / each) : undefined;
    const from: Point = [sourceX(i * batch + (bear ?? (batch - 1) / 2), total), 72];
    const to: Point = [bear !== undefined ? trayX(bear, groups) + (i - (each - 1) / 2) * trayPitch(each, groups) : pack ? trayX(i, groups) : 400, 228];
    plan.add('move', drag(from, to));
  }
  plan.show(2);
  return plan;
}

function berries(groups: number, each: number) {
  const plan = layout({ kind: 'berries', groups, each });
  plan.add('count', tap(berryX(0, groups), 150));
  const second = berryX(1, groups);
  plan.add('group', groups === 2 ? tap(second, 150) : swipe([second, 150], [berryX(groups - 1, groups), 150]));
  plan.show(2);
  return plan;
}

function columns(each: number, groups: number) {
  const plan = layout({ kind: 'columns', each, groups });
  const first = columnX(0, groups);
  plan.add('count', each === 1 ? tap(first, columnY(0, each)) : swipe([first, columnY(0, each)], [first, columnY(each - 1, each)]));
  plan.add('group', groups === 1 ? tap(first, 148) : swipe([first, 148], [columnX(groups - 1, groups), 148]));
  plan.add('result');
  plan.show();
  return plan;
}

function calendar(weeks: number, { columns, days }: { columns: string[]; days: number }) {
  const plan = layout({ kind: 'week', weeks, columns, days });
  for (let i = 0; i < weeks; i++) {
    plan.add('swipe', swipe([175, weekY(i)], [625, weekY(i)]));
  }
  plan.show(2);
  return plan;
}

function lotus({ factor, leaves, flowers }: Extract<IllustrationPlan, { task: 'links' }>, index: number) {
  const value = leaves[index] * factor;
  const plan = layout({ kind: 'lotus', index, factor, leaves, flowers });
  plan.add('fact', tap(lotusX(index), 265));
  plan.add('result', drag([lotusX(index), 225], [lotusX(flowers.indexOf(value)), 102]));
  plan.show();
  return plan;
}

function cards(example: [number, number]) {
  const plan = layout({ kind: 'cards', example });
  plan.add('turn', tap(295, 158));
  plan.add('turn', tap(505, 158));
  plan.add('result');
  plan.show(2);
  return plan;
}

function petals(position: number, center: number, factors: number[]) {
  const plan = layout({ kind: 'petals', factor: factors[position - 1], center, factors });
  plan.add('fact', tap(400, 184));
  plan.add('swipe', swipe([400, 164], petalPoint(position, 133, factors.length)));
  plan.show();
  return plan;
}

function objects(picture: Extract<LessonPicture, { kind: 'objects' }>) {
  const { item, groups } = picture;
  const plan = layout(picture);
  const first = objectX(0, groups);
  plan.add('count', tap(first, 156));
  plan.add('group', swipe([first, 156], [objectX(groups - 1, groups), 156]));
  plan.add('multiply');
  plan.show(item === 'cake' ? 2 : 1);
  return plan;
}

// 方格、圆片和算式都先找一组，再沿垂直方向数有几组。换方向时整幅图留在原位。
type ArrayPicture = Extract<DivisionPicture, { kind: 'array' }>;
export function arrayLayout(rows: number, cols: number) {
  // 只有两列时，滑动只跨一个间距，尽量用足高度让起点和箭尖分开。
  const pitch = Math.min(54, 346 / cols, (cols === 2 ? 280 : 266) / rows);
  const x = (col: number) => 211 + (col - (cols - 1) / 2) * pitch;
  const y = (row: number) => 151 + (row - (rows - 1) / 2) * pitch;
  return { x, y, pitch };
}
const missing = (each: number, total: number) => each + ' × □ = ' + total;
const question = (answer: string, reveal = 2, prompt = answer.replace(/\d+$/, '□')) => ({ prompt, answer, reveal });
const pick = (answer: string, reveal: number) => ({ ...question(answer, reveal), pick: true });
export const arraySlot = (row: number, rows = 3): Point => [690, rows === 1 ? 201 : 167 + (row - (rows - 1) / 2) * 85];

function arraySteps(picture: ArrayPicture) {
  const plan = layout(picture);
  const { rows, cols } = picture, { x, y } = arrayLayout(rows, cols);
  function group(vertical: boolean) {
    plan.add('count', swipe([x(0), y(0)], vertical ? [x(0), y(rows - 1)] : [x(cols - 1), y(0)]));
    const center = vertical ? y((rows - 1) / 2) : x((cols - 1) / 2);
    plan.add('group', vertical
      ? swipe([x(0), center], [x(cols - 1), center])
      : swipe([center, y(0)], [center, y(rows - 1)]));
  }
  return { ...plan, group };
}

function turnArray(rows: number, cols: number, index: number) {
  const total = rows * cols, first = rows > cols, a = Math.max(rows, cols), b = Math.min(rows, cols);
  const multiply = product(b, a), one = quotient(total, a), two = quotient(total, b);
  const turn = index !== 2, vertical = turn ? first : !first;
  const plan = arraySteps({
    kind: 'array', rows, cols, vertical, item: 'square', turn,
    lines: [question(multiply, turn ? 2 : 0), question(one, turn ? 2 : 0), question(two, turn ? 5 : 2)],
  });
  if (turn) {
    plan.group(first);
    plan.add('result');
  }
  plan.group(!first);
  plan.add('result');
  plan.show(3);
  return plan;
}

function counters(rows: number, cols: number, index: number) {
  const vertical = index !== 1, each = vertical ? rows : cols, groups = vertical ? cols : rows;
  const plan = arraySteps({
    kind: 'array', item: 'disc', rows, cols, vertical, turn: false,
    lines: [question('每组 ' + each + ' 个', 1, '每组 □ 个'), question('一共 ' + groups + ' 组', 2, '一共 □ 组')],
  });
  plan.group(vertical);
  plan.show(2);
  return plan;
}

function relatedFacts(a: number, b: number, divisor: number, multiply: boolean, gap: boolean) {
  const total = a * b, groups = total / divisor;
  const productLine = question(product(a, b), 2, gap ? missing(a, total) : undefined);
  const division = question(quotient(total, divisor));
  const plan = arraySteps({
    kind: 'array', rows: a, cols: b, vertical: divisor === a, turn: false, item: 'dot',
    lines: multiply && !gap ? [productLine] : [
      question(product(divisor, groups), 2, missing(divisor, total)), division,
    ],
  });
  plan.group(divisor === a);
  plan.show();
  return plan;
}

/** 同一个数在乘法和除法的不同位置出现。跟着点阵求商时，先填口诀里的缺口，再写商。 */
function completeFact([total, each]: [number, number], gap: string) {
  const n = total / each, first = gap.startsWith('_'), equation = quotient(total, each);
  const a = first ? n : each, b = first ? each : n, fact = gap.replace('_', num(n));
  const plan = arraySteps({
    kind: 'array', rows: each, cols: n, vertical: true, item: 'dot', turn: false,
    lines: [question(product(a, b), 2, first ? '□ × ' + each + ' = ' + total : missing(each, total)),
      question(fact, 2, gap.replace('_', '（ ）')), pick(equation, 3)],
  });
  plan.group(true);
  plan.add('result', tap(...arraySlot(2)));
  plan.show(2);
  return plan;
}

function dotFacts(rows: number, cols: number) {
  const total = rows * cols, fact = multiplicationFact(rows, cols);
  const multiply = product(rows, cols), byEach = quotient(total, rows);
  const plan = arraySteps({
    kind: 'array', rows, cols, vertical: true, item: 'dot', turn: false,
    lines: [question(fact, 2, '乘法口诀'), pick(multiply, 3), pick(byEach, 4)],
  });
  plan.group(true);
  plan.add('result', tap(...arraySlot(1)));
  plan.add('result', tap(...arraySlot(2)));
  plan.add('result');
  plan.show(3);
  return plan;
}

// 一问可能连续写出好几格。按图上的实际揭晓顺序记下帮助，不能把还没出现的答案记为已看过。
export function revealedAnswers(part: PagePart, step: number): string[] | undefined {
  const relation = bookPlan(part.zone);
  if (relation?.layout === 'mathLesson') {
    const drawing = lessonDrawing(part.zone, part.start);
    if (drawing?.frames[step]?.demo) return part.cells;
    const { tool, blanks, form } = relation.parts[relation.starts.indexOf(part.start)];
    if (tool.kind === 'placeSum') return sumRevealed(tool, step, part.cells);
    if (tool.kind === 'divisionPuzzle' || tool.kind === 'productPuzzle') return puzzleRevealed(tool, step, part.cells);
    if (tool.kind === 'longDivision') return divisionRevealed(tool, step, part.cells);
    if (tool.kind === 'longProduct') return longProductRevealed(tool, step, part.cells);
    if (tool.kind === 'placeValue') return placeValueRevealed(tool, step, part.cells);
    if (tool.kind === 'integerLine') return integerLineRevealed(tool, step, part.cells);
    if (tool.kind === 'batchScale') return batchScaleRevealed(tool, step, part.cells);
    if (tool.kind === 'lattice') return latticeRevealed(tool, step, part.cells);
    if (tool.kind === 'decimalPuzzle') return decimalPuzzleRevealed(tool, step, part.cells);
    if (tool.kind === 'product') return productRevealed(tool, step, part.cells);
    if (tool.kind !== 'order') return [];
    if (form) {
      const shown = step - ((drawing?.frames.length ?? 1) - 1 - form.length);
      const n = form.slice(0, Math.max(0, shown)).join('').split('□').length - 1;
      return part.cells.slice(0, n);
    }
    const select = Number(blanks[0]?.kind === 'choice');
    const shown = step - ((drawing?.frames.length ?? 1) - 1 - (blanks.length - select));
    return part.cells.slice(0, select + Math.max(0, shown));
  }
  if (relation?.layout === 'explore') {
    const tool = relation.parts[relation.starts.indexOf(part.start)].tool;
    if (tool.kind === 'divide' && tool.mode === 'column') {
      const slots = relation.parts[relation.starts.indexOf(part.start)].slots;
      return part.cells.filter((_, i) => step >= (slots[i].role === 'quotient' ? 2 :
        ['product', 'tens', 'ones'].includes(slots[i].role ?? '') ? 3 : 4));
    }
    return step >= exploreSteps(tool).frames.length - 1 ? part.cells : [];
  }
  if (relation?.layout === 'lengthLesson') return distanceReveal(relation, relation.starts.indexOf(part.start), step);
  if (relation?.layout === 'campus') return campusReveal(relation, relation.starts.indexOf(part.start), step);
  if (relation?.layout === 'sorting') return sortingReveal(relation, relation.starts.indexOf(part.start), step);
  if (relation?.layout === 'timesLesson') {
    const i = relation.starts.indexOf(part.start);
    // 自选算式和购物问题只举例，孩子可以选另一组条件。
    if (relation.task === 'rides' && i === 3 || relation.task === 'split20' && i === 2 ||
        part.cells.length && hasQuestionPair(part.zone, part.cells[0])) return [];
    const frame = lessonDrawing(part.zone, part.start)?.frames[step];
    const shown = frame?.demo ? part.cells : [];
    // 第二问直接用了上一问的得数，只记提到的数，不能顺带把第一问的算式也记作看过。
    if (i === 1 && frame && relation.task === 'cars') return [...shown, relation.page + '.' + relation.groups[0][1]];
    if (i === 1 && frame?.demo && relation.task === 'cats') return [...shown, relation.page + '.' + relation.groups[0][3]];
    // 香蕉的乘法算式同时念出了下一问要填的口诀。
    if (i === 1 && frame?.demo && relation.task === 'bananas') return [...shown, relation.page + '.' + relation.groups[1][0]];
    return shown;
  }
  if (relation?.layout === 'sharingLesson') {
    // 自选口诀和自由分点的示范只举一种可能，答卷仍由孩子自己决定。
    if (relation.task === 'stories' || relation.task === 'divideDots') return [];
    if (!lessonDrawing(part.zone, part.start)?.frames[step]?.demo) return [];
    // 数凳子的总数、分气球的每人份都在前一个演示里给出，只算下一问的第一格。
    if (part.start === relation.starts[0] && (relation.task === 'stools' || relation.task === 'balloons'))
      return [relation.page + '.' + relation.groups[0][0]];
    return part.cells;
  }
  if (relation?.layout === 'relations') {
    const i = relation.starts.indexOf(part.start);
    if (!lessonDrawing(part.zone, part.start)?.frames[step]?.demo) return [];
    const m = relation.model;
    if (m.kind === 'compare' && m.buy) {
      if (!i) return [];
      if (i === m.packs.length) return relation.groups.flat().map(id => relation.page + '.' + id);
    }
    // 补问题先辨认数量，再示范问句。自拟和仿写展示的是另一道例子。
    if (m.kind === 'ask' && i !== 3 && i !== 5 ||
        m.kind === 'rules' && i === relation.starts.length - 1 ||
        m.kind === 'shop' && part.cells.length && hasQuestionPair(part.zone, part.cells[0])) return [];
    return part.cells;
  }
  const connection = connectionPlan(part.zone);
  if (connection) return connectionReveal(connection, part, step);
  const practice = practicePlan(part.zone);
  if (practice) {
    if (!lessonDrawing(part.zone, part.start)?.frames[step]?.demo) return [];
    // 自编题、分类标准和住户都可以另选。方向和第一张车型统计表才有固定答案。
    if (practice.task === 'classify' || part.cells.length && hasQuestionPair(part.zone, part.cells[0])) return [];
    if (practice.task === 'homes') return part.cells.slice(1);
    if (practice.task === 'cars') {
      const counts = practice.groups[0].map(id => practice.page + '.' + id);
      // 核对总数时，算式列出了第一张表的每个数。
      if (part.start === practice.starts[counts.length + 1]) return counts;
      return part.cells.filter(id => counts.includes(id));
    }
    return part.cells;
  }
  if (reviewPlan(part.zone)) return lessonDrawing(part.zone, part.start)?.frames[step]?.demo ? part.cells : [];
  const study = studyPlan(part.zone);
  if (study) {
    if (!lessonDrawing(part.zone, part.start)?.frames[step]?.demo) return [];
    // 观察整表时才补出其余算式，十字的四个邻格留给后面横看和竖看的两问。
    if (study.task === 'divisionTable' && study.starts.indexOf(part.start) === overview(study.material)) {
      const later = new Set(study.fields.slice(overview(study.material) + 1).flat());
      return study.groups.flat().flatMap((id, i) => later.has(i) ? [] : [study.page + '.' + id]);
    }
    return part.cells;
  }
  const track = trackPlan(part.zone);
  if (track) return trackReveal(track, part, step);
  const word = wordPlan(part.zone);
  if (word) return wordReveal(word, part, step);
  const reasoning = reasoningPlan(part.zone);
  if (reasoning) return reasoningReveal(reasoning, part, step);
  const multiples = multiplesPlan(part.zone);
  if (multiples) return multiplesReveal(multiples, part, step);
  const plan = activityPlan(part.zone);
  if (!plan || plan.layout === 'share') return;
  if (plan.layout === 'baskets') return part.cells.filter((_, i) => step >= basketReveal(part.cells.length > 1, i === 1));
  const drawing = lessonDrawing(part.zone, part.start, plan);
  const picture = drawing?.frames[step] && drawing.picture;
  if (picture?.kind !== 'array') return [];
  if (plan.layout === 'dotFacts') {
    return plan.groups[0].flatMap((id, i) => step >= picture.lines[i].reveal ? [plan.page + '.' + id] : []);
  }
  // 求商的同一个数出现在两处，口诀先揭晓，商稍后填入。
  return part.cells.filter((_, i) => step >= picture.lines[i === 1 ? 1 : 2].reveal);
}

export const gateX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * Math.min(63, 352 / (groups - 1));
function machine({ total, each, first }: ReturnType<typeof machineTerms>[number]) {
  const groups = total / each;
  const plan = layout({ kind: 'machine', total, each, first });
  plan.add('move', drag([105, 165], [400, 165]));
  plan.add('group', swipe([gateX(0, groups), 165], [gateX(groups - 1, groups), 165]));
  plan.show();
  return plan;
}

export const triangle: [Point, Point, Point] = [[221, 72], [95, 249], [347, 249]];
function formulaCard(a: number, b: number) {
  const text = multiplicationFact(a, b);
  const equations = cardLines(a, b);
  const plan = layout({ kind: 'formula', a, b, fact: text, equations });
  const [top, left, right] = triangle;
  plan.add('fact', tap(221, 165));
  plan.add('multiply', drag(left, right));
  plan.add('group', drag(top, right));
  plan.add('group', drag(top, left));
  plan.show(equations.length);
  return plan;
}

// 仅旧包没有逐题跟学稿。未收录旧词的入口保持空白，不能用其他题的示范填补。
export function lessonFrames(zone: string, start: number, plan = bookPlan(zone)): LessonFrame[] {
  if (!plan) return [];
  const drawing = lessonDrawing(zone, start, plan);
  if (!drawing) return [];
  const words = legacyBook?.lesson(zone, plan, plan.starts.indexOf(start), drawing);
  return words ? legacyFrames(drawing, words) : [];
}

// 编稿时使用候选题面，播放时用经安装校验的公开索引。教具不读讲词，也不查询其他题的起点。
export function lessonDrawing(zone: string, start: number, plan = bookPlan(zone)): LessonLayout | undefined {
  if (!plan) return;
  const i = plan.starts.indexOf(start);
  if (i < 0) return;
  switch (plan.layout) {
    case 'mathLesson': return mathDrawing(plan.parts[i]);
    case 'explore': return exploreSteps(plan.parts[i].tool);
    case 'lengthLesson': return distanceLayoutSteps(plan, i);
    case 'campus': return campusLayoutSteps(plan, i);
    case 'sorting': return sortingLayoutSteps(plan, i);
    case 'timesLesson': return timesLessonLayoutSteps(plan, i);
    case 'sharingLesson': return sharingLessonLayoutSteps(plan, i);
    case 'relations': return relationLayoutSteps(plan, i);
    case 'practice': return practiceLayoutSteps(plan, i);
    case 'review': return reviewLayoutSteps(plan, i);
    case 'connections': return connectionLayoutSteps(plan, i);
    case 'study': return studyLayoutSteps(plan, i);
    case 'tracks': case 'lotus': return trackLayoutSteps(plan, i);
    case 'word': return wordLayoutSteps(plan, i);
    case 'reasoning': return reasoningLayoutSteps(plan, i);
    case 'multiples': return multiplesLayoutSteps(plan, i);
    case 'arithmetic': return arithmeticLayoutSteps(plan.expressions[i]);
    case 'share': return distribute(plan.item, plan.total, plan.parts[plan.fields[i][0]], i === 0);
    case 'baskets': return baskets(plan.rows, plan.cols, i);
    case 'quotient': return completeFact(plan.facts[i], plan.gaps[i]);
    case 'dotFacts': return dotFacts(plan.rows, plan.cols);
    case 'array': return turnArray(plan.rows, plan.cols, i);
    case 'meaning': return counters(plan.rows, plan.cols, i);
    case 'family': {
      const [a, b, divisor] = plan.facts[Math.floor(i / 3)];
      return relatedFacts(a, b, i % 3 === 0 ? a : i % 3 === 1 ? divisor : a * b / divisor, i % 3 === 0, false);
    }
    case 'missing': {
      const { total, each, gap } = missingTerm(plan.equations[i]);
      return relatedFacts(each, total / each, each, gap, gap);
    }
    case 'machine': return machine(machineTerms(plan)[i]);
    case 'game': return formulaCard(...plan.examples[i]);
    case 'illustration': return illustrationLayout(plan, i);
  }
}

function illustrationLayout(p: IllustrationPlan, i: number) {
  const field = p.fields[i][0];
  switch (p.task) {
    case 'apples': return share('apple', field ? 'pack' : 'round', p.total, field ? p.total / p.material.each : p.material.parts);
    case 'circles': return field ? share('dot', 'round', p.dotTotal, p.material.parts) : berries(p.berryGroups, p.material.each);
    case 'brushes': return share('brush', field ? 'round' : 'pack', p.total, field ? p.material.parts : p.total / p.material.each);
    case 'products': return columns(...p.facts[field]);
    case 'calendar': return calendar(p.weeks[field ? 1 : 0], p.material);
    case 'links': return lotus(p, field);
    case 'cards': return cards(p.example);
    case 'petals': return petals(field + 1, p.factor, p.material.factors);
    case 'objects': {
      const { icon, each, unit } = p.material.sets[i];
      return objects({ kind: 'objects', item: icon, each, unit, groups: p.counts[i] });
    }
    case 'cake': return objects({ kind: 'objects', item: 'cake', ...p.diagram, material: p.material });
    case 'missing': {
      const pair = missingFactor(p.equations[field]);
      if (pair) return columns(pair.each, pair.groups);
      return;
    }
  }
}
