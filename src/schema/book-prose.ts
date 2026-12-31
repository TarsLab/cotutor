/**
 * 语文「跟学」与「自己做」的讲稿格式，随逐题讲稿下发，挂在题区的 prose 上。
 * 老师的话、手势、图、答案、在书上的位置都写在这里。应用只认六种手势和写字、连线、排序、口头四种做法，
 * 所以改一句话、换一幅图、加一道题都不用改应用。代码里不许出现某一页某一题（tests/book-prose.test.ts 守着）。
 *
 * 一题一条主线：boards 依次讲，同一张板书里的几步共用一幅图，在原地长。讲完的板书留在上面。
 * 图只由下面几种零件拼成，舞台逐个画成 SVG 元素，不插入原始标记。每幅图可另备竖排的一幅（tall），平板和手机竖着拿时用。
 * 答案、交卷后的回应、给老师的话只留在服务端，下发前由 kidProse 剥掉。
 *
 * 图上的坐标是本幅图自己的画布。entry、pencil、on 是整张 PDF 页的千分比，用来把标记和孩子的连线放回书上。
 */
import * as z from 'zod';
import { CELL_UNIT } from './lesson.ts';
import { paperNote } from './paper-note.ts';

const id = z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N}-]{0,39}$/u);
const line = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
const n = z.number().min(-4000).max(4000);
const at = z.tuple([n, n]);
const extent = z.number().positive().max(4000);
const permille = z.number().min(0).max(1000);
const spot = z.tuple([permille, permille]);
const color = z.string().regex(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i);
const track = z.string().min(4).max(4000).regex(/^M[MLHVCSQTAZmlhvcsqtaz0-9eE+\-., ]+$/);
const strokes = z.array(z.int().min(0).max(47)).min(1).max(48);
const pinyin = z.string().regex(/^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]{1,6}(?: [a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]{1,6}){0,5}$/);
/** 多音字按整词给读音，配音照它念 */
const sounds = z.array(z.tuple([z.string().regex(/^\p{Script=Han}{1,6}$/u), pinyin])).min(1).max(4);

/** 出现的时机。after 这一步做完以后才有，until 做完就收走，during 正在这一步（或孩子刚划过这个词）时才有。 */
const when = { after: id.optional(), until: id.optional(), during: id.optional(), opacity: z.number().min(0).max(1).optional() };
const paint = {
  fill: color.optional(), stroke: color.optional(), width: z.number().positive().max(200).optional(),
  dash: z.tuple([z.number().positive().max(200), z.number().positive().max(200)]).optional(),
};
/** 跟着孩子的手变：move 沿这一步的路线走（k 是快慢，负数往回走），turn 绕 at 转，swing 是左右来回转，draw 从头画到尾 */
const motion = z.discriminatedUnion('do', [
  z.strictObject({ step: id, do: z.literal('move'), k: z.number().min(-4).max(4).optional() }),
  z.strictObject({ step: id, do: z.literal('turn'), at, degrees: z.number().min(-360).max(360), swing: z.literal(true).optional() }),
  z.strictObject({ step: id, do: z.literal('draw') }),
]);
export const ProseShapeSchema = z.discriminatedUnion('k', [
  z.strictObject({ k: z.literal('path'), d: track, ...paint, butt: z.literal(true).optional(), with: motion.optional(), ...when }),
  z.strictObject({ k: z.literal('circle'), at, r: extent, ...paint, ...when }),
  z.strictObject({ k: z.literal('ellipse'), at, r: z.tuple([extent, extent]), ...paint, ...when }),
  z.strictObject({ k: z.literal('rect'), at, size: z.tuple([extent, extent]), r: z.number().min(0).max(2000).optional(), ...paint, ...when }),
  /** 一行字。name 给「划着读」指认，dots 是加点的第几个字，gap 是字距（字号的倍数） */
  z.strictObject({
    k: z.literal('text'), s: z.string().min(1).max(60), at, size: extent, name: id.optional(), color: color.optional(),
    face: z.enum(['kai', 'sans']).optional(), bold: z.literal(true).optional(), align: z.enum(['start', 'middle']).optional(),
    dots: z.array(z.int().min(0).max(59)).max(12).optional(), gap: z.number().min(.5).max(4).optional(), ...when,
  }),
  /** 按笔画画的一个字，at 是左上角。lit 的几笔在这一步做完以后变成橙色 */
  z.strictObject({
    k: z.literal('glyph'), ch: z.string().regex(/^\p{Script=Han}$/u), at, size: extent, name: id.optional(), color: color.optional(),
    lit: z.strictObject({ step: id, strokes }).optional(), ...when,
  }),
  /** 引用 parts 里画好的一件东西 */
  z.strictObject({
    k: z.literal('use'), part: id, at: at.optional(), scale: z.union([extent, z.tuple([z.number().min(-20).max(20), z.number().min(-20).max(20)])]).optional(),
    rotate: z.number().min(-360).max(360).optional(), clip: z.tuple([extent, extent, z.number().min(0).max(400)]).optional(), with: motion.optional(), ...when,
  }),
]);
export type ProseShape = z.infer<typeof ProseShapeSchema>;
const art = z.array(ProseShapeSchema).max(400);

