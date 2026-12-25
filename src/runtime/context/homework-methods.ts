/**
 * 检查数学作业和 pack 干跑共用的只读取材。课本只作参考，不改变作业本的底页、书签或课本话题。
 * 发给老师的只有出处、讲法名、备课短句和可演示的片段简介。孩子点开时另取这几步，原稿可能有整道题的答案。
 */
import { join } from 'node:path';
import { bookLesson } from '../../board/lesson-fit.ts';
import { bookCut, bookPageAt, bookSheets } from '../../chalk/index.ts';
import { readSchoolProgress } from '../../memory/school-progress.ts';
import { generationId } from '../../memory/textbook-disk.ts';
import { bookIndex } from '../../memory/textbook-pdf.ts';
import { bookMethods, questionText } from '../../memory/textbook-questions.ts';
import { tutorBooks } from '../../memory/textbook-shelf.ts';
import { bookZones } from '../../memory/textbook-zones.ts';
import { matchHomework, type HomeworkClue, type ReadingPlace } from '../../scenes/math-homework.ts';
import { BookExplanationSchema, canonicalSubject, guideEnd, guidePracticeRows, walkZones, type ActivityRun, type BookExplanation, type BookIndex, type ContextPack, type Workspace, type Zone, type ZonePage } from '../../schema/index.ts';
import { lastSpot } from '../journal/book-last.ts';
import type { RunSources } from '../journal/store.ts';

type Source = NonNullable<RunSources['bookMethods']>[number];

function learned(index: BookIndex, mark: number | undefined, page: number) {
  return mark !== undefined && page <= mark && index.pages.some(p => p.n === mark && (p.printed ?? 0) > 0);
}

/** 作业只借原例的开头。没有作者标的提示时，停在第一次提问，不能跨过小问、板书或自问自答。 */
export function homeworkDemo(script: BookExplanation, method: string, name: string): BookExplanation | null {
  const m = script.methods.find(m => m.id === method && m.name === name);
  // 作业借图从整题上沿开始，不能把追问上方的印刷解答带进来。
  if (!m || guidePracticeRows(script, m, 0)) return null;
  const hint = guideEnd(m.steps, 0, 'hint');
  const end = hint ?? m.steps.findIndex(s => /[？?]/.test(s.say + (s.caption ?? ''))) + 1;
  if (!end || end >= (m.steps[0].partSteps ?? m.steps.length)) return null;
  const prefix = m.steps.slice(0, end);
  if (prefix.some(s => s.write?.length || s.paper || [s.say, s.caption].some(t => t && /[？?]/.test(t) && !/[？?]$/.test(t.trim())))) return null;
  // 同一张图逐步添一组（拼图、日历）也能演示。单独框住题干或只念题没有这个效果。
  const first = prefix[0].light ?? [], last = prefix.at(-1)!.light ?? [];
  const added = first.length && first.every(k => last.includes(k)) && last.some(k => !first.includes(k));
  if (!added && !prefix.some(s => s.jump || s.motion || s.groups || s.share || s.grid || s.links?.length || s.tint?.length)) return null;

  // 不带其他小问的命中框和答案位置。印有解答的题，原图和动画都不能越过露出的下沿。
  const { practiceBottom } = script;
  const keys = new Set(m.fit ? [m.fit] : []), diagrams = new Set<string>();
  const steps = prefix.map(({ partSteps, hintSteps, peekSteps, write, hit, tool, ...s }) => {
    for (const k of [...s.light ?? [], ...s.tint ?? [], ...s.links?.flat() ?? []]) keys.add(k);
    if (s.outline) keys.add(s.outline);
    if (s.jump) keys.add(s.jump.from).add(s.jump.to);
    if (s.grid) diagrams.add(s.grid.id);
    return s;
  });
  const targets = Object.fromEntries(Object.entries(script.targets ?? {}).filter(([k]) => keys.has(k)));
  const grids = Object.fromEntries(Object.entries(script.grids ?? {}).filter(([k]) => diagrams.has(k)));
  if (Object.keys(targets).length !== keys.size || Object.keys(grids).length !== diagrams.size) return null;
  if (practiceBottom !== undefined && (Object.values(targets).flat().some(b => b[3] > practiceBottom) ||
    Object.values(grids).some(g => g.box[3] > practiceBottom))) return null;
  return { ...(practiceBottom !== undefined ? { practiceBottom } : {}), ...(keys.size ? { targets } : {}), ...(diagrams.size ? { grids } : {}),
    methods: [{ id: method, name, ...(m.fit ? { fit: m.fit } : {}), steps }] };
}

