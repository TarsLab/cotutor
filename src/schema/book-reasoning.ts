/**
 * 讲稿、书写和批改共用的作答顺序。独立练习可以换一个例子，可以在原书横线旁
 * 补一处答数，也可以另附整张答卷。这里只描述孩子要做什么，不保存标准答案。
 */
import { words, type Described } from './book-exercise-words.ts';
import { checkDemos, withMaterial, type TaskMaterial } from './book-exercise-material.ts';
import type { BookExplanation } from './book-explanation.ts';
import { multiplicationFact, product, quotient } from './book-lesson-story.ts';
import type { ZoneRegion } from './zones.ts';
import { sortingLayouts } from './book-sorting-tasks.ts';
import { sharingLayouts } from './book-sharing-tasks.ts';
import { relationLayout } from './book-relations.ts';
import { productRows } from './book-connections.ts';
import type { GuideActivity, LayoutActivity } from './book-activity-source.ts';

export const tasks = ['relay', 'pairs', 'fingers', 'intervals', 'pose', 'compare', 'price', 'patterns', 'transfer'] as const;
export type ReasoningTask = typeof tasks[number];
export type ResponseKind = 'digits' | 'unit' | 'equation' | 'question' | 'finger';
type Source = Extract<GuideActivity, { layout: 'reasoning' }>;
export type Poster = Described<NonNullable<Source['poster']>>;
export type Relay = NonNullable<Source['relay']>;
export type Fingers = NonNullable<Source['fingers']>;

// 两问共用同一批物品。第二问换排法，原题、教具和批改都由给出的行列换算。
export function posterConditions({ rows, cols, newRows, words }: Poster) {
  const { item, action, units: [unit], rows: [row] } = words;
  return [
    '要' + action + '一些' + item + '，如果每' + row + action + ' ' + cols + ' ' + unit + '，可以' + action + ' ' + rows + ' ' + row + '。',
    '要' + action + ' ' + rows * cols + ' ' + unit + item + '，如果' + action + ' ' + newRows + ' ' + row + '，',
  ];
}
// 两步题的卷首、答句和教具使用同一组名词。答卷只预印已知条件。
export function reasoningWork(plan: TaskMaterial<'compare' | 'price' | 'transfer'>) {
  if (plan.task === 'compare') {
    const { students, each, more, words: { teams, item, unit, action } } = plan.material;
    const [first, second] = teams, subject = unit + item;
    return {
      stem: first + '有 ' + students + ' 名同学，每人' + action + '了 ' + each + ' ' + subject + '，' +
        first + action + '了多少' + subject + '？' + second + '比' + first + '多' + action + '了 ' + more + ' ' +
        subject + '，' + second + action + '了多少' + subject + '？',
      answers: teams.map(team => ({ label: team + action + '了', unit })),
    };
  }
  if (plan.task === 'transfer') {
    const { seats, cabins, perCar, words: { from, cabin, cabinUnit, to, vehicleUnit, passengers, unit } } = plan.material;
    return {
      stem: from + '每' + cabinUnit + cabin + '可坐 ' + seats + ' ' + unit + '，正好坐满 ' + cabins + ' ' + cabinUnit + cabin +
        '。' + to + ' ' + perCar + ' ' + unit + '一' + vehicleUnit + '。这群' + passengers + '一共有多少' + unit +
        '？要坐几' + vehicleUnit + to + '？',
      answers: [{ label: '一共有', unit }, { label: '要坐', unit: vehicleUnit + to }],
    };
  }
  return { stem: '', answers: [{ label: '一共需要', unit: plan.material.words.unit }] };
}

export const factStart = (a: number, b: number) => multiplicationFact(a, b).slice(0, 2);

