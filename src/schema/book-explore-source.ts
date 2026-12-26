/**
 * 数学探究题逐问编稿。一个入口可以只观察，也可以在原格和附卷上完成同一问。
 * 书上的圈画、实测和自评留在原页。只有列入 slots 的固定任务才有核对凭据。
 */
import { z } from 'zod';
import { BookProgramSchema } from './book-program.ts';
import type { BookExplanation } from './book-explanation.ts';
import type { GuideActivity } from './book-activity-source.ts';
import { columnFacts, columnValue, validColumn } from './book-explore-column.ts';
import { rankFacts, validRank } from './book-explore-rank.ts';
import { abacusFacts } from './book-explore-abacus.ts';
import { axisFacts, validAxis } from './book-explore-axis.ts';
import { placeFacts, placeValue, readNumber, validPlace } from './book-explore-place.ts';
import { ratioFacts, ratioValue, validRatio } from './book-explore-ratio.ts';
import { clockFacts, clockValue } from './book-explore-clock.ts';
import { isBookCellName } from './regions.ts';
import { matchesDivisionPair, inequalityDigits, cycleFacts, cycleValue, divisionFillings, divisionResult, divisionValue } from './book-explore-math.ts';

const label = z.string().trim().min(1).max(24).regex(/^[^\r\n]+$/u);
const projectKey = z.string().regex(/^[a-z][a-z0-9]{0,13}$/);
const value = z.string().trim().min(1).max(40).regex(/^[^\r\n]+$/u);
const slot = z.strictObject({
  label, as: z.enum(['digits', 'character', 'unit', 'equation', 'fact']),
  extra: z.literal(true).optional(),
  /** 数列的步数或排序后的位置，从零开始编号。 */
  index: z.int().min(0).max(19).optional(),
  role: z.enum(['rank', 'hundreds', 'thousands', 'tenThousands', 'reading', 'term', 'stepCount', 'unitPart', 'tenPart', 'hundredPart', 'thousandPart',
    'total', 'divisor', 'quotient', 'remainder', 'product', 'tens', 'ones', 'more', 'capacity',
    'maximum', 'limit', 'cycle', 'division', 'times', 'plus', 'result', 'equation', 'compare',
    'unitSize', 'factor', 'operator', 'hour', 'minute', 'elapsedHours', 'elapsedMinutes', 'elapsedSeconds', 'hourMarks', 'ticksPerMark', 'ticks']).optional(),
});
const oneDigit = z.string().regex(/^[0-9_]$/u);
const twoDigits = z.string().regex(/^[0-9_]{1,2}$/u);
const pos = z.number().min(0).max(1000);
const counter = z.enum(['circle', 'triangle', 'stick', 'red', 'yellow', 'blue', 'green', 'square']);
const amount = z.int().min(1).max(9999);
const tool = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('divide'), total: z.int().min(1).max(99), by: z.int().min(2).max(9),
    printedQuotient: z.int().min(1).max(9).optional(),
    mode: z.enum(['pack', 'deal', 'column', 'limit']), item: z.enum(['stick', 'pencil', 'star', 'berry', 'dot', 'book', 'box', 'sweet', 'triangle',
      'cake', 'bread', 'rose', 'coin', 'chick', 'egg', 'apple', 'pear', 'peach']) }),
  z.strictObject({ kind: z.literal('column'), op: z.enum(['add', 'subtract']),
    left: z.int().min(0).max(10000), right: z.int().min(0).max(10000),
    unit: z.union([z.literal(10), z.literal(100), z.literal(1000)]).optional() }),
  z.strictObject({ kind: z.literal('rank'), mode: z.enum(['compare', 'ascending', 'descending']),
    numbers: z.array(z.int().min(0).max(10000)).min(2).max(6) }),
  z.strictObject({ kind: z.literal('abacus'), mode: z.enum(['read', 'build']), amount: z.int().min(0).max(10000),
    offset: z.int().min(0).max(8) }),
  z.strictObject({ kind: z.literal('axis'), mode: z.enum(['unit', 'mark', 'near']),
    left: z.int().min(0).max(9999), right: z.int().min(1).max(10000), value: z.int().min(0).max(10000).optional() }),
  z.strictObject({ kind: z.literal('place'), mode: z.enum(['read', 'build', 'count', 'exchange']),
    limit: z.strictObject({ rods: z.int().min(2).max(4), beads: z.int().min(1).max(36),
      seek: z.enum(['largest', 'smallest']) }).optional(),
    from: z.int().min(0).max(10000), by: z.union([z.literal(1), z.literal(10), z.literal(100), z.literal(1000),
      z.literal(-1), z.literal(-10), z.literal(-100), z.literal(-1000)]).optional(),
    times: z.int().min(1).max(20).optional() }),
  z.strictObject({ kind: z.literal('clock'), mode: z.enum(['read', 'parts', 'ticks', 'hour', 'minute', 'second', 'span']),
    hour: z.int().min(1).max(12), minute: z.int().min(0).max(59), second: z.int().min(0).max(59).optional(),
    minutes: z.int().min(1).max(720).optional() }),
  // known 按列式顺序给两个量。求一份给总量和份数，求几倍给总量和一份。
  z.strictObject({ kind: z.literal('ratio'), ask: z.enum(['factor', 'one', 'total', 'difference']),
    known: z.tuple([amount, amount]), names: z.tuple([label.max(6), label.max(6)]), unit: label.max(3), firstUnit: label.max(3).optional(),
    dots: z.tuple([counter, counter]).optional(), extra: amount.optional() }),
  z.strictObject({ kind: z.literal('cycle'), ordinal: z.int().min(1).max(999),
    icon: z.enum(['flag', 'bead', 'light', 'flower', 'shape', 'track']),
    unit: z.enum(['面', '颗', '盏', '朵', '盆', '个', '列']).optional(),
    pattern: z.array(z.enum(['黄', '红', '蓝', '绿', '白', '星', '方', '圆', '三角', '1', '2', '3', '4'])).min(2).max(9) }),
  z.strictObject({ kind: z.literal('clues'), cards: z.array(label.max(12)).min(2).max(6) }),
]);