async function recentPlace(ws: Workspace, index: BookIndex, now: Date) {
  const spot = await lastSpot(ws, index.file);
  if (!spot?.at || (spot.source && spot.source !== index.sha256)) return;
  const age = now.getTime() - Date.parse(spot.at);
  if (!(age >= 0 && age <= 14 * 86400_000)) return;
  const at = bookLesson(index, spot.entry ?? spot.title);
  if (!at?.entry || at.title !== spot.title || !at.pages.length) return;
  const page = spot.view ? bookPageAt(bookSheets(at.pages, undefined, bookCut(index.pages)), (spot.view[1] + spot.view[3]) / 2)
    : at.pages.length === 1 ? at.pages[0].n : undefined;
  const printed = at.pages.find(p => p.n === page)?.printed;
  const place: ReadingPlace = { pages: at.entry.pages, page };
  return { place, line: `最近翻到《${index.title}》〈${at.title}〉${printed && printed > 0 ? '第' + printed + '页' : ''}，只记翻阅位置。` };
}

export async function attachHomeworkMethods(ws: Workspace, pack: ContextPack, opts: {
  index: BookIndex; mark?: number; at: Date; activity?: ActivityRun | null; speech: string;
  photos?: readonly HomeworkClue[]; pending?: boolean; notes?: ContextPack['notes'];
}): Promise<RunSources['bookMethods']> {
  const { index, mark, activity, at, speech, photos, pending } = opts;
  if (index.layout !== 'math' || !index.sha256) return;
  const recent = await recentPlace(ws, index, at);
  if (recent) pack.readingPosition = recent.line;
  const generation = generationId(index);
  if (!generation) return;
  const scope = [activity?.params.范围, activity?.params.重点].filter(Boolean).join('。');
  // 续话题的家长要求也生效，即使这一轮不再发笔记原文。只用它排除还没学的讲法。
  const restrictions = (opts.notes ?? pack.notes)?.filter(n => n.role === 'profile' || n.role === 'entry').map(n => n.text).join('。');
  const methods = await bookMethods(index);
  const matches = matchHomework(index, methods, { mark, reading: recent?.place, speech, scope, restrictions, photos, pending });
  const lines: string[] = [], sources: NonNullable<RunSources['bookMethods']> = [];
  for (const { item, why, provisional, referenceOnly } of matches) {
    const { page, zone, method, name, prep } = item;
    const printed = index.pages.find(p => p.n === page)?.printed;
    if (!printed || printed < 1) continue;
    const raw = await questionText(ws.root, index, page, zone);
    if (!raw) continue;
    const demo = !provisional && !referenceOnly && learned(index, mark, page)
      ? homeworkDemo(BookExplanationSchema.parse(JSON.parse(raw)), method, name)?.methods[0].steps : undefined;
    const note = provisional ? '照片尚在认字，仅按进度备选，先核对原图。' : mark && page > mark ? '题目涉及书签以后的内容，先确认学过。' : '';
    const detail = prep ? `练${prep.goal}，适合${prep.when}，需${prep.needs}。${prep.hint}。${prep.stop}。` : '';
    const offer = demo ? `可演示 ${lines.length + 1}（原例前${demo.length}步，${demo.at(-1)!.say.slice(0, 48)}）` : '';
    lines.push(`${note}《${index.title}》第${printed}页「${name}」。${detail}${offer}`);
    sources.push({ file: index.file, source: index.sha256, generation, page, printed, zone, method, name, why, ...(demo ? { demoSteps: demo.length } : {}) });
  }
  if (!lines.length) return;
  pack.bookMethods = lines;
  return sources;
}

/** 只接受本轮保存的出处。作业本可能留到换书或换包之后，不能用旧的授权去读新版同号题。 */
export async function homeworkExample(ws: Workspace, tutor: string, now: Date, source: Source):
  Promise<{ file: string; printed: number; name: string; zonePage: ZonePage } | null> {
  const { file, generation, printed, page, zone, method, name, demoSteps } = source;
  if (!demoSteps || !generation || canonicalSubject(ws.config.tutors[tutor]?.subject) !== '数学') return null;
  try {
    if ((await tutorBooks(ws, tutor, now)).active !== file) return null;
    const cache = join(ws.root, '.cotutor', 'textbooks');
    const index = await bookIndex(ws.paths.textbooks, cache, file, 'installed');
    if (!index?.sha256 || index.sha256 !== source.source || generationId(index) !== generation || index.layout !== 'math') return null;
    if (!(printed > 0) || index.pages.find(p => p.n === page)?.printed !== printed) return null;
    if (!learned(index, (await readSchoolProgress(ws.root, index.sha256)).current?.page, page)) return null;
    const sheet = (await bookZones(ws.paths.textbooks, cache, index, [page], true)).vault[page];
    if (!sheet) return null;
    const found: Zone[] = [];
    walkZones(sheet.zones, z => { if (z.id === zone) found.push(z); });
    const q = found[0];
    if (found.length !== 1 || !q.explanation || JSON.stringify(q.explanation) !== await questionText(ws.root, index, page, zone)) return null;
    const explanation = homeworkDemo(q.explanation, method, name);
    if (!explanation || explanation.methods[0].steps.length !== demoSteps) return null;
    return { file, printed, name, zonePage: { page, zones: [{ id: q.id, kind: q.kind, label: q.label, box: q.box, explanation }] } };
  } catch { return null; }
}