/** 手落在哪、往哪走。点亮只有一个点，遮住另带纸条的原位，其余沿路线走。描字的路线取自笔画，不用写。
 * grab 是拖着走时能按住的人或东西，路线以外也接得住手。 */
const hand = z.strictObject({ at: at.optional(), path: track.optional(), strip: z.tuple([n, n, extent, extent]).optional(), grab: z.tuple([n, n, extent, extent]).optional() });
export type ProseHand = z.infer<typeof hand>;
export const ProsePictureSchema = z.strictObject({
  size: z.tuple([extent, extent]), art,
  hands: z.record(id, hand).optional(),
  /** 自己做时的作答位置：写字格和词是 [左, 上, 宽, 高]，连线的端点是 [x, y] */
  spots: z.record(id, z.union([z.tuple([n, n, extent, extent]), at])).optional(),
});
export type ProsePicture = z.infer<typeof ProsePictureSchema>;
const views = { wide: ProsePictureSchema, tall: ProsePictureSchema.optional() };
export type ProseViews = { wide: ProsePicture; tall?: ProsePicture };

/** 划着读、点亮、连线、遮住、描、拖着走 */
export const PROSE_GESTURES = ['read', 'light', 'link', 'cover', 'trace', 'drag'] as const;
export type ProseGesture = (typeof PROSE_GESTURES)[number];
const step = z.strictObject({
  id, do: z.enum(PROSE_GESTURES),
  /** 孩子做这一步时老师说的话 */
  say: line(120), sounds: sounds.optional(),
  /** 划着读的那行字、要描的那个字 */
  of: id.optional(),
});
export type ProseStep = z.infer<typeof step>;
const board = z.strictObject({ ...views, steps: z.array(step).min(1).max(12), coach: line(200).optional() });

