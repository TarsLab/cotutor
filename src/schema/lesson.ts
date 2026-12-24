/**
 * 一节课:孩子从首页点进一个 activity 到回首页。一节课铺着页,老师一边说一边在页上做动作,孩子在页上写、点、说。
 * 这里是契约:讲稿里的动作(老师写在句子后面的 `[[看 第 3 题]]`)、动作落到页上以后的样子(LessonAct)、一节课的状态(Lesson)和改它的事(LessonEvent)。
 * 一节课的状态落在 conversations/<老师>/<date>.<话题>.lesson.json(src/runtime/journal/lesson-store.ts),旁边还是板的日志(board-log)。
 * 词:「动作」是老师对页做的事;解析在 src/board/acts.ts,落到页上(找到框)在 src/board/lesson-fit.ts,一节课的状态怎么变在 src/board/lesson.ts。
 */
import { petalMask, validPaint } from './book-petals.ts';
import { paperPoint, SQUARE_HELP } from './book-squares.ts';
import { sortingLayouts } from './book-sorting-tasks.ts';
import { decodeMatch } from './book-practice.ts';
import { timesLayouts } from './book-times-tasks.ts';
import { PermilleBoxSchema } from './regions.ts';
import { z } from 'zod';
import { legacyGrid } from './book-grid-legacy.ts';
import { WorkInputSchema, WorkPoseSchema } from './book-work.ts';
import { isWork, workValid, workMove, workStart, sameWork } from './book-work-moves.ts';
import { BookMathToolSchema, type BookMathTool } from './book-math.ts';
import type { BookLayout } from './textbook.ts';

/**
 * 讲稿里的动作有哪些(《底层设计》第五节):
 * 看(窗移到哪)· 圈、划(横线)、加点(字下一个点)· 遮(拼音)、盖(印好的答案)· 写(白纸条里写字)· 擦(自己上一样或整条白纸条)· 摆(白纸条里摆图形:点阵、方向盘)· 请(开放哪些作答)· 翻(换一课、回到照片页、加一张白纸页)
 */
export const ACT_NAMES = ['看', '圈', '划', '加点', '遮', '盖', '写', '擦', '摆', '请', '翻', '演示', '建议', '气泡'] as const;
export type ActName = (typeof ACT_NAMES)[number];

/** 老师只选一类现成的动作。按钮的顺序、样式和此刻能不能点由孩子端决定。 */
const MATH_ACTIONS = ['给点提示', '讲一讲', '换个讲法', '再听一遍'] as const;
const HANZI_ACTIONS = ['听读音', '看笔顺', '学过的课文'] as const;
/** 讲法和起止点由应用从当轮教材取，模型只能选编号。 */
const GuideTargetSchema = z.strictObject({
  page: z.int().positive(), id: z.string().min(1).max(80), method: z.string().min(1).max(80),
  origin: z.int().min(0).max(159), from: z.int().min(0).max(159), peek: z.literal(true).optional(),
});
export type GuideTarget = z.infer<typeof GuideTargetSchema>;
const GuideVisitSchema = z.strictObject({
  method: z.string().min(1).max(80), clip: z.enum(['peek', 'hint', 'example']), done: z.boolean(),
});
export type GuideVisit = z.infer<typeof GuideVisitSchema>;

