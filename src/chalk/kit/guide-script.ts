/** 讲稿预览的剧本视图：把一步写成中文短语、估时、体检提示、两版对照和待复核。审稿页与家长试听共用，测试直接调。
 *  体检区分连续播放和孩子可以停下来尝试的片段。提示只供审稿人检查，不直接判定教学效果。 */
import { guidePracticeRows, type BookExplanation, type BookMathTool, type Zone } from '../../schema/index.ts';

const toolLabels: Record<BookMathTool['mode'], string> = {
  rows: '数一数', slide: '移一移', stair: '拼一拼', array: '圈一圈',
  groups: '摆一摆', jump: '跳一跳', share: '分一分', ride: '换一换',
  sort: '分一分', ruler: '量一量', route: '试一试', cards: '摆一摆',
  links: '连一连', petals: '染一染', mark: '圈一圈',
};

export type GuideMethod = BookExplanation['methods'][number];
export type GuideStep = GuideMethod['steps'][number];

/** 试听时按片段起点保留题面。翻到同一提示的下一步，仍要遮住上一问印好的解答。 */
export function practiceCovers(zone: Zone, method: GuideMethod, clip?: { kind: 'peek' | 'hint' | 'part'; from: number }): [number, number][] {
  const script = zone.explanation;
  if (!script || !clip || clip.kind === 'part') return [];
  const [, top, , bottom] = zone.box;
  const [start, end] = guidePracticeRows(script, method, clip.from) ?? [top, script.practiceBottom ?? bottom];
  const covers: [number, number][] = [];
  if (start > top) covers.push([top, start]);
  if (end < bottom) covers.push([end, bottom]);
  return covers;
}

export function practiceChanged(before?: BookExplanation, after?: BookExplanation) {
  return before?.practiceBottom !== after?.practiceBottom || JSON.stringify(before?.practiceRows) !== JSON.stringify(after?.practiceRows);
}

/** 没有配音时按每秒 4.5 字估时，和合成出来的老师点读声大致相当。 */
export const SAY_RATE = 4.5;
/** 一种讲法超过这么长给提示。 */
export const LONG_METHOD_MS = 60_000;
const chars = (s: string) => [...s].length;

/** 每一步从第几毫秒开始，end 为最后一句结束。 */
export function estimateTimes(steps: readonly GuideStep[]): { times: number[]; end: number } {
  const times: number[] = [];
  let t = 0;
  for (const s of steps) {
    times.push(Math.round(t));
    t += (chars(s.say) / SAY_RATE) * 1000;
  }
  return { times, end: Math.round(t) };
}

/** 讲词里问了孩子，或请他说、指、试。 */
const ASK = /[？?]|你(先|来|能|想|接|说)|说给我听|指一指|指着|试试|试着|轮到你|换你|想一想/;
/** 问句落在可单播片段的结尾时，孩子可以在这里停。即使有停点，同一句里自问自答仍要标出。 */
export function askedThenAnswered(steps: readonly GuideStep[]): boolean[] {
  const ends = new Set([steps.length - 1]);
  steps.forEach((s, i) => {
    for (const n of [s.peekSteps, s.hintSteps, s.partSteps]) if (n) ends.add(i + n - 1);
  });
  return steps.map((s, i) => {
    if (!ASK.test(s.say)) return false;
    return !ends.has(i) || /[？?]\s*[^？?\s]/.test(s.say);
  });
}

export interface MethodChecks {
  asked: boolean[];
  long: boolean;
  count: number;
}
export function methodChecks(method: GuideMethod, end = estimateTimes(method.steps).end): MethodChecks {
  const asked = askedThenAnswered(method.steps);
  const long = end > LONG_METHOD_MS;
  return { asked, long, count: asked.filter(Boolean).length + (long ? 1 : 0) };
}

/** 整题的提示：没有触点时，孩子点题的哪里都从第一步讲起。 */
export function questionChecks(script: BookExplanation): string[] {
  const out: string[] = [];
  if (!script.methods.some((m) => m.steps.some((s) => s.hit))) out.push('没有「从这里开始」的触点');
  return out;
}