export const exploreMaterial = {
  parts: z.array(z.strictObject({
    /** 个人记录没有参考答案。估计时长时，按停之前不报已经过了几秒。 */
    work: z.strictObject({
      pages: z.array(z.string().trim().min(1).max(48)).min(1).max(12),
      /** 单元内共享的手写作品。owner 是一级目录的起始原页，改标题或换序不改变各张纸的键。 */
      project: z.strictObject({
        owner: z.int().positive().max(9999), id: projectKey, title: label.max(12),
        sheets: z.array(projectKey).min(1).max(12), open: projectKey,
      }).optional(),
      program: BookProgramSchema.optional(),
      play: z.enum(['cards', 'spinner']).optional(),
      seconds: z.union([z.literal(1), z.literal(30), z.literal(60)]).optional(),
      blind: z.literal(true).optional(),
      background: z.tuple([label, pos, pos, pos, pos]).optional(),
      /** 原区常包括边框和左右留白。centers 是左端圆心横坐标、右端圆心横坐标和共同纵坐标。 */
      paint: z.strictObject({ cell: z.string().refine(isBookCellName), count: z.int().min(2).max(36),
        centers: z.tuple([pos, pos, pos]) }).optional(),
    }).optional(),
    /** 一个方框试填一位数。有第二格时还要列举所有可填的数字。 */
    inequality: z.string().max(11).optional(),
    /** 横式给定商和余数。前两格是一对被除数、除数，keys 只保留一组示范。 */
    divisionPair: z.strictObject({ quotient: z.int().min(1).max(9999), remainder: z.int().min(0).max(9999) }).optional(),
    /** 竖式补数逐位留白。顺序为商、除数、被除数、积、余数。 */
    divisionBlanks: z.tuple([oneDigit, oneDigit, twoDigits, twoDigits, oneDigit]).optional(),
    /** 短句内每个下划线放一个答格，按原书先后读写。 */
    lines: z.array(z.string().min(1).max(65)).min(1).max(6).optional(),
    prompt: z.string().trim().min(1).max(110), tool, slots: z.array(slot).max(9),
    /** 只有同一行有多组相容写法时，擦改才会使全行待复核。 */
    joint: z.literal(true).optional(),
    /** 附卷需要用到原题的一幅图。框里不能含已印出的示范。 */
    crop: z.tuple([label, pos, pos, pos, pos]).optional(),
  })).min(1).max(64),
  /** 自评表一行一个入口，三朵花分别点亮。花在底页上可以是勾选或涂色区。 */
  flowers: z.literal(true).optional(),
  notes: z.array(z.string().refine(isBookCellName)).max(128).optional(),
  // 各行独立；一行的每种可行解必须整体相容。第一种用于核对原页示范。
  keys: z.array(z.array(z.array(value).min(1).max(9)).min(1).max(128)).max(64).optional(),
};