/** 随书教具按操作后的摆法记过程。方格图最多 32 排、32 列，四周各留一格，具体范围由 lessonStep 按原图核对。 */
const BookGridModeSchema = z.enum(['rows', 'slide', 'stair']);
export type BookGridMode = z.infer<typeof BookGridModeSchema>;
const BookMathModeSchema = z.enum([...BookGridModeSchema.options, 'groups', 'jump', 'share', 'ride', 'array', 'links', 'petals', 'mark', 'sort', 'ruler', 'route', 'cards']);
const gridRow = z.int().min(0).max(31), gridShift = z.int().min(-32).max(32);
const pileIndex = z.int().min(0).max(9), delta = z.union([z.literal(1), z.literal(-1)]);
const cabinIndex = z.int().min(0).max(4), carIndex = z.int().min(0).max(9);
const bandAxis = z.enum(['row', 'column']), bandIndex = z.int().min(0).max(9);
const leafIndex = z.int().min(0).max(11), flowerIndex = z.int().min(0).max(9), plumIndex = z.int().min(0).max(8);
// 一幅原图最多 12 段路和 13 棵树。先编路段，再编树，同一笔只能划过其中一种。
const markIndex = z.int().min(0).max(24);
const markIndices = z.array(markIndex).min(1).max(13).refine(a => new Set(a).size === a.length);
const cutPosition = { x: z.int().min(-1).max(32), y: z.int().min(-1).max(32) };
const BookCutPoseSchema = z.strictObject({ ...cutPosition, turns: z.int().min(0).max(3) });
export type BookCutPose = z.infer<typeof BookCutPoseSchema>;
const BookGridPoseSchema = z.union([
  WorkPoseSchema, BookCutPoseSchema,
  z.strictObject({ rows: z.array(gridRow).max(32).refine(rows => new Set(rows).size === rows.length) }),
  // 原图对齐后指一排。换图只记录孩子指到的排，新图由原图推导。
  z.strictObject({ shift: gridShift, point: gridRow.optional(), compare: z.literal(true).optional(), pick: gridRow.optional() })
    .refine(p => (!p.compare || p.point !== undefined) && (p.pick === undefined || p.compare)),
  z.strictObject({ groups: z.int().min(0).max(12) }),
  /** 只记每次跳完的落点，第一次从讲稿给的起点出发。 */
  z.strictObject({ jumps: z.array(z.int().min(0).max(100)).max(20) }),
  /** 从左到右各盘有几个，剩余数量由总数减去各盘数量求出。 */
  z.strictObject({ piles: z.array(z.int().min(0).max(36)).min(1).max(10) }),
  /** 每辆车从左到右记乘客原来的舱号，从 0 起。集中候车后仍保留各舱来源。 */
  z.strictObject({ gathered: z.boolean(), cars: z.array(z.array(cabinIndex).max(4)).min(1).max(10) }),
  /** 一次只圈同方向的整行或整列，按圈选的先后记录编号。去掉最后一个圈就不再指定方向。 */
  z.strictObject({ axis: bandAxis.nullable(), bands: z.array(bandIndex).max(10) })
    .refine(p => (p.axis === null) === (p.bands.length === 0) && new Set(p.bands).size === p.bands.length),
  /** 每片荷叶只记一个莲花编号，未连记 -1。不同荷叶可以连到同一朵花。 */
  z.strictObject({ lines: z.array(z.int().min(-1).max(9)).min(2).max(12) }),
  /** 每朵花从最低位起记录，最多九瓣。按原图的瓣数和预印位置再校验。 */
  z.strictObject({ paint: z.array(z.int().min(0).max(511)).min(2).max(9) }),
  /** 已圈的原图编号按圈选先后记录，保留跨笔交替圈树和路段的次序。 */
  z.strictObject({ marks: z.array(markIndex).max(25).refine(a => new Set(a).size === a.length) }),
]);
export type BookGridPose = z.infer<typeof BookGridPoseSchema>;
/** 孩子端只报这次操作，不能指定结果、历史或听过的帮助。未传 mode 的入口沿用楼梯图。 */
export const BookCutActionSchema = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('open'), mode: BookMathModeSchema.optional() }),
  z.strictObject({ op: z.enum(['close', 'turn', 'undo', 'reset', 'plate', 'gather', 'car']) }),
  z.strictObject({ op: z.literal('row'), row: gridRow }),
  z.strictObject({ op: z.literal('slide'), shift: gridShift }),
  z.strictObject({ op: z.enum(['point', 'pick']), row: gridRow }),
  z.strictObject({ op: z.literal('compare') }),
  z.strictObject({ op: z.literal('move'), ...cutPosition }),
  z.strictObject({ op: z.enum(['group', 'jump']), delta }),
  z.strictObject({ op: z.literal('deal'), pile: pileIndex, delta }),
  z.strictObject({ op: z.literal('ride'), cabin: cabinIndex, car: carIndex }),
  z.strictObject({ op: z.literal('band'), axis: bandAxis, index: bandIndex }),
  z.strictObject({ op: z.literal('link'), leaf: leafIndex, flower: flowerIndex, reverse: z.literal(true).optional() }),
  z.strictObject({ op: z.literal('petal'), flower: plumIndex, petal: plumIndex }),
  z.strictObject({ op: z.literal('bloom'), flower: plumIndex }),
  z.strictObject({ op: z.literal('work'), input: WorkInputSchema }),
  z.strictObject({ op: z.literal('mark'), indices: markIndices }),
]);
/** 工具只能由应用从本题的讲稿补上。网络传入的 open 带 tool 会被上面的严格校验拒绝。 */
type CutInput = z.infer<typeof BookCutActionSchema>;
export type BookCutAction = Exclude<CutInput, { op: 'open' }> | (Extract<CutInput, { op: 'open' }> & { tool?: BookMathTool });
const BookCutStateSchema = z.strictObject({
  revision: z.string().regex(/^[a-f0-9]{16}$/), open: z.boolean(), tool: BookMathToolSchema.optional(), pose: BookGridPoseSchema,
  /** 遮格游戏从同页已填的除法表开始。此快照不随原题后续修改。 */
  seed: WorkPoseSchema.optional(),
  moves: z.int().nonnegative(), history: z.array(BookGridPoseSchema).max(20),
  /** 记下动手这一刻的帮助。孩子拼过以后再听示范，不能倒推成他是照着示范拼的。 */
  actions: z.array(z.strictObject({
    op: z.enum(['row', 'slide', 'point', 'compare', 'pick', 'move', 'turn', 'group', 'jump', 'deal', 'plate', 'gather', 'car', 'ride', 'band',
      'link', 'petal', 'bloom', 'mark', 'work', 'undo', 'reset']), input: WorkInputSchema.optional(), pose: BookGridPoseSchema,
    row: gridRow.optional(), pile: pileIndex.optional(), delta: delta.optional(),
    cabin: cabinIndex.optional(), car: carIndex.optional(),
    axis: bandAxis.optional(), index: bandIndex.optional(), indices: markIndices.optional(),
    /** 共用一张图时，每一步仍记当时点中的小问，包括撤回和重来。 */
    start: z.int().min(0).max(159).optional(), leaf: leafIndex.optional(), flower: flowerIndex.optional(),
    reverse: z.literal(true).optional(), petal: plumIndex.optional(),
    visit: GuideVisitSchema.optional(), started: z.enum(['hint', 'example']).optional(), done: z.enum(['hint', 'example']).optional(),
  })).max(20),
}).refine(({ tool, pose, seed, history, actions, moves }) => {
  // 撤回和老师回看取的都是旧摆法，同一小问里不能混入另一件教具的动作。
  const source = tool ?? legacyGrid('rows' in pose ? 'rows' : 'shift' in pose ? 'slide' : 'stair');
  const same = (p: BookGridPose) => {
    if (isWork(source)) return 'work' in p && p.work === source.mode && workValid(source, p.values);
    switch (source.mode) {
      case 'rows': return 'rows' in p && p.rows.every(i => i < source.rows.length);
      case 'slide': return 'shift' in p && (p.point === undefined || p.point < source.rows.length)
        && (p.pick === undefined || p.pick < source.rows.length);
      case 'stair': return 'turns' in p;
      case 'groups': return 'groups' in p;
      case 'array': return 'bands' in p && p.bands.every(i => i < (p.axis === 'row' ? source.height : source.width));
      case 'mark': return 'marks' in p && p.marks.every(i => i < source.items.length + (source.trees?.length ?? 0));
      case 'links': return 'lines' in p && p.lines.length === source.leaves.length && p.lines.every(i => i < source.flowers.length);
      case 'petals': return 'paint' in p && validPaint(source, p.paint);
      case 'jump': return 'jumps' in p && p.jumps.every((v, i) => Math.abs(v - (p.jumps[i - 1] ?? source.start)) === source.stride);
      case 'share': return 'piles' in p && (!('parts' in source) || p.piles.length === source.parts)
        && p.piles.reduce((a, b) => a + b, 0) <= source.total;
      case 'ride': {
        if (!('cars' in p) || p.cars.some(car => car.length > source.seats)) return false;
        const seated = p.cars.flat();
        return [...new Set(seated)].every(cabin => cabin < source.cabins && seated.filter(i => i === cabin).length <= source.each);
      }
    }
  };
  if (seed && (source.mode !== 'cards' || source.layout.kind !== 'table' || !source.layout.carry ||
      !same(seed) || seed.values.slice((source.layout.size ?? 9) ** 2).some(Boolean))) return false;
  if (isWork(source)) {
    const initial = seed?.values ?? workStart(source), last = actions.at(-1)?.pose;
    if (!('work' in pose) || actions.length !== Math.min(20, moves) || history.length > moves ||
        !sameWork(pose.values, last && 'work' in last ? last.values : initial)) return false;
    if (actions.some(a => a.op === 'reset' && (!('work' in a.pose) || !sameWork(a.pose.values, initial)))) return false;
  }
  return same(pose) && history.every(same) && actions.every((a, i) => {
    if ((a.op === 'work') !== (a.input !== undefined)) return false;
    if (!same(a.pose) || (!['row', 'point', 'pick'].includes(a.op) && a.row !== undefined) || (a.op !== 'deal' && a.pile !== undefined)) return false;
    if (a.op !== 'ride' && (a.cabin !== undefined || a.car !== undefined)) return false;
    if (a.op !== 'band' && (a.axis !== undefined || a.index !== undefined)) return false;
    if ((a.op === 'mark') !== (a.indices !== undefined)) return false;
    if (source.mode === 'links' || source.mode === 'petals') {
      if (a.start === undefined || !source.starts.includes(a.start)) return false;
    } else if (a.start !== undefined) return false;
    if (a.op !== 'link' && (a.leaf !== undefined || a.reverse !== undefined)) return false;
    if ((a.op === 'link' || a.op === 'petal' || a.op === 'bloom') !== (a.flower !== undefined)) return false;
    if ((a.op === 'petal') !== (a.petal !== undefined)) return false;
    const directed = a.op === 'group' || a.op === 'jump' || a.op === 'deal';
    if (directed !== (a.delta !== undefined)) return false;
    switch (a.op) {
      case 'work': {
        if (!isWork(source) || !('work' in a.pose) || !a.input) return false;
        // 超过记录上限时首步的前态已被丢弃，其余操作仍须能从前一帧得到。
        const prev = actions[i - 1]?.pose;
        if (!prev && moves > actions.length) return true;
        const prior = prev && 'work' in prev ? prev.values : seed?.values ?? workStart(source);
        const next = workMove(source, prior, a.input);
        return !!next && sameWork(next, a.pose.values);
      }
      case 'row': return source.mode === 'rows' && a.row !== undefined && a.row < source.rows.length;
      case 'slide': return source.mode === 'slide' && 'shift' in a.pose && a.pose.point === undefined;
      case 'compare': return 'shift' in a.pose && a.pose.compare && a.pose.pick === undefined;
      case 'point': case 'pick':
        return 'shift' in a.pose && a.row !== undefined && a.pose[a.op] === a.row && !!a.pose.compare === (a.op === 'pick');
      case 'move': case 'turn': return source.mode === 'stair';
      case 'group': return source.mode === 'groups';
      case 'mark': {
        if (source.mode !== 'mark' || !('marks' in a.pose) || !a.indices) return false;
        const n = source.items.length, limit = n + (source.trees?.length ?? 0);
        const { marks } = a.pose, first = a.indices[0];
        if (a.indices.some(i => i >= limit || (i < n) !== (first < n))) return false;
        // 擦圈后划过的地方全空。添圈时从起点往后恰好是这一笔新增的圈，路过的旧圈留在原位。
        const start = marks.indexOf(first);
        if (start < 0) return a.indices.every(i => !marks.includes(i));
        const earlier = marks.slice(0, start), added = a.indices.filter(i => !earlier.includes(i));
        return start + added.length === marks.length && added.every((v, i) => marks[start + i] === v);
      }
      case 'link': return source.mode === 'links' && 'lines' in a.pose && a.leaf !== undefined && a.leaf < source.leaves.length
        && a.flower !== undefined && a.flower < source.flowers.length && (a.pose.lines[a.leaf] === -1 || a.pose.lines[a.leaf] === a.flower);
      case 'petal': case 'bloom': return source.mode === 'petals' && 'paint' in a.pose && a.flower !== undefined
        && a.flower >= source.printed && a.flower < source.flowers.length
        && (a.op === 'petal' ? a.petal! < source.flowers[a.flower].length
          : a.pose.paint[a.flower] === 0 || a.pose.paint[a.flower] === petalMask(source.flowers[a.flower].length));
      case 'band': return source.mode === 'array' && 'bands' in a.pose && a.axis !== undefined && a.index !== undefined
        && a.index < (a.axis === 'row' ? source.height : source.width) && (a.pose.axis === null || a.pose.axis === a.axis)
        && (!a.pose.bands.includes(a.index) || a.pose.bands.at(-1) === a.index);
      case 'jump': return source.mode === 'jump';
      case 'deal': return 'piles' in a.pose && a.pile !== undefined && a.pile < a.pose.piles.length;
      case 'plate': return source.mode === 'share' && 'each' in source;
      case 'gather': return source.mode === 'ride' && 'cars' in a.pose && a.pose.gathered
        && a.pose.cars.flat().length < source.cabins * source.each;
      case 'car': return 'cars' in a.pose && a.pose.cars.length > 1 && a.pose.cars.at(-1)?.length === 0;
      case 'ride': return 'cars' in a.pose && a.car !== undefined && a.cabin !== undefined && a.pose.cars[a.car]?.at(-1) === a.cabin;
      case 'undo': case 'reset': return true;
    }
  });
});
export type BookCutState = z.infer<typeof BookCutStateSchema>;