// 独立练习必须换题。跟学稿只核对示范板书，不从其中推测孩子要接的口诀或弯下的手指。
export function publicReasoning(a: Source, script: BookExplanation) {
  const { relay, fingers, poster } = a;
  if ((a.task === 'relay') !== !!relay || (a.task === 'fingers') !== !!fingers || (a.task === 'pose') !== !!poster) return;
  if (a.material && (relay || fingers || poster)) return;
  const compact = (s: string) => s.normalize('NFKC').replace(/\s/g, '');
  const demos = (rows: string[][]) => checkDemos(script, rows);
  if (a.task === 'relay') {
    if (!relay) return;
    const { rows, factor, targets } = relay;
    const values = [rows - 1, rows, ...targets];
    if (new Set(values).size !== values.length || values.some(n => n > factor || n * factor < 10) ||
        !demos([rows - 1, rows].map(n => [multiplicationFact(n, factor), product(n, factor)]))) return;
    return { ...a, task: a.task, relay };
  }
  if (a.task === 'fingers') {
    if (!fingers) return;
    const { examples, target } = fingers;
    if (examples.slice(0, 3).some(n => n === 9) || new Set([...examples, target]).size !== 5 ||
        !demos([...examples.slice(0, 2).map(n => [multiplicationFact(n, 9), product(n, 9)]),
          examples.slice(2).map(n => product(n, 9))])) return;
    return { ...a, task: a.task, fingers };
  }
  if (a.task === 'pose') {
    if (!poster?.words || !words.pose.safeParse(poster.words).success) return;
    const { rows, cols, newRows } = poster;
    const total = rows * cols, each = total / newRows;
    if (Math.min(rows, cols, newRows, each) < 2 || rows === newRows || !Number.isInteger(each) || each > 9) return;
    const unit = poster.words.units[0];
    const lines = [product(cols, rows), quotient(total, newRows)].map(s => s + '（' + unit + '）');
    const board = script.methods[0].steps.flatMap(s => s.paper ?? []);
    if (board.length !== 2 || board.some((s, i) => compact(s) !== compact(lines[i]))) return;
    if (!checkDemos(script, lines.map((s, i) => [s, { numbers: [i ? each : total], terms: [unit] }]))) return;
    return { ...a, task: a.task, poster: { ...poster, words: poster.words } };
  }
  const plan = withMaterial(a, a.task);
  if (!plan) return;
  const { material: m, task } = plan;
  switch (task) {
    case 'pairs': {
      const lines = m.factors.map(n => product(n, m.factor));
      if (!demos(lines.map((s, i) => i % 2 ? [lines[i - 1], s] : [s]))) return;
      break;
    }
    case 'intervals':
      if (!demos([[product(m.gap, m.trees - 1) + '（' + m.words.unit + '）']])) return;
      break;
    case 'patterns':
      if (!demos(m.sides.map(n => [product(n, n), (n - 1) ** 2 + '+' + (2 * n - 1) + '=' + n * n]))) return;
      break;
    case 'price': {
      const { cups, price } = m, total = cups * price;
      if (!checkDemos(script, [[price + '×' + (cups - 1) + '+' + price + '=' + total + '（' + m.words.unit + '）',
        { numbers: [total], terms: [m.words.unit] }]])) return;
      break;
    }
    case 'compare': case 'transfer': {
      const compare = task === 'compare';
      const first = compare ? m.each * m.students : m.seats * m.cabins;
      const unit = m.words.unit, lastUnit = compare ? unit : m.words.vehicleUnit;
      const eq = (compare ? product(m.each, m.students) : product(m.seats, m.cabins)) + '（' + unit + '）';
      const last = compare ? first + m.more : first / m.perCar;
      const next = (compare ? first + '+' + m.more + '=' + last : quotient(first, m.perCar)) + '（' + lastUnit + '）';
      const firstRow = [eq, { numbers: [first], terms: [unit] }];
      const secondRow = [eq, next, { numbers: [first, last], terms: [unit, lastUnit] }];
      if (!checkDemos(script, compare ? [firstRow, secondRow] : [firstRow, firstRow, secondRow, secondRow])) return;
      break;
    }
  }
  return plan;
}