const pair = z.tuple([id, id]);
const reply = {
  /** 全做好时的一句。groups 按题面分组，ok 说这组做好了，look 请孩子再看哪里，不说出答案 */
  complete: line(60).optional(),
  groups: z.array(z.strictObject({ of: z.array(id).min(1).max(24), ok: line(40), look: line(60) })).min(1).max(12).optional(),
  coach: line(300).optional(),
};
/** 口头题的印只写孩子做过什么，不分好坏 */
export const PROSE_SEALS = ['说过', '演过', '讲过', '读过', '查过'] as const;
/** 标点题认得的几种。孩子写的半角、圈当句号由批改时换过来 */
export const PROSE_MARKS = '，。、？！；：';
/** 填一个词的空，宽是高的几倍 */
const WORDS_RATIO = 3.2;
const blank = z.strictObject({
  id, region: z.string().min(1).max(60), page: z.int().min(1).max(2000).optional(), label: line(20),
  /** 不写就是田字格里一个字。mark 填一个标点，words 填一个词，答案不止一种 */
  as: z.enum(['mark', 'words']).optional(),
  /** 填词的那半句，空的地方写（） */
  fit: line(30).regex(/（）/).optional(),
});
export type ProseBlank = z.infer<typeof blank>;
/** 这个空自己的画布。字和标点见方，词是一长条 */
export const blankSize = (b: Pick<ProseBlank, 'as'>): [number, number] => [CELL_UNIT, b.as === 'words' ? Math.round(CELL_UNIT / WORDS_RATIO) : CELL_UNIT];
const task = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('write'), ...views,
    /** region 是书上的那一格，孩子写的字也画回那里。同一道题印到了下一页时，page 写那一格在 PDF 第几页 */
    blanks: z.array(blank).min(1).max(24),
    /** 填词的空不写答案，只看有没有写错字 */
    answers: z.record(id, z.array(z.string().regex(new RegExp('^[\\p{Script=Han}' + PROSE_MARKS + ']$', 'u'))).min(1).max(8)).optional(), ...reply,
  }),
  z.strictObject({
    kind: z.literal('link'), ...views,
    /** 每组左右两列。on 是端点在书上的位置 */
    columns: z.array(z.strictObject({ left: z.array(id).min(2).max(8), right: z.array(id).min(2).max(8) })).min(1).max(6),
    ends: z.record(id, z.strictObject({ on: spot, label: line(12) })),
    /** 书上已经印好的线 */
    given: z.array(pair).max(12).optional(),
    answers: z.array(pair).min(1).max(32).optional(), ...reply,
  }),
  z.strictObject({
    /** 几样东西按先后连成一串。线不分方向，answers 从头排到尾 */
    kind: z.literal('order'), ...views,
    ends: z.record(id, z.strictObject({ on: spot, label: line(12) })),
    answers: z.array(id).min(3).max(8).optional(), ...reply,
  }),
  z.strictObject({
    kind: z.literal('oral'), ...views, seal: z.enum(PROSE_SEALS),
    /** 图摆好以后老师说的一句 */
    ask: line(80),
    /** 朗读题里，孩子划过一个词，老师只读这个词 */
    words: z.array(z.strictObject({ id, say: line(20), sounds: sounds.optional() })).min(1).max(40).optional(),
    /** 孩子的话里说到这几样中的几样，就算做过。不判对错，也不判读音 */
    hear: z.strictObject({ words: z.array(line(12)).min(1).max(60), least: z.int().min(1).max(8) }).optional(),
    coach: line(300).optional(),
  }),
]);
export type ProseTask = z.infer<typeof task>;

export const BookProseSchema = z.strictObject({
  title: line(60),
  /** 题首的粉色圆标在哪。mark 是 column 时书上没有圆标，标记放在栏目名后面 */
  entry: spot, mark: z.enum(['number', 'column']),
  /** 页边铅笔的高度。只有连线和排序要，写字题从书上的格子进 */
  pencil: permille.optional(),
  parts: z.record(id, art).optional(),
  /** 一直留在上半页的总图，用在一组一组往下讲的题 */
  map: z.strictObject(views).optional(),
  boards: z.array(board).min(1).max(20),
  task,
});
export type BookProse = z.infer<typeof BookProseSchema>;

export const proseSteps = (f: BookProse): ProseStep[] => f.boards.flatMap(b => b.steps);

/** 做完才算数的几处：没填的空、没印好的线（用左边那一头认）、排序里每样和它后面那一样（用前面的认，要有答案才数得出） */
export function proseParts(f: BookProse): string[] {
  const t = f.task;
  if (t.kind === 'write') return t.blanks.map(b => b.id);
  if (t.kind === 'oral') return [];
  if (t.kind === 'order') return t.answers?.slice(0, -1) ?? [];
  const printed = new Set(t.given?.map(([a]) => a));
  return t.columns.flatMap(c => c.left).filter(a => !printed.has(a));
}

/** 课页只需要入口、印章和原笔位置。逐项取公开字段，板书、任务内容和讲词点题后再取。 */
export function proseOutline({ title, mark, entry, pencil, task }: BookProse) {
  const head = { title, mark, entry, pencil };
  if (task.kind === 'oral') return { ...head, task: { kind: task.kind, seal: task.seal } };
  if (task.kind === 'write') return { ...head, task: { kind: task.kind,
    blanks: task.blanks.map(({ id, page, region, as }) => ({ id, page, region, as })) } };
  return { ...head, task: { kind: task.kind,
    ends: Object.fromEntries(Object.entries(task.ends).map(([id, { on }]) => [id, { on }])) } };
}
export type ProseOutline = ReturnType<typeof proseOutline>;