export const BubbleActSchema = z.strictObject({
  k: z.literal('气泡'),
  text: z.string().refine(t => [...t].length <= 12 && /[\p{L}\p{N}]/u.test(t) && !/[\s<>\[\]\p{C}]|[。！？!?.]./u.test(t)),
  actions: z.array(z.enum([...MATH_ACTIONS, ...HANZI_ACTIONS])).min(1).max(3)
    .refine(a => new Set(a).size === a.length),
  char: z.string().regex(/^\p{Script=Han}$/u).optional(),
  py: z.string().regex(/^[a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜńňǹḿ]{1,6}$/u).optional(),
  target: GuideTargetSchema.optional(),
}).refine(({ actions, char, py, target }) => {
  const allowed: readonly string[] = char ? HANZI_ACTIONS : MATH_ACTIONS;
  return (!py || !!char) && (!target || (!char && (!target.peek || actions.includes('给点提示')))) && actions.every(a => allowed.includes(a));
});
export type BubbleAct = z.infer<typeof BubbleActSchema>;

/** 请孩子做的(开放哪些作答):写、圈、点(点字)、涂、切、转、说、添(点阵上添一个) */
export const ASK_NAMES = ['写', '圈', '点', '涂', '切', '转', '说', '添'] as const;
export type AskName = (typeof ASK_NAMES)[number];
/** 用笔的请(点是点字,转、说不用笔):白纸页上请了这些才能落笔;请着这些时画的圈是作答,不当「圈着问」认圈住了什么。写完都由孩子按「给老师看」或开口交 */
export const PEN_ASKS: readonly AskName[] = ['写', '圈', '涂', '切', '添'];

/** 白纸条里的东西多大:档,不写坐标(老师看不见图,位置由应用排) */
export const SIZES = ['大', '中', '小'] as const;
export type Size = (typeof SIZES)[number];