export type ExploreTool = z.infer<typeof tool>;
export type ExplorePart = z.infer<typeof exploreMaterial.parts>[number];
export type ExploreSource = Extract<GuideActivity, { layout: 'explore' }>;

export function exploreLayout(a: Pick<ExploreSource, 'parts'>) {
  const groups: number[] = [];
  let index = 0, printed = 0;
  const fields = a.parts.map(p => {
    if (p.slots.length) groups.push(p.slots.length);
    return p.slots.map(s => { if (!s.extra) printed++; return index++; });
  });
  return { fields, groups, printed };
}

// 会员页文件和公开题面仅保留入口。制作、导入及安装前的整题检查仍须持有完整资源。
export function exploreProblem(a: ExploreSource, script: BookExplanation, reference = false) {
  const notes = a.notes ?? [], ids = a.groups.flat();
  if (a.flowers && (ids.length || notes.length !== a.parts.length * 3)) return '自评每行三朵花，不能交卷';
  if (!script.nested || !script.follow || new Set(notes).size !== notes.length || notes.some(id => ids.includes(id)))
    return '探究题须按原树定位，记录格和交卷格分开';
  if ((a.keys?.length ?? 0) !== a.groups.length || a.parts.length !== a.fields.length)
    return '独立作答与核对依据没有一一对应';
  const painted = new Set<string>();
  let row = 0;
  for (const [i, p] of a.parts.entries()) {
    const { tool, slots, crop } = p;
    const background = p.work?.background, paint = p.work?.paint;
    if (background && (background[1] >= background[3] || background[2] >= background[4])) return '记录页底图范围无效';
    if (paint) {
      if (!notes.includes(paint.cell) || painted.has(paint.cell) || a.flowers || p.work?.pages.length !== 1)
        return '涂色条须独占一个原图记录区和一张纸';
      painted.add(paint.cell);
    }
    if (p.work?.project) {
      const { sheets, open } = p.work.project;
      if (sheets.length !== p.work.pages.length || new Set(sheets).size !== sheets.length || !sheets.includes(open))
        return '作品册的各页须有独立页名，入口须指向其中一页';
      if (p.work.program || p.work.play || p.work.seconds || paint || background || slots.length || a.flowers)
        return '共享作品只用手写白纸，不与交卷格、程序或计时混用';
    }
    if (p.work?.program) {
      const bundle = p.work.program.bundle, entry = script.follow.entries[i];
      if (!bundle && !reference || p.work.play || entry?.kind !== 'lesson' ||
        bundle && entry.frames.some(f => [f.speech, ...f.counts ?? []].some(s => !bundle.clips.some(c => c.text === s))))
        return '随题程序须独占记录纸，配齐本问跟学录音';
    }
    if ((p.work?.play || p.work?.program) && (p.work.pages.length !== 1 || p.work.seconds || paint || background || slots.length || a.flowers))
      return '两人活动须单独使用一张记录纸，不设答格';
    if (p.work?.blind && !p.work.seconds) return '估计时间须指定目标秒数';
    if (p.inequality !== undefined) {
      const answers = inequalityDigits(p.inequality);
      const expected = new Set(answers), all = answers.join('、');
      const supplied = a.keys?.[row] ?? [];
      if (tool.kind !== 'clues' || p.divisionBlanks || !answers.length || ![1, 2].includes(slots.length) ||
          slots[0].as !== 'digits' || slots.length === 2 && slots[1].as !== 'fact' ||
          supplied.length !== answers.length || supplied.some(([d, list]) => !expected.delete(d) || slots.length === 2 && list !== all))
        return '方框题须列全保持位数和大小关系的数字';
    }
    if (p.divisionPair) {
      const choices = a.keys?.[row];
      if (tool.kind !== 'clues' || p.inequality || p.divisionBlanks || slots.length !== 2 ||
          slots.some(s => s.as !== 'digits' || s.role) || !p.joint ||
          choices?.length !== 1 || !matchesDivisionPair(p.divisionPair, choices[0]))
        return '给定商和余数时须成对填写被除数、除数，并给出一组相符的示范';
    }
    if (p.divisionBlanks) {
      if (!slots.length || p.lines || tool.kind !== 'clues' || slots.some(s => s.as !== 'digits') ||
          p.divisionBlanks.join('').split('_').length - 1 !== slots.length)
        return '补竖式须按原题留出每个数字格';
      const expected = new Set(divisionFillings(p.divisionBlanks).map(v => v.join(',')));
      const supplied = a.keys?.[row] ?? [];
      if (!expected.size || supplied.length !== expected.size || supplied.some(v => !expected.delete(v.join(','))))
        return '补竖式须列全符合预印数字、商和余数条件的写法';
    }
    if (p.lines && p.lines.join('').split('_').length - 1 !== slots.length) return '答卷留白与答格数不符';
    if (crop && (crop[1] >= crop[3] || crop[2] >= crop[4])) return '原页插图范围无效';
    const follow = script.follow.entries[i];
    const last = follow?.kind === 'lesson' && follow.frames.at(-1);
    if (!last || last.demo?.length !== 1) return '每一问都须留一行板书或开放任务';
    if (tool.kind === 'column' && (!validColumn(tool) || columnFacts(tool).demo !== last.demo[0] || slots.some(s => !s.role)))
      return '加减法的数、单位、答格和示范须相符';
    if (tool.kind === 'rank' && (!validRank(tool) || rankFacts(tool).demo !== last.demo[0] ||
        slots.length > 0 && (tool.mode === 'compare' ? slots.length !== 1 || slots[0].role !== 'compare'
          : slots.length !== tool.numbers.length || slots.some((s, i) => s.role !== 'rank' || s.index !== i))))
      return '比较或排序的数字、方向、答格和示范须相符';
    if (tool.kind === 'abacus' && (abacusFacts(tool).demo !== last.demo[0] || slots.some(s => s.role !== 'result')))
      return '算盘上的数、数位答格和示范须相符';
    if (tool.kind === 'axis' && (!validAxis(tool) || axisFacts(tool).demo !== last.demo[0] || slots.some(s => s.role !== 'result')))
      return '数线范围、落点和示范须相符';
    if (tool.kind === 'place' && (!validPlace(tool) || placeFacts(tool).demo !== last.demo[0] || slots.some(s => !s.role)))
      return '数位、数数范围、答格含义和示范须相符';
    if (tool.kind === 'place' && tool.mode === 'count' && follow.kind === 'lesson') {
      const spoken = follow.frames.flatMap(f => f.counts ?? []);
      const expected = placeFacts(tool).counts.map(readNumber);
      if (spoken.length !== expected.length || spoken.some((s, i) => s !== expected[i])) return '数数配音与题目步长不符';
    }
    if (tool.kind === 'clock' && ((tool.mode === 'span') !== (tool.minutes !== undefined) ||
        clockFacts(tool).demo !== last.demo[0])) return '钟面、经过时间和示范须相符';
    if (tool.kind === 'ratio' && (!validRatio(tool) || ratioFacts(tool).demo !== last.demo[0]))
      return '两行数量、一份与倍数或相差数和示范须相符';
    if (tool.kind === 'cycle') {
      const set = tool.icon === 'track' ? ['1', '2', '3', '4'] : tool.icon === 'shape' ? ['星', '方', '圆', '三角'] : ['黄', '红', '蓝', '绿', '白'];
      if (tool.pattern.some(item => !set.includes(item)) || cycleFacts(tool).demo !== last.demo[0].replace(/\s/g, ''))
        return '排列条件与本组图形、位置或跟学示范不符';
    }
    if (tool.kind === 'divide') {
      if (tool.printedQuotient !== undefined && (tool.mode !== 'column' ||
          tool.printedQuotient !== Math.floor(tool.total / tool.by) || slots.some(s => s.role === 'quotient')))
        return '预印的商与除法题面或答格不符';
      if (tool.total < tool.by || Math.floor(tool.total / tool.by) > 9 || last.demo[0].replace(/\s/g, '') !== divisionResult(tool))
        return '分组条件、试商或跟学算式不符';
    }
    if (!slots.length) {
      if (p.joint) return '观察步骤不设整行批改';
      continue;
    }
    const choices = a.keys?.[row], group = a.groups[row++];
    if (!choices?.length || !group || choices.some(v => v.length !== slots.length) ||
        !!p.joint !== (!!p.divisionPair || choices.length > 1 && slots.length > 1)) return '每种填法须覆盖这一行，合用一组条件的格一起核对';
    const from = script.methods[0].steps.filter(s => s.hit)[i];
    const start = script.methods[0].steps.indexOf(from);
    if (!from?.hintSteps || !from.partSteps) return '独立作答须有单独的提示停点';
    const steps = script.methods[0].steps.slice(start, start + from.partSteps);
    const writes = steps.flatMap(s => s.write ?? []);
    if (writes.length !== slots.filter(s => !s.extra).length) return '原格与示范没有一一对应';
    for (const [j, s] of slots.entries()) {
      const expected = choices[0][j];
      if (!s.extra && !writes.some(w => w.at === group[j] && w.text === expected)) return '主讲示范错格或与本行核对依据不符';
      if (choices.some(v => s.as === 'digits' && !/^\d{1,5}$/u.test(v[j]))) return '数字格有非数字写法';
      const role = s.role;
      if ((s.index !== undefined) !== (role === 'term' || role === 'rank')) return '数列或排序答格须指明位置';
      if (role && choices.some(v => v[j] !== (tool.kind === 'divide' ? divisionValue(tool, role)
        : tool.kind === 'column' ? columnValue(tool, role)
        : tool.kind === 'rank' ? role === 'compare' ? rankFacts(tool).sign : String(rankFacts(tool).values[j])
        : tool.kind === 'abacus' ? String(tool.amount)
        : tool.kind === 'axis' ? String(axisFacts(tool).result)
        : tool.kind === 'place' ? placeValue(tool, role, s.index)
        : tool.kind === 'ratio' ? ratioValue(tool, role)
        : tool.kind === 'clock' ? clockValue(tool, role)
        : tool.kind === 'cycle' ? cycleValue(tool, role) : undefined)))
        return '题面与核对依据不符';
    }
  }
}

export function publicExplore(a: ExploreSource, script: BookExplanation) {
  if (exploreProblem(a, script, true)) return;
  const { keys: _private, ...published } = a;
  return { ...published, parts: published.parts.map((p): ExplorePart => {
    if (!p.work?.program) return p;
    const { bundle: _assets, ...program } = p.work.program;
    return { ...p, work: { ...p.work, program } };
  }) };
}
