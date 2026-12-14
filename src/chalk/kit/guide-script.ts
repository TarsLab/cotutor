/** 讲稿预览的剧本视图：把一步写成中文短语、估时、体检提示、两版对照和待复核。审稿页与家长试听共用，测试直接调。
 *  体检只提示不拦发布：播放是一整条配音，问了孩子以后下一句马上接上，孩子没有时间答（2026-12-12 人教二上 73–83 页 292 步里 62 处）。 */
import type { BookExplanation, Zone } from '../../schema/index.ts';

export type GuideMethod = BookExplanation['methods'][number];
export type GuideStep = GuideMethod['steps'][number];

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
/** 问了之后同一句或下一句马上接上的步。最后一步以问句收尾的不算。 */
export function askedThenAnswered(steps: readonly GuideStep[]): boolean[] {
  return steps.map((s, i) => {
    if (!ASK.test(s.say)) return false;
    if (i < steps.length - 1) return true;
    const last = Math.max(s.say.lastIndexOf('？'), s.say.lastIndexOf('?'));
    return last >= 0 && s.say.slice(last + 1).trim().length > 0;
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
export function stepWords(s: GuideStep): string[] {
  const out: string[] = [];
  if (s.light?.length) out.push('亮 ' + list(s.light));
  if (s.outline) out.push('描框 ' + s.outline);
  if (s.sounds) out.push('注音 ' + s.sounds.map(([w, p]) => w + ' ' + p).join('、'));
  if (s.motion) out.push(s.motion.map(({ label, from, to }) => label + (from === to ? '停在原地' : from < to ? '向右走' : '向左走')).join('，'));
  if (s.tint?.length) out.push('涂红 ' + list(s.tint));
  if (s.links?.length) out.push('连 ' + s.links.map(([a, b]) => a + '—' + b).join('、'));
  if (s.jump) out.push('跳 ' + s.jump.from + ' → ' + s.jump.to + '（' + s.jump.label + '）');
  if (s.groups) out.push('每组 ' + s.groups.each + ' 个，' + s.groups.from + ' 组 → ' + s.groups.to + ' 组');
  if (s.grid) {
    const g = s.grid;
    if (g.cut === 'line') out.push(g.id + '画切线');
    else if (g.cut === 'move') out.push('转动' + g.id + '切下的一块');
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
/** 本次提案相对上版要重听的步：讲词或动作改了→那一步；讲法增删换序→整种；题区或格子改了→整题。 */
export function pendingSteps(before: Zone | undefined, after: Zone): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const methods = after.explanation?.methods ?? [];
  const whole = (m: GuideMethod) => out.set(m.id, m.steps.map((_, i) => i));
  if (!before?.explanation || base(before) !== base(after) || JSON.stringify(before.explanation.entry) !== JSON.stringify(after.explanation?.entry) || JSON.stringify(before.explanation.targets ?? null) !== JSON.stringify(after.explanation?.targets ?? null) || JSON.stringify(before.explanation.grids ?? null) !== JSON.stringify(after.explanation?.grids ?? null)) {
    methods.forEach(whole);
    return out;
  }
  const old = before.explanation.methods;
  for (const [k, m] of methods.entries()) {
    const was = old.find((o) => o.id === m.id);
    if (!was || was.topic !== m.topic || was.fit !== m.fit || old.indexOf(was) !== k || was.steps.length !== m.steps.length) {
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