/** 讲稿里的一个动作:名字和老师写的原文(参数已经查过写法;落到页上的样子由 lesson-fit 另填) */
export interface LineAct {
  name: ActName;
  /** 动作后面写的原文(去掉了首尾空白;擦、请也可能是空的) */
  arg: string;
  /** 落到页上的样子(应用照课本找到框、填好页;src/board/lesson-fit.ts);没有 = 还没落,或落不了(找不到、这一页上做不了) */
  do?: LessonAct;
}

// ——— 一节课的状态 ———

/** 场景坐标的一块:[左, 上, 右, 下](课本:一页宽 1000,几页从上往下连着;src/chalk/kit/book.ts) */
export type Box = [number, number, number, number];
/** 作业本展开白纸条时，在原纸面 after 处增加的高度。 */
export interface PhotoSpace { after: number; height: number }
/** 一节课最多留几页(课本的几课、照片页、白纸页)、孩子的笔最多几笔、一笔最多几个点、点过的最多记几个、老师的记号最多几个、一条白纸条最多几样 */
export const LESSON_PAGES_MAX = 8;
export const LESSON_INK_MAX = 160;
export const LESSON_INK_POINTS = 120;
export const LESSON_PICK_MAX = 30;
export const LESSON_MARKS_MAX = 24;
export const STRIP_ITEMS_MAX = 8;
/** 田字格和填空共用一块白板。造句横线一次交整句，笔数上限与一页自由书写相同。 */
export const LESSON_CELLS_MAX = 120;
export const LESSON_CELL_STROKES = LESSON_INK_MAX;
/** 格内坐标从左上角起，长边为 CELL_UNIT。 */
export const CELL_UNIT = 1000;

/**
 * 指着字的记号(圈、划、加点)跟着话走:属于说它的那一句,话过去了就退下(docs/dev/一节课.md)。
 * 遮、盖是故意挡住的,留到孩子揭开。
 */
export const LINE_MARKS = ['圈', '划', '加点'] as const;
export type LineMarkName = (typeof LINE_MARKS)[number];
export type MarkName = LineMarkName | '遮' | '盖';
/** 一句话后面最多几处新的指着字的记号;舞台上同时新的也最多这么多(多的画成旧的) */
export const MARKS_NEW_MAX = 3;
/** 指着字的记号念过几句以后变旧(淡):画它的那一句算第 1 句,念完下一句还是新的 */
export const MARK_FRESH_LINES = 2;

/**
 * 老师在页上的一个记号:圈(把字和头上的拼音一起圈住)、划(字下一道横线;一句跨行就一行一条)、加点(每个字下一个点)、
 * 遮(盖住字头上的拼音)、盖(整个盖住印好的字);text 是课本上印的字,box 是应用找到的位置。
 * at:画它时这节课已经念完几句(Lesson.said);只有圈、划、加点有。舞台照 said − at 画新的、旧的
 */
export interface TeacherMark { k: MarkName; text: string; box: Box; at?: number }

/** 英文按词换行。一次写下的内容是一个整体，擦掉时一起收。 */
export const STRIP_TEXT_MAX = 96;
/** 白纸条里的一样:写的一段字,或摆的一个图形(src/chalk/kit/ 的画法与参数) */
export type StripItem =
  | { kind: 'write'; text: string; size: Size }
  | { kind: 'shape'; kit: string; params: Record<string, string>; size: Size };

/**
 * 白纸条(2026-11-16 Jack 定的「要讲才盖一块白板」):题目在窗口最顶部,下面的内容盖成白纸条,老师在上面摆图形、写字。
 * key 是那一道题(老师「看」的那一处的名字),box 是题在页上的框:白纸条紧贴它的下沿、跟着页滚。一道题一条,讲下一道收起来,回来时原来的还在
 */
export interface Strip { key: string; box: Box; items: StripItem[] }

/**
 * 照片页上的一张:孩子拍的(相对 workspace 根,captures/ 下)和它的像素宽高(场景里一张宽 1000,高照宽高比)。
 * day = 作业本里这一张是哪天拍的(YYYY-MM-DD);作业本的照片页上天与天、周与周之间空得多(src/board/lesson.ts 的 photoTops),以前没写的当是页的 day
 */
export interface PagePhoto { src: string; w: number; h: number; day?: string }
/** 一张卡首次收进册的出处。同一册同一天按字、读音和提问词认回原卡。 */
export interface HomeworkCard { char: string; reading: string; word: string; day: string; tutor: string; thread: string; job: string }
/** 照片之间的一段字卡。格子用相对于这段纸的坐标，after 是前一张照片的 src，日首为 null。 */
export interface CardGroup { state: 'open' | 'sealed' | 'gap'; box: Box; cells: { box: Box; content: Box }[] }
export interface CardRun { day: string; after: string | null; cards: HomeworkCard[]; groups: CardGroup[]; closed?: CardGroup }
/** 照片页、白纸页、小课堂页的 id(一节课各只有一页;课本的一课是「册子#课名」;作业本就是照片页) */
export const PHOTO_PAGE = '作业';
/** 照片册未指定名字时沿用的册名，也是原有作业本的页名。 */
export const HOMEWORK_TITLE = '作业本';
export const WHITE_PAGE = '白纸';
export const LECTURE_PAGE = '小课堂';
/** 一册练习册最多铺几页(几页从上往下连着,同课本一课最多铺的页数) */
export const BOOK_MAX_SHEETS = 12;

/**
 * 一页铺的是什么:
 *  book  课本的一课:几页 PDF 竖着连成一条。id = 「册子#课名」(同板的日志里的 base)
 *  photo 孩子拍的作业:几张照片竖着连成一条(先拍的在上),文字层是认字认出的行和题(src/scenes/photo-words/);张数不限。
 *        带 day 的是作业本(base: homework;day = 这节课的今天):检查作业拍的照片按天攒成一本、跨话题,老的在上、今天拍的接在后面,每张记着哪天拍的;
 *        older 是尚未铺出的最近日期，往前接页时 origin 随之上移，已铺照片、笔迹与窗的场景坐标不动。没有照片就只画末页白纸
 *  white 白纸:什么都没印,老师在上面摆图形、写字(整页就是一条白纸条)
 *  lecture 小课堂:一堂做好的课(课包 bundles/<id>/ 或视频 lectures/<id>/),按时刻编号的页——放就是窗自己往前走;
 *          文字层是每一句的起点与原话(src/board/lecture.ts 的时钟),老师 [[看 0:19–0:30]] 就是放那一段
 */
