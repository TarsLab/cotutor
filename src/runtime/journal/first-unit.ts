/**
 * 语文第一单元。家庭服务用原件和目录键归课，合篇从任一首进来共用一份活动记录。
 * 挑战与教材原题分存，不替原题盖印。只有家庭服务核对过完整提交，家长才会看到完成方式。
 */
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { firstUnits, type FirstUnit } from './first-unit-lessons.ts';

type Game = FirstUnit['game'];
type Outcome = 'new' | 'started' | 'assisted' | 'independent';
export type FirstUnitSummary = {
  term: string;
  lessons: { entry: string; title: string; ask: string; viewed: boolean; guided: number; independent: number; assisted: number; last?: string }[];
  challenge: { title: string; recall: string; status: Outcome; last?: string };
  next?: string;
};

const units = new Map(firstUnits.map(unit => [unit.source, unit]));
export const firstUnitAvailable = (source: string) => units.has(source);
/** 这里只下发已有目录键。题卡等孩子主动打开再取。 */
export function firstUnitEntries(source: string) {
  return units.get(source)?.lessons.map(l => [l.entry, ...(l.parts ?? [])]);
}
const lessonOf = (u: FirstUnit, entry: string) => u.lessons.find(l => l.entry === entry || l.parts?.includes(entry));
const titleOf = (entry: string) => entry.replace(/@\d+$/, '');
const version = (game: Game) => createHash('sha256').update(JSON.stringify(game)).digest('hex');
const picks = z.array(z.string().max(100)).max(16);
const Sheet = z.object({
  v: z.literal(1),
  lessons: z.record(z.string(), z.object({ viewed: z.boolean(), guides: z.array(z.string()), last: z.iso.datetime() })),
  game: z.object({
    revision: z.string(), deal: z.uuid(), order: z.array(z.number().int().nonnegative()), saved: picks,
    helped: z.boolean(), solved: z.boolean(), best: z.enum(['assisted', 'independent']).optional(), last: z.iso.datetime().optional(),
  }).optional(),
});
type Sheet = z.infer<typeof Sheet>;
const fileOf = (root: string, u: FirstUnit) => join(root, 'book-prose', u.source, 'first-unit.json');
const writing = new Map<string, Promise<unknown>>();
async function read(file: string, u: FirstUnit): Promise<Sheet> {
  const raw = await readFile(file, 'utf8').catch(e => { if (e.code === 'ENOENT') return ''; throw e; });
  if (!raw) return { v: 1, lessons: {} };
  const sheet = Sheet.parse(JSON.parse(raw));
  if (sheet.game) {
    const { revision, order } = sheet.game;
    if (revision !== version(u.game)) delete sheet.game;
    else if (order.length !== u.game.cards.length || new Set(order).size !== order.length || order.some(i => i >= order.length))
      throw new Error('挑战卡片次序无效');
  }
  return sheet;
}
function update<T>(root: string, u: FirstUnit, apply: (sheet: Sheet) => T): Promise<T> {
  const file = fileOf(root, u);
  const run = async () => {
    const sheet = await read(file, u), result = apply(sheet);
    if (result !== null) {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file + '.tmp', JSON.stringify(sheet));
      await rename(file + '.tmp', file);
    }
    return result;
  };
  const job = (writing.get(file) ?? Promise.resolve()).then(run, run);
  writing.set(file, job);
  return job.finally(() => { if (writing.get(file) === job) writing.delete(file); });
}

export async function noteFirstUnit(root: string, source: string, entry: string, event: 'view' | { guide: string }, now: Date) {
  const unit = units.get(source), lesson = unit && lessonOf(unit, entry);
  if (!unit || !lesson) return false;
  return update(root, unit, sheet => {
    const last = now.toISOString();
    const row = sheet.lessons[lesson.entry] ??= { viewed: false, guides: [], last };
    if (event === 'view') row.viewed = true;
    else if (!row.guides.includes(event.guide)) row.guides.push(event.guide);
    if (last > row.last) row.last = last;
    return true;
  });
}

function shuffle(game: Game, previous?: number[]) {
  const order = game.cards.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  // 不让按行平连或顺次点选成为现成答案。
  while (order.every((n, i) => n === previous?.[i]) ||
         order.every((n, i) => game.kind === 'order' ? game.cards[n].id === game.answer[i] : game.answer[n] === game.targets?.[i]))
    order.push(order.shift()!);
  return order;
}

const submission = { deal: z.uuid(), picks };
const Change = z.union([
  z.strictObject({ op: z.literal('open') }),
  z.strictObject({ op: z.enum(['save', 'check']), ...submission }),
]);
export async function firstUnitPlay(root: string, source: string, entry: string, body: unknown, now: Date) {
  const unit = units.get(source), change = Change.safeParse(body);
  if (!unit || lessonOf(unit, entry) !== unit.lessons[0] || !change.success) return null;
  const { game } = unit, action = change.data;
  return update(root, unit, sheet => {
    if (action.op === 'open') {
      const old = sheet.game;
      if (!old || old.solved) sheet.game = {
        revision: version(game), deal: randomUUID(), order: shuffle(game, old?.order), saved: [], helped: false, solved: false,
        best: old?.best, last: old?.last,
      };
      const { deal, order, saved } = sheet.game!;
      const { title, kind, prompt, targets } = game;
      return { deal, saved, game: { title, kind, prompt, targets, cards: order.map(n => game.cards[n]) } };
    }
    const g = sheet.game, { deal, picks } = action;
    if (!g || g.deal !== deal) return null;
    const order = game.kind === 'order', filled = picks.filter(Boolean);
    const options = order ? game.cards.map(c => c.id) : game.targets!;
    if (picks.length > game.cards.length || (!order && picks.length && picks.length !== game.cards.length) ||
        filled.some(x => !options.includes(x)) || (game.kind !== 'group' && new Set(filled).size !== filled.length) ||
        (action.op === 'check' && filled.length !== game.cards.length)) return null;
    const matched = action.op === 'check' && picks.every((value, i) => value === game.answer[order ? i : g.order[i]]);
    // 已经完成后，只接受原样重送。重玩必须重新取一副牌，迟到的笔不能抹去提示。
    if (g.solved) return matched ? { state: 'done' as const } : null;
    if (filled.length) g.last = now.toISOString();
    if (action.op === 'save') {
      g.saved = picks;
      return { state: 'saved' as const };
    }
    if (!matched) {
      g.saved = picks;
      g.helped = true;
      return { state: 'again' as const, hint: game.hint };
    }
    if (!g.helped) g.best = 'independent';
    else g.best ??= 'assisted';
    g.solved = true;
    g.saved = [];
    return { state: 'done' as const };
  });
}

export async function firstUnitSummary(root: string, source: string): Promise<FirstUnitSummary | null> {
  const unit = units.get(source);
  if (!unit) return null;
  const file = fileOf(root, unit);
  await writing.get(file)?.catch(() => {});
  const sheet = await read(file, unit), game = sheet.game;
  const status = game?.best ?? (game?.last ? 'started' : 'new');
  const lessons = unit.lessons.map(({ entry, ask }, i) => {
    const row = sheet.lessons[entry];
    const last = !i && game?.last && game.last > (row?.last ?? '') ? game.last : row?.last;
    return { entry, title: titleOf(entry), ask, viewed: !!row?.viewed, guided: row?.guides.length ?? 0,
      independent: Number(!i && status === 'independent'), assisted: Number(!i && status === 'assisted'), last };
  });
  return { term: unit.term, lessons, next: lessons.find(l => !l.last)?.title,
    challenge: { title: unit.game.title, recall: unit.game.recall, status, last: game?.last } };
}