export function scriptCheckCount(script: BookExplanation): number {
  return questionChecks(script).length + script.methods.reduce((n, m) => n + methodChecks(m).count, 0);
}

const list = (xs: readonly string[]) => xs.join('、');
/** 一步在原页上做的事，写成短语。名字取讲稿里的叫法。 */
export function stepWords(s: GuideStep, grids?: BookExplanation['grids']): string[] {
  const out: string[] = [];
  if (s.light?.length) out.push('亮 ' + list(s.light));
  if (s.outline) out.push('描框 ' + s.outline);
  if (s.sounds) out.push('注音 ' + s.sounds.map(([w, p]) => w + ' ' + p).join('、'));
  if (s.motion) out.push(s.motion.map(({ label, from, to }) => label + (from === to ? '停在原地' : from < to ? '向右走' : '向左走')).join('，'));
  if (s.tint?.length) out.push('涂红 ' + list(s.tint));
  if (s.links?.length) out.push('连 ' + s.links.map(([a, b]) => a + '—' + b).join('、'));
  if (s.jump) out.push('跳 ' + s.jump.from + ' → ' + s.jump.to + '（' + s.jump.label + '）');
  if (s.groups) out.push('每组 ' + s.groups.each + ' 个，' + s.groups.from + ' 组 → ' + s.groups.to + ' 组');
  if (s.tool) {
    const t = s.tool;
    const setup = t.kind === 'work' ? t.board.instruction : t.kind === 'links' ? t.leaves.length + ' 片荷叶，' + t.flowers.length + ' 朵莲花' :
      t.kind === 'mark' ? t.at + '，' + (t.trees ? (t.items.length + 1) + ' 棵树、' + t.items.length + ' 段路' : t.items.length + ' 处可圈') :
      t.kind === 'petals' ? t.flowers.length + ' 朵梅花，书上已染 ' + t.printed + ' 朵' :
      t.kind === 'array' ? (t.each ? '每 ' + t.each + ' 格一组' : '看图求总数') :
      t.kind === 'groups' ? '' : t.kind === 'jump' ? '从 ' + t.start + ' 出发' :
      t.kind === 'ride' ? t.cabins + ' 舱，每舱 ' + t.each + ' 人，每车 ' + t.seats + ' 人' :
      ('parts' in t ? '分成 ' + t.parts + ' 份' : '每份 ' + t.each + ' 个') + (t.demo ? '，示范用「' + t.demo + '」' : '');
    out.push('教具「' + toolLabels[t.kind === 'work' ? t.board.mode : t.kind] + '」' + setup);
  }
  if (s.workMoves) out.push('教具示范 ' + s.workMoves.length + ' 步');
  if (s.ride) out.push((s.ride.gathered ? '集中候车' : '从各舱换车') + '，已上车 ' + s.ride.boarded + ' 人');
  if (s.share) out.push('分 ' + s.share.total + ' 个' + (s.share.item === 'cup' ? '杯子' : '圆片') + '，各盘 ' + s.share.piles.join('、') + ' 个');
  if (s.grid) {
    const g = s.grid;
    if (g.tool) out.push('教具「' + toolLabels[g.tool === 'cut' ? 'stair' : g.tool] + '」');
    if (g.cut === 'line') out.push(g.id + '画切线');
    else if (g.cut === 'move') out.push((grids?.[g.id]?.cut?.quarters === 0 ? '移动' : '转动') + g.id + '切下的一块');
    else if (g.cut === 'joined') out.push(g.id + '拼好');
    if (g.moves?.length) out.push('移动' + g.id + ' ' + g.moves.length + ' 格');
    if (g.lit?.length) out.push('亮' + g.id + ' ' + g.lit.length + ' 格');
  }
  if (s.write?.length) out.push('写 ' + list(s.write.map((w) => w.text)));
  if (s.paper) out.push('纸条 ' + s.paper);
  return out;
}