export type PageSource =
  | {
    id: string;
    kind: 'book';
    /** 册子的文件名(教材目录下) */
    src: string;
    /** 课名;还没翻到哪一课是「目录」 */
    title: string;
    /** 铺 PDF 的哪几页 */
    pages: number[];
    /** 数学课本的笔迹按原件、物理页保存。tops 与 pages 对齐，同一张纸可以从不同目录项进入。 */
    notebook?: { source: string; tops: number[] };
    /** 目录项的键；旧课记录只有课名、页号。startY 是作品题名距第一页顶的场景坐标。 */
    entry?: string;
    startY?: number;
    /** 每页底下裁掉多少(场景坐标;src/chalk/kit/book.ts 的 bookCut) */
    cut: number;
    layout: BookLayout;
    /** 孩子能不能点字看笔顺(语文能,数学的课本上点的是数和算式,不弹) */
    pick: boolean;
  }
  /** 照片页;read = 孩子能按 ▶ 朗读(activity 头上 read: aloud,拍的英语书) */
  | { id: string; kind: 'photo'; title: string; photos: PagePhoto[]; pick: boolean; read?: boolean; day?: string; older?: string; origin?: number; cardRuns?: CardRun[] }
  | { id: string; kind: 'courseware'; tutor: string; title: string; src: string; revision: string; sheets: { n: number; w: number; h: number }[]; pick: false }
  | {
    /** 练习册#<目录名> */
    id: string;
    kind: 'workbook';
    /** 练习册的目录名(vault 练习册/ 下;src/schema/workbook.ts) */
    src: string;
    /** 册名(workbook.json 的 title) */
    title: string;
    /** 每页的宽高:宽 1000、高照页图的宽高比;题框、文字层、能写的格子都在这套坐标里(src/chalk/kit/workbook.ts) */
    sheets: { w: number; h: number }[];
    /** 练习册上不点字:笔是主角,笔尖轻碰也算点,写着写着老师就念起来(2026-12-05 家长定的)。老师 [[请 点]] 时照样能点 */
    pick: false;
  }
  | { id: string; kind: 'white'; title: string; pick: boolean }
  | {
    id: string;
    kind: 'lecture';
    /** 课名 */
    title: string;
    /** 课包或视频的 id(bundles/<id>/、lectures/<id>/) */
    bundle: string;
    /** 视频;false = 课包 */
    video: boolean;
    /** 课长(毫秒) */
    ms: number;
    pick: boolean;
  };

/** 孩子指的圈。id 将局部图、这一笔与播放轮次对上。描出的框或截下的圈也记着,供录像照原样画。 */
export type RingOutline = { boxes: Box[] } | { poly: [number, number][] };
export interface KidRing {
  id: string; pts: [number, number][]; outline: RingOutline;
  sent?: number; job?: string; old?: true;
}

/** 一页:铺的是什么,加三层 */
export type LessonPage = PageSource & {
  /** 老师的那一层 */
  teacher: { marks: TeacherMark[]; strips: Strip[] };
  /**
   * 孩子的那一层:笔画(场景坐标,原样不归整)、写在白纸条上的笔画(键:白纸条;收起来就跟着收,回到那道题还在)、
   * 揭开了哪些、点开看过哪些字词(先后)、白纸条里的图形转到多少度(键:<白纸条>#<第几样>)、
   * 在课本的田字格里写的字(键:<PDF 第几页>.<这一页第几格>,src/chalk/kit/book.ts 的 bookCellsOf;笔画是格里的坐标 0–CELL_UNIT;以前的状态没有)
   */
  kid: {
    ink: [number, number][][]; inkRingIds?: (string | null)[]; rings?: KidRing[];
    stripInk: Record<string, [number, number][][]>; revealed: string[]; picked: string[]; turns: Record<string, number>; cells?: Record<string, [number, number][][]>;
    /** 草稿坐标从纸顶算，键是 PDF 页序号和题区。撤销只留最近一次移除的笔。 */
    drafts?: Record<string, [number, number][][]>;
    /** 从题旁重开草稿时回到上次动笔的小问。 */
    draftStarts?: Record<string, number>;
    erased?: { target: string; strokes: [number, number][][] };
    noted?: boolean;
    /** 本话题每个小问开始过、播完过的最完整一段。仅开始不能推断已播完，进新话题时都不从书中带过来。 */
    guidance?: Record<string, 'hint' | 'example'>;
    guidanceDone?: Record<string, 'hint' | 'example'>;
    /** 最近几次播放分开记，换过讲法后不能把先前的播完记在新方法上。 */
    guideVisits?: Record<string, GuideVisit[]>;
    /** 只随这节课保存。连线和染花共用起点 0 的图，其他教具按小问的 practiceKey 区分。 */
    cuts?: Record<string, BookCutState>;
  };
  /** 开放的:这一步请孩子做的(老师的「请」);没请就只能看和点字(课本页上也能画,抬笔不替他交) */
  open: AskName[];
};

export interface Lesson {
  v: 1;
  pages: LessonPage[];
  /** 现在铺的是哪一页(id);还没有页 = null */
  at: string | null;
  /** 老师最后让看的那一处;n 每「看」一次加一(同一处再看一遍,窗也再移过去);at = 小课堂上放的那一段(课里的毫秒,起止);
   *  rows = 这一块的字行各自的框(课本、照片上找到的;舞台照它一行一行刷荧光,没有就照框里的字行) */
  look: { label: string; box: Box; n: number; at?: [number, number]; rows?: Box[]; card?: { first: boolean; repeat: boolean } } | null;
  /** 孩子的窗最后停在哪(场景坐标) */
  view: Box | null;
  /** 记窗时展开的临时纸面。旧记录和收起白纸条的窗直接用原纸面坐标。 */
  viewSpace?: PhotoSpace;
  /** 孩子暂时跳过的课件原页上的笔，页内坐标。只在服务端保存。 */
  courseInk?: Record<string, [number, number][][]>;
  /** 课本窗中央的 PDF 物理页码，供首页直接画原页。翻到另一课时清空。 */
  pdfPage?: number;
  /** 开着的白纸条(Strip.key);没开 = null */
  strip: string | null;
  /** 手指选中的数学题。start 记点中小问的讲稿起点，选题不播放。 */
  practice?: BookPractice;
  /** 落进来过的那几轮(老师那一节的 job,最近的 LESSON_JOBS_MAX 个):孩子端回到这节课时照它知道哪几节已经在里面,不再落一遍 */
  jobs: string[];
  /** 老师念完了几句(带动作的那几轮里的句子;一句念完、它的动作落完加一):指着字的记号照它变旧。没有 = 0 */
  said?: number;
  /**
   * 老师写进田字格浮层的那张(写的只有汉字、HANZI_MAX 个字以内,src/board/lesson.ts 的 hanziRows):text 是老师写的,词和词之间一个空格;
   * box = 卡贴着哪一处(场景坐标:这一轮最后圈、划、加点的那一处,没有就是看着的那一块;白纸页上是页顶;没有 = 放在角上);
   * n 每写一张加一(同样的字再写一遍也重写一遍)。收了(老师看别处、翻页、擦,孩子关了)= 没有。拼音孩子端现查(/api/kid/pinyin)
   */
  hanzi?: { text: string; box: Box | null; n: number } | null;
}
export const LESSON_JOBS_MAX = 60;
/** 田字格浮层最多几个字、一行最多几格、最多几行(docs/dev/一节课.md「写」) */
export const HANZI_MAX = 8;
export const HANZI_ROW = 5;
export const HANZI_ROWS = 2;
/** 「看」的那一块最多带几行的框(一整页课本二三十行;再多的不刷,只滚过去) */
export const LOOK_ROWS_MAX = 60;