/** 下发给孩子端的一份。答案、讲评和备课留在家庭服务里。 */
export function kidProse(f: BookProse): BookProse {
  const { coach: _coach, ...t } = f.task;
  if (t.kind === 'oral') delete t.hear;
  else { delete t.answers; delete t.complete; delete t.groups; }
  return { ...f, boards: f.boards.map(({ coach: _, ...b }) => b), task: t as ProseTask };
}

const needsPath: readonly ProseGesture[] = ['read', 'link', 'cover', 'drag'];
/** 形状对了以后再查引用：步骤、零件、字和作答位置都要对得上，每幅竖排的图也一样。
 * regions 是这一题自己的格。elsewhere 给出别的页上有哪些格，手里只有一页时不给，印在别页的空就不查。 */
export function proseProblems(f: BookProse, regions: readonly { id: string }[], elsewhere?: (page: number) => readonly { id: string }[]): string[] {
  const out: string[] = [];
  const steps = proseSteps(f), ids = new Set(steps.map(s => s.id));
  if (ids.size !== steps.length) out.push('步骤编号重复');
  const parts = f.parts ?? {}, words = new Set(f.task.kind === 'oral' ? f.task.words?.map(w => w.id) : []);
  for (const w of words) if (ids.has(w)) out.push('词和步骤用了同一个编号：' + w);
  /** 零件可以引零件，不能绕回自己 */
  function shapes(where: string, list: readonly ProseShape[], inside: readonly string[] = []) {
    for (const s of list) {
      for (const ref of [s.after, s.until]) if (ref && !ids.has(ref)) out.push(where + '引了不存在的步骤：' + ref);
      if (s.during && !ids.has(s.during) && !words.has(s.during)) out.push(where + '引了不存在的步骤：' + s.during);
      if ('with' in s && s.with && !ids.has(s.with.step)) out.push(where + '引了不存在的步骤：' + s.with.step);
      if (s.k === 'glyph' && s.lit && !ids.has(s.lit.step)) out.push(where + '引了不存在的步骤：' + s.lit.step);
      if (s.k === 'text' && s.dots?.some(i => i >= [...s.s].length)) out.push(where + '的加点超出了「' + s.s + '」');
      if (s.k !== 'use') continue;
      if (!Object.hasOwn(parts, s.part)) out.push(where + '引了不存在的零件：' + s.part);
      else if (inside.includes(s.part)) out.push('零件绕回了自己：' + s.part);
      else if (inside.length < 6) shapes('零件「' + s.part + '」', parts[s.part], [...inside, s.part]);
    }
  }
  const each = (where: string, v: ProseViews, check: (where: string, p: ProsePicture) => void) => {
    for (const [name, p] of [['', v.wide], ['竖排', v.tall]] as const) if (p) { shapes(where + name, p.art); check(where + name, p); }
  };
  if (f.map) each('总图', f.map, () => {});
  f.boards.forEach((b, i) => each('第 ' + (i + 1) + ' 张板书', b, (where, p) => {
    for (const key of Object.keys(p.hands ?? {})) if (!b.steps.some(s => s.id === key)) out.push(where + '多了一处手势：' + key);
    for (const s of b.steps) {
      const h = p.hands?.[s.id], at = where + '「' + s.id + '」';
      const named = s.of && p.art.find(a => (a.k === 'text' || a.k === 'glyph') && a.name === s.of);
      if (needsPath.includes(s.do) && !h?.path) out.push(at + '缺少手走的路线');
      if (s.do === 'light' && !h?.at) out.push(at + '缺少点的位置');
      if (s.do === 'cover' && !h?.strip) out.push(at + '缺少纸条');
      if (s.do === 'read' && (!named || named.k !== 'text')) out.push(at + '找不到要划的字');
      if (s.do === 'trace' && (!named || named.k !== 'glyph' || named.lit?.step !== s.id)) out.push(at + '找不到要描的笔画');
    }
  }));

  const t = f.task;
  const spots = t.kind === 'write' ? t.blanks.map(b => b.id) : t.kind === 'oral' ? t.words?.map(w => w.id) ?? [] : Object.keys(t.ends);
  const drawn = t.kind === 'link' || t.kind === 'order';
  if (new Set(spots).size !== spots.length) out.push('作答位置编号重复');
  each('答卷', t, (where, p) => {
    for (const s of spots) if (p.spots?.[s]?.length !== (drawn ? 2 : 4)) out.push(where + '缺少作答位置：' + s);
  });
  if (drawn && f.pencil === undefined) out.push('连线题缺少铅笔的位置');
  if (t.kind === 'write' && f.pencil !== undefined) out.push('写字题从书上的格子进，不放铅笔');
  if (t.kind === 'oral') {
    if (f.pencil !== undefined) out.push('口头题不放铅笔');
    if (!t.hear || t.hear.least > t.hear.words.length) out.push('口头题缺少算作做过的几个词');
    return out;
  }
  if (!t.answers || !t.complete || !t.groups) { out.push('写在纸上的题缺少答案或讲评'); return out; }
  for (const s of [t.complete, ...t.groups.flatMap(g => [g.ok, g.look])]) if (!paperNote(s)) out.push('讲评有问句或对错，孩子端会换成一句通用的话：' + s);
  const wanted = proseParts(f), grouped = t.groups.flatMap(g => g.of);
  if (grouped.length !== wanted.length || wanted.some(w => !grouped.includes(w))) out.push('讲评分组须把每一处恰好说到一次');
  if (t.kind === 'write') {
    const open = t.blanks.filter(b => b.as === 'words');
    for (const b of t.blanks) {
      const want = t.answers[b.id];
      if (b.as === 'words') {
        if (want) out.push('填词的空答案不止一种，不写答案：' + b.id);
        if (!b.fit) out.push('填词的空要写出那半句：' + b.id);
      } else if (!want) out.push('缺少答案：' + b.id);
      else if (want.some(w => PROSE_MARKS.includes(w) !== (b.as === 'mark'))) out.push((b.as ? '标点' : '写字') + '的空答案不对：' + b.id);
      const here = b.page === undefined ? regions : elsewhere?.(b.page);
      if (here && !here.some(r => r.id === b.region)) out.push('题里没有这一格：' + b.region);
    }
    if (Object.keys(t.answers).some(a => !t.blanks.some(b => b.id === a))) out.push('答案比空多');
    if (open.length && open.length !== t.blanks.length) out.push('填词和写字不能混在一张答卷里');
    return out;
  }
  if (t.kind === 'order') {
    if (new Set(t.answers).size !== t.answers.length || t.answers.length !== Object.keys(t.ends).length || t.answers.some(a => !Object.hasOwn(t.ends, a)))
      out.push('排序的答案要把每一样恰好排一次');
    return out;
  }
  const placed = t.columns.flatMap(c => [...c.left, ...c.right]);
  if (new Set(placed).size !== placed.length || placed.length !== Object.keys(t.ends).length || placed.some(e => !Object.hasOwn(t.ends, e)))
    out.push('连线的两列和端点对不上');
  const lines = [...t.given ?? [], ...t.answers];
  for (const [a, b] of lines) if (!t.columns.some(c => c.left.includes(a) && c.right.includes(b))) out.push('连线跨了组：' + a + '、' + b);
  if (new Set(lines.map(l => l[0])).size !== lines.length || new Set(lines.map(l => l[1])).size !== lines.length) out.push('同一头连了两次');
  if (wanted.some(w => !t.answers!.some(l => l[0] === w)) || t.answers.length !== wanted.length) out.push('连线答案不全');
  return out;
}

/** 按住老师说话时孩子停在哪。讲稿内容由服务端从同版教材取，客户端只报位置。 */
export const ProsePositionSchema = z.strictObject({
  zone: z.string().min(1).max(128), phase: z.enum(['guide', 'do']), step: id.optional(), closed: z.boolean().optional(),
});
export type ProsePosition = z.infer<typeof ProsePositionSchema>;

/** 一题存着的进度。step 是下次接着讲的那一步，do 表示讲完了、停在口头题。 */
export interface ProseProgress {
  step?: string;
  cells: Record<string, [number, number][][]>;
  links: [string, string][];
  /** 仍和现在的笔迹、连线一致的几处 */
  passed: string[];
  /** 已提交且笔迹未变的手写格。只让自学时不重复交卷，不带批改结果。 */
  saved?: string[];
  /** 得了勋章或盖了印 */
  done: boolean;
  /** 孩子自己记下已说给家人听，不能当作老师的印。 */
  told?: true;
}
export type ProseVerdict = 'correct' | 'retry' | 'unclear' | 'unavailable' | 'saved';