export interface DiffPart {
  op: '=' | '+' | '-';
  text: string;
}
/** 按字比较两句讲词。 */
export function sayDiff(before: string, after: string): DiffPart[] {
  const a = [...before],
    b = [...after];
  const n = a.length,
    m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffPart[] = [];
  const push = (op: DiffPart['op'], c: string) => {
    const last = out.at(-1);
    if (last?.op === op) last.text += c;
    else out.push({ op, text: c });
  };
  let i = 0,
    j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('=', a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push('-', a[i++]);
    else push('+', b[j++]);
  }
  while (i < n) push('-', a[i++]);
  while (j < m) push('+', b[j++]);
  return out;
}

const action = (s: GuideStep) => JSON.stringify({ ...s, say: undefined, caption: undefined });
export function stepChange(before: GuideStep | undefined, after: GuideStep | undefined) {
  if (!before || !after) return { say: true, action: true, caption: true };
  return { say: before.say !== after.say, caption: (before.caption ?? null) !== (after.caption ?? null), action: action(before) !== action(after) };
}

/** 题区本身（框、行、格），不含讲稿。改了它，引用它的讲法都要重听。 */
const base = (z: Zone) => JSON.stringify({ box: z.box, rows: z.rows, regions: z.regions });

/** 主讲法核对整题的备课（含没有演示的解法），备选法只核对引用自己的小问和解法。 */
export function reviewTeaching(zone: Zone | undefined, id: string) {
  const teaching = zone?.teacher?.teaching;
  if (!teaching || zone?.explanation?.methods[0].id === id) return teaching;
  const parts = teaching.parts.flatMap(p => {
    const approaches = p.approaches.filter(a => a.method === id);
    return approaches.length ? [{ ...p, approaches }] : [];
  });
  return parts.length ? { intent: teaching.intent, parts } : undefined;
}

export function prepChanged(before: Zone | undefined, after: Zone, id: string) {
  const prep = (z?: Zone) => JSON.stringify([z?.teacher?.prep?.find(p => p.method === id), reviewTeaching(z, id)]);
  return prep(before) !== prep(after);
}

/** 备课按讲法编号比较。小问绑定和露出范围也会改变孩子看到的内容，即使讲词与画面都没变。 */
export function pendingSteps(before: Zone | undefined, after: Zone): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const methods = after.explanation?.methods ?? [];
  const whole = (m: GuideMethod) => out.set(m.id, m.steps.map((_, i) => i));
  if (!before?.explanation || base(before) !== base(after) ||
      practiceChanged(before.explanation, after.explanation) ||
      JSON.stringify(before.explanation.entry) !== JSON.stringify(after.explanation?.entry) ||
      JSON.stringify(before.explanation.targets ?? null) !== JSON.stringify(after.explanation?.targets ?? null) ||
      JSON.stringify(before.explanation.array ?? null) !== JSON.stringify(after.explanation?.array ?? null) ||
      JSON.stringify(before.explanation.grids ?? null) !== JSON.stringify(after.explanation?.grids ?? null)) {
    methods.forEach(whole);
    return out;
  }
  const old = before.explanation.methods;
  // 移除备选讲法后没有旧步骤可点，复核现在还能选的讲法。
  const removed = old.some(m => !methods.some(n => n.id === m.id));
  for (const [k, m] of methods.entries()) {
    const was = old.find((o) => o.id === m.id);
    if (!was || removed || was.name !== m.name || was.topic !== m.topic || was.fit !== m.fit ||
        was.forHit !== m.forHit || was.startsByHit !== m.startsByHit || prepChanged(before, after, m.id) ||
        old.indexOf(was) !== k || was.steps.length !== m.steps.length) {
      whole(m);
      continue;
    }
    const changed = m.steps.flatMap((s, i) => {
      const c = stepChange(was.steps[i], s);
      return c.say || c.caption || c.action ? [i] : [];
    });
    if (changed.length) out.set(m.id, changed);
  }
  return out;
}

/** 题目在目录栏里的短名：例 3、第 2 题、数学游戏。 */
export function shortLabel(label: string): string {
  const example = /例\s*(\d+)/.exec(label);
  if (example) return '例' + example[1];
  const no = /第\s*(\d+)\s*题/.exec(label);
  if (no) return no[1];
  const tail = /(\d+)\s*$/.exec(label);
  if (tail) return tail[1];
  return [...label.replace(/\s/g, '')].slice(0, 2).join('') || '题';
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