/** 动作落到页上以后的样子(src/board/lesson-fit.ts 照课本找到框、填好页):lessonStep 只认它,不再查课本 */
export type LessonAct =
  | { k: '翻'; page: PageSource }
  /** at:小课堂上放哪一段(课里的毫秒,对齐到句) */
  | { k: '看'; label: string; box: Box; at?: [number, number]; rows?: Box[] }
  | { k: MarkName; spots: { text: string; box: Box }[] }
  /** 照片册里没有先看题时，随写字动作带上原照片上的落点。 */
  | { k: '写'; text: string; size: Size; anchor?: { label: string; box: Box } }
  | { k: '摆'; kit: string; params: Record<string, string>; size: Size }
  | { k: '字卡'; card: HomeworkCard; run?: CardRun }
  /** 试写交题后的本轮建议。key 只认这道题的当前小问，点哪个按钮仍由孩子选。 */
  | { k: '建议'; key: string; help: 'hint' | 'example' }
  | BubbleAct
  /** 作业本借课本例题。slot 指这一轮备课里的序号，题目和步骤由服务端另取。 */
  | { k: '演示'; slot: number; name: string; printed: number }
  | { k: '擦'; all: boolean }
  | { k: '请'; ops: AskName[] };

/** 改一节课的事:老师的动作,或孩子在页上做的(实时那条连接报来的) */
export type LessonEvent =
  | { t: 'act'; act: LessonAct }
  | { t: 'practice'; question?: BookPractice }
  | { t: 'cut'; key: string; revision: string; action: BookCutAction }
  | { t: 'guided'; key: string; help: 'hint' | 'example'; method?: string; peek?: true; done?: true }
  | ({ t: 'editInk' } & BookInkEdit)
  /** 孩子落了一笔(场景坐标);strip = 落在开着的那条白纸条上 */
  | { t: 'stroke'; pts: [number, number][]; strip?: string; ring?: Pick<KidRing, 'id' | 'outline'> }
  | { t: 'ringsSent'; job: string; ids: string[] }
  | { t: 'ringSecond'; job: string }
  /** 孩子擦掉自己画的(这一页上的,和开着的白纸条上的) */
  | { t: 'wipe' }
  /** 揭开了一处盖住的(遮、盖) */
  | { t: 'reveal'; text: string }
  /** 点开看了一个字词(弹了田字格) */
  | { t: 'pick'; text: string }
  /** 孩子收了老师写的那张田字格(×、长按了别的字、翻页);n = 收的是哪一张(收之前老师又写了一张就不算) */
  | { t: 'hanziOff'; n: number }
  /** 窗停在了哪 */
  | { t: 'view'; box: Box; space?: PhotoSpace }
  /** 白纸条里的图形转到了多少度 */
  | { t: 'turn'; item: string; deg: number }
  /** 在课本的一个田字格里写了一笔、擦掉了:这一格的笔画整个换成这些;空的 = 这一格擦干净了 */
  | { t: 'cell'; id: string; strokes: [number, number][][] }
  /** 孩子拍来了几张(应用收下就铺,不等老师):接在照片页后面,没有照片页就开一页;pick = 这一页能不能点字;day = 作业本今天是哪天(新拍的记着这一天) */
  | { t: 'photo'; photos: PagePhoto[]; pick: boolean; day?: string; book?: string }
  /** 老师念完了一句(这一句的动作已经落了):said 加一 */
  | { t: 'said' }
  /** 老师开始说新的一轮:上一轮指着字的记号(圈、划、加点)都收 */
  | { t: 'round'; job?: string };

const num = z.number().finite();
export const PhotoSpaceSchema = z.object({ after: num, height: num.positive() });
export const BoxSchema = z.tuple([num, num, num, num]);
const SizeSchema = z.enum(SIZES);
const AskSchema = z.enum(ASK_NAMES);
const StripItemSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('write'), text: z.string().min(1).max(STRIP_TEXT_MAX), size: SizeSchema }),
  z.object({ kind: z.literal('shape'), kit: z.string().min(1), params: z.record(z.string(), z.string()), size: SizeSchema }),
]);
const DaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const HomeworkCardSchema = z.object({
  char: z.string().regex(/^\p{Script=Han}$/u), reading: z.string().min(1).max(12), word: z.string().max(32),
  day: DaySchema, tutor: z.string().min(1), thread: z.string().min(1), job: z.string().min(1),
});
export const HomeworkDaySchema = z.object({ v: z.literal(1), day: DaySchema,
  entries: z.array(z.union([z.object({ photo: z.string() }), z.object({ card: HomeworkCardSchema })])) });
export type HomeworkEntry = z.infer<typeof HomeworkDaySchema>['entries'][number];
const CardGroupSchema = z.object({ state: z.enum(['open', 'sealed', 'gap']), box: BoxSchema,
  cells: z.array(z.object({ box: BoxSchema, content: BoxSchema })).min(1).max(9) });
const CardRunSchema = z.object({ day: DaySchema, after: z.string().nullable(), cards: z.array(HomeworkCardSchema),
  groups: z.array(CardGroupSchema), closed: CardGroupSchema.optional() });