type Assignment = {
  groups: number; row: ResponseKind[]; starts: number;
  paper: 'extra' | 'printed' | 'mixed'; whole: boolean;
};
const twoSteps: Assignment = {
  groups: 1, row: ['equation', 'equation', 'digits', 'digits'], starts: 2, paper: 'extra', whole: true,
};
export const assignments: Record<ReasoningTask, Assignment> = {
  relay: { groups: 2, row: ['digits'], starts: 2, paper: 'extra', whole: false },
  pairs: { groups: 1, row: Array(8).fill('digits'), starts: 8, paper: 'printed', whole: false },
  fingers: { groups: 1, row: ['finger', 'digits'], starts: 3, paper: 'extra', whole: true },
  intervals: { groups: 1, row: ['digits', 'digits', 'digits', 'unit'], starts: 1, paper: 'printed', whole: true },
  pose: { groups: 2, row: ['question', 'digits'], starts: 2, paper: 'mixed', whole: true },
  compare: twoSteps,
  price: { groups: 1, row: ['equation', 'digits'], starts: 1, paper: 'extra', whole: true },
  patterns: { groups: 7, row: ['equation', 'equation'], starts: 7, paper: 'extra', whole: true },
  transfer: { ...twoSteps, starts: 4 },
};

// 只有配了“打勾或留空”单选的原框才是数学答格。自评、观察记录和没编讲稿的框仍可自由画。
export function printedTick(plan: LayoutActivity | undefined, id: string) {
  if (plan?.layout !== 'mathLesson' || !plan.printed.includes(id)) return false;
  const slot = plan.groups.flat().indexOf(id);
  return slot >= 0 && plan.parts.some((part, i) => {
    const field = part.blanks[plan.fields[i]?.indexOf(slot)];
    return field?.kind === 'choice' && field.onPage && !field.many && field.choices.length === 2 &&
      !!field.unmarked && field.choices.includes(field.unmarked);
  });
}

// 编者量出的算式横线没有印刷格型。孩子端已去掉量图来源，和课本画布一样按空格定位。
export function answerRegion(r: ZoneRegion, kid = false, plan?: LayoutActivity) {
  if (r.kind === 'tick') return printedTick(plan, r.id);
  return r.kind === 'write' && (r.cell === 'blank' || r.cell === 'table' ||
    (!r.cell && !r.tian && (kid || r.src === 'measured')));
}

// 逐问教具和分到子表格的自评记录按整棵题区找格子，制包与孩子端用同一范围。
export function nestedCells(p:LayoutActivity) {
  return p.layout==='mathLesson' || p.layout==='relations' && p.model.kind==='reflection' && !!p.notes;
}

/** 实测长度和自己观察的景物只在书上记。对照题区要算上这些格，启用交卷和分配评分凭据时要排除。 */
export function pageCellNames(p: LayoutActivity) {
  const ids = printedCells(p);
  return 'notes' in p && p.notes ? ids.concat(p.notes) : ids;
}

/** 混合作答的第一格印在书上，答数只留在答卷。附卷不在书上额外叠放热区。 */
export function printedCells(p: LayoutActivity) {
  if (p.layout === 'mathLesson') return p.printed;
  if (p.extra) return [];
  if (p.layout === 'explore') {
    const slots = p.parts.flatMap(part => part.slots);
    return p.groups.flat().filter((_, i) => !slots[i]?.extra);
  }
  if (p.layout === 'sorting') {
    const ids = p.groups.flat();
    return sortingLayouts[p.task].printed.map(i => ids[i]);
  }
  if (p.layout === 'sharingLesson') {
    const { list, printed } = sharingLayouts[p.task];
    return list ? p.groups.flat() : p.groups.flat().slice(0, printed);
  }
  if (p.layout === 'relations') {
    const ids = p.groups.flat();
    return relationLayout(p.model, p).printed.map(i => ids[i]);
  }
  if (p.layout === 'practice' && p.task === 'homes') return p.groups[0];
  if (p.layout === 'practice' && p.task === 'matchFacts') return p.groups.map(g => g[0]);
  if (p.layout === 'connections') return p.groups.slice(0, productRows).flat();
  return p.layout === 'reasoning' && assignments[p.task].paper === 'mixed' ? p.groups.map(g => g[0]) : p.groups.flat();
}