const PhotoSchema = z.object({ src: z.string().min(1), w: z.number().int().positive(), h: z.number().int().positive(), day: DaySchema.optional() });
const BookSourceSchema = z.object({
  id: z.string().min(1),
  kind: z.literal('book'),
  src: z.string().min(1),
  title: z.string().min(1),
  pages: z.array(z.number().int().positive()).min(1),
  notebook: z.object({ source: z.string().regex(/^[a-f0-9]{64}$/), tops: z.array(z.number().finite().nonnegative()).min(1) }).optional(),
  entry: z.string().min(1).optional(),
  startY: z.number().finite().nonnegative().optional(),
  cut: z.number().finite().min(0),
  layout: z.enum(['prose', 'math', 'science', 'english']),
  pick: z.boolean(),
});
/** 照片页的照片可以一张都没有:作业本(带 day)还没拍过;别的照片页拍了才开 */
const PhotoSourceSchema = z.object({ id: z.string().min(1), kind: z.literal('photo'), title: z.string().min(1), photos: z.array(PhotoSchema), pick: z.boolean(), read: z.boolean().optional(), day: DaySchema.optional(), older: DaySchema.optional(), origin: num.optional(), cardRuns: z.array(CardRunSchema).optional() });
const CourseSourceSchema = z.object({
  id: z.string().min(1), kind: z.literal('courseware'), tutor: z.string().min(1), src: z.string().uuid(), title: z.string().min(1),
  revision: z.string().min(1), pick: z.literal(false),
  sheets: z.array(z.object({ n: z.number().int().positive(), w: z.number().positive(), h: z.number().positive() })).min(1),
});
const WorkbookSourceSchema = z.object({ id: z.string().min(1), kind: z.literal('workbook'), src: z.string().min(1), title: z.string().min(1), sheets: z.array(z.object({ w: z.number().positive(), h: z.number().positive() })).min(1).max(BOOK_MAX_SHEETS), pick: z.literal(false).catch(false) });
const WhiteSourceSchema = z.object({ id: z.string().min(1), kind: z.literal('white'), title: z.string().min(1), pick: z.boolean() });
const LectureSourceSchema = z.object({ id: z.string().min(1), kind: z.literal('lecture'), title: z.string().min(1), bundle: z.string().min(1), video: z.boolean(), ms: z.number().nonnegative(), pick: z.boolean() });
export const PageSourceSchema = z.discriminatedUnion('kind', [BookSourceSchema, PhotoSourceSchema, CourseSourceSchema, WorkbookSourceSchema, WhiteSourceSchema, LectureSourceSchema]);
const RangeSchema = z.tuple([z.number().nonnegative(), z.number().nonnegative()]);
const StrokeSchema = z.array(z.tuple([num, num])).min(1).max(LESSON_INK_POINTS);
/** 原页橡皮一次交回碰到的原笔，坐标与 kid.ink 相同。翻页或另一端先动笔后，下标不再可靠。 */
export const BookInkEditSchema = z.discriminatedUnion('op', [
  z.object({ op: z.enum(['undo', 'clear', 'restore']), target: z.string().min(1) }),
  z.object({ op: z.literal('erase'), target: z.string().regex(/^[1-9]\d*$/), strokes: z.array(StrokeSchema).min(1) }),
]);
export type BookInkEdit = z.infer<typeof BookInkEditSchema>;
export const BookPracticeSchema = z.object({
  page: z.int().positive(), zone: z.string().min(1).max(128), box: BoxSchema, start: z.int().min(0).max(159),
});
export type BookPractice = z.infer<typeof BookPracticeSchema>;
/** 原页、草稿、写字格分别保存，老师的示范和指给老师的圈选状态不入册。 */
export const BookInkSchema = z.object({
  ink: z.array(StrokeSchema),
  drafts: z.record(z.string(), z.array(StrokeSchema)),
  draftStarts: z.record(z.string(), z.int().min(0).max(159)).default({}),
  cells: z.record(z.string(), z.array(StrokeSchema).min(1).max(LESSON_CELL_STROKES)),
});
export type BookInk = z.infer<typeof BookInkSchema>;
/** 原书交题带上当前整张答卷。图上各格包含空白，submissions 只列本次交的原笔。兼容旧舞台的单格和笔迹包。 */
export const SquareHelpSchema = z.strictObject({ cell: z.string().min(1).max(128), help: z.enum(SQUARE_HELP) });
const SquareSubmissionSchema = SquareHelpSchema.partial({ help: true }).extend({
  strokes: BookInkSchema.shape.cells.valueType.refine(ink => ink.every(s => s.every(pt => pt.every(v => v >= 0 && v <= CELL_UNIT)))),
});
export type SquareSubmission = z.infer<typeof SquareSubmissionSchema>;
// 整张乘法表的 77 个空和 81 道除法可一起交。无图手写仍限一组，过河和分纽扣可交更多单点选择。
const MAX_PAPER_FIELDS = 158;
// 整表揭晓时同一帧有几十个格子。沿用单格请求，同级帮助也可一次落盘。
export const SquareHelpRequestSchema = z.union([SquareHelpSchema, z.strictObject({
  cells: z.array(SquareHelpSchema.shape.cell).min(1).max(MAX_PAPER_FIELDS), help: SquareHelpSchema.shape.help,
})]);
export const HandInPaperSchema = z.strictObject({
  image: z.string().max(2_800_000).startsWith('data:image/jpeg;base64,'),
  fields: z.array(z.strictObject({
    cell: SquareHelpSchema.shape.cell,
    box: PermilleBoxSchema.refine(([l, t, r, b]) => l < r && t < b),
  })).max(MAX_PAPER_FIELDS),
});
export type HandInPaper = z.infer<typeof HandInPaperSchema>;
const riverChoices = timesLayouts.river.rows.flat().length;
export const SquareGradeSchema = z.union([
  SquareSubmissionSchema, z.strictObject({
    submissions: z.array(SquareSubmissionSchema).min(1).max(MAX_PAPER_FIELDS),
    paper: HandInPaperSchema.optional(),
    oral: z.string().min(1).max(180).refine(s => !!s.trim()).optional(),
    work: BookInkSchema.shape.cells.valueType.refine(ink => ink.every(s => s.every(([x, y]) => paperPoint(x, y)))).optional(),
  }).refine(({ paper, submissions }) => !!paper || submissions.length <= 9 ||
    submissions.length <= riverChoices && submissions.every(s => decodeMatch(s.strokes, riverChoices) >= 0) ||
    submissions.length <= sortingLayouts.buttons.groups[0] && submissions.every(s => decodeMatch(s.strokes, 4) >= 0)),
]);
/** 批改凭据只留在原页文件中。下发的 BookInk 不带哈希、识别结果或参考答案。 */
export const StoredBookInkSchema = BookInkSchema.extend({
  // 当时的帮助和后来重听分开记。旧凭据没有记录，不能推断孩子是直接作答。
  squareHelp: z.record(z.string(), z.enum(SQUARE_HELP)).optional(),
  acceptedHelp: z.record(z.string(), z.enum(['direct', ...SQUARE_HELP])).optional(),
  accepted: z.record(z.string(), z.string().regex(/^[a-f0-9]{64}$/)).optional(),
  // 开放题的答句跟随这组已通过的原笔，换问或改答时与凭据一起撤回。
  openAnswers: z.record(z.string(), z.object({
    unit: z.string().regex(/^[\p{Script=Han}]{1,4}$/u), value: z.string().regex(/^\d{1,4}$/), handwrittenUnit: z.boolean().optional(),
  })).optional(),
});
export type StoredBookInk = z.infer<typeof StoredBookInkSchema>;
export const RingIdSchema = z.string().regex(/^[a-f0-9]{32}$/);
export const RingOutlineSchema = z.union([
  z.object({ boxes: z.array(BoxSchema).min(1) }),
  z.object({ poly: StrokeSchema }),
]);
const Layers = {
  teacher: z.object({
    marks: z.array(z.object({ k: z.enum(['圈', '划', '加点', '遮', '盖']), text: z.string().min(1), box: BoxSchema, at: z.number().int().nonnegative().optional() })).max(LESSON_MARKS_MAX),
    strips: z.array(z.object({ key: z.string().min(1), box: BoxSchema, items: z.array(StripItemSchema).max(STRIP_ITEMS_MAX) })),
  }),
  kid: z.object({
    ink: z.array(StrokeSchema).max(LESSON_INK_MAX),
    inkRingIds: z.array(RingIdSchema.nullable()).max(LESSON_INK_MAX).optional(),
    rings: z.array(z.object({ id: RingIdSchema, pts: StrokeSchema, outline: RingOutlineSchema,
      sent: z.number().int().nonnegative().optional(), job: z.string().optional(), old: z.literal(true).optional(),
    })).max(6).optional(),
    stripInk: z.record(z.string(), z.array(z.array(z.tuple([num, num])).min(1).max(LESSON_INK_POINTS)).max(LESSON_INK_MAX)).default({}),
    revealed: z.array(z.string()),
    picked: z.array(z.string()).max(LESSON_PICK_MAX),
    turns: z.record(z.string(), num),
    cells: z.record(z.string(), z.array(z.array(z.tuple([num, num])).min(1).max(LESSON_INK_POINTS)).min(1).max(LESSON_CELL_STROKES)).optional(),
  }),
  open: z.array(AskSchema),
};
// 数学原页随书保存，不能用课堂临时笔迹的上限截掉较早写的题。
const BookLayers = { ...Layers, kid: Layers.kid.extend({
  ink: BookInkSchema.shape.ink,
  inkRingIds: z.array(RingIdSchema.nullable()).optional(),
  drafts: BookInkSchema.shape.drafts.optional(),
  draftStarts: BookInkSchema.shape.draftStarts.optional(),
  erased: z.object({ target: z.string(), strokes: BookInkSchema.shape.ink }).optional(),
  noted: z.boolean().optional(),
  guidance: z.record(z.string(), z.enum(['hint', 'example'])).optional(),
  guidanceDone: z.record(z.string(), z.enum(['hint', 'example'])).optional(),
  guideVisits: z.record(z.string(), z.array(GuideVisitSchema).max(6)).optional(),
  cuts: z.record(z.string().min(1).max(160), BookCutStateSchema).refine(cuts => Object.entries(cuts).every(([key, cut]) =>
    (cut.tool?.mode !== 'links' && cut.tool?.mode !== 'petals') || key.endsWith('/0'))).optional(),
}) };
export const LessonPageSchema = z.discriminatedUnion('kind', [BookSourceSchema.extend(BookLayers), PhotoSourceSchema.extend(Layers), CourseSourceSchema.extend(Layers), WorkbookSourceSchema.extend(Layers), WhiteSourceSchema.extend(Layers), LectureSourceSchema.extend(Layers)]);
export const LessonSchema = z.object({
  v: z.literal(1),
  pages: z.array(LessonPageSchema).max(LESSON_PAGES_MAX),
  at: z.string().nullable(),
  look: z.object({ label: z.string(), box: BoxSchema, n: z.number().int().nonnegative(), at: RangeSchema.optional(), rows: z.array(BoxSchema).max(LOOK_ROWS_MAX).optional(), card: z.object({ first: z.boolean(), repeat: z.boolean() }).optional() }).nullable(),
  view: BoxSchema.nullable(),
  viewSpace: PhotoSpaceSchema.optional(),
  courseInk: z.record(z.string(), z.array(StrokeSchema).max(LESSON_INK_MAX)).optional(),
  pdfPage: z.number().int().positive().optional(),
  strip: z.string().nullable(),
  practice: BookPracticeSchema.optional(),
  jobs: z.array(z.string()).max(LESSON_JOBS_MAX).default([]),
  said: z.number().int().nonnegative().optional(),
  hanzi: z.object({ text: z.string().min(1).max(40), box: BoxSchema.nullable(), n: z.number().int().nonnegative() }).nullable().optional(),
});
export const LessonActSchema = z.discriminatedUnion('k', [
  z.object({ k: z.literal('翻'), page: PageSourceSchema }),
  z.object({ k: z.literal('看'), label: z.string(), box: BoxSchema, at: RangeSchema.optional(), rows: z.array(BoxSchema).max(LOOK_ROWS_MAX).optional() }),
  z.object({ k: z.enum(['圈', '划', '加点', '遮', '盖']), spots: z.array(z.object({ text: z.string().min(1), box: BoxSchema })) }),
  z.object({ k: z.literal('写'), text: z.string().min(1), size: SizeSchema, anchor: z.object({ label: z.string(), box: BoxSchema }).optional() }),
  z.object({ k: z.literal('摆'), kit: z.string().min(1), params: z.record(z.string(), z.string()), size: SizeSchema }),
  z.object({ k: z.literal('字卡'), card: HomeworkCardSchema, run: CardRunSchema.optional() }),
  z.object({ k: z.literal('建议'), key: z.string().min(1).max(160), help: z.enum(['hint', 'example']) }),
  BubbleActSchema,
  z.object({ k: z.literal('演示'), slot: z.number().int().min(1).max(2), name: z.string().min(1), printed: z.number().int().positive() }),
  z.object({ k: z.literal('擦'), all: z.boolean() }),
  z.object({ k: z.literal('请'), ops: z.array(AskSchema) }),
]);

export const LineActSchema = z.object({ name: z.enum(ACT_NAMES), arg: z.string(), do: LessonActSchema.optional() });

const aligned = (a: z.infer<typeof LineActSchema>): LineAct => a;
const alignedLesson = (l: z.infer<typeof LessonSchema>): Lesson => l;
const alignedAct = (a: z.infer<typeof LessonActSchema>): LessonAct => a;
const alignedPage = (p: z.infer<typeof LessonPageSchema>): LessonPage => p;
void aligned; void alignedLesson; void alignedAct; void alignedPage;
