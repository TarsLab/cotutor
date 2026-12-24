/** 安装时将公开的逐题动作存成不可变对象，每一代只记录页号、题区与对象摘要。舞台点题时再取原稿。 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { walkZones, type BookIndex, type ZonePage, type GuideMethod } from '../schema/index.ts';
import { generationId, guideObjectsDir, indexGeneration } from './textbook-disk.ts';
import { readZoneDir } from './textbook-zones.ts';

type Entries = Record<string, string>;
const indexes = new WeakMap<BookIndex, Promise<Entries | null>>();
const key = (page: number, id: string) => JSON.stringify([page, id]);
const hash = (text: string) => createHash('sha256').update(text).digest('hex');

export async function indexQuestions(workspace: string, source: string, generation: string, pages: readonly ZonePage[]) {
  const dir = join(guideObjectsDir(workspace, source), 'questions');
  const entries: Entries = {};
  const objects = new Map<string, string>();
  for (const page of pages)
    walkZones(page.zones, (zone) => {
      if (!zone.explanation) return;
      const json = JSON.stringify(zone.explanation),
        digest = hash(json);
      entries[key(page.page, zone.id)] = digest;
      objects.set(digest, json);
    });
  if (objects.size) await mkdir(dir, { recursive: true });
  for (const [digest, json] of objects) {
    const path = join(dir, digest + '.json');
    if ((await readFile(path, 'utf8').catch(() => null)) === json) continue;
    const tmp = path + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(tmp, json);
      await rename(tmp, path);
    } finally {
      await rm(tmp, { force: true });
    }
  }
  await writeFile(join(generation, '.questions.json'), JSON.stringify(entries));
}

export function questionIndex(index: BookIndex) {
  let pending = indexes.get(index);
  if (!pending) {
    const dir = indexGeneration.get(index);
    pending = dir
      ? readFile(join(dir, '.questions.json'), 'utf8')
          .then((text) => JSON.parse(text) as Entries)
          .catch(() => null)
      : Promise.resolve(null);
    indexes.set(index, pending);
  }
  return pending;
}

// 跟学只带题号。按打开的那一代反查页码，重号不能任选其中一页配音。
const questionPages = new WeakMap<BookIndex, Map<string, number>>();
export async function questionPage(index: BookIndex, id: string) {
  let pages = questionPages.get(index);
  if (!pages) {
    const entries = await questionIndex(index);
    if (!entries) return;
    pages = new Map<string, number>();
    for (const k of Object.keys(entries)) {
      const [page, zone] = JSON.parse(k) as [number, string];
      pages.set(zone, pages.has(zone) ? 0 : page);
    }
    questionPages.set(index, pages);
  }
  return pages.get(id);
}

export async function questionText(workspace: string, index: BookIndex, page: number, id: string) {
  const digest = (await questionIndex(index))?.[key(page, id)];
  if (!index.sha256 || !digest || !/^[a-f0-9]{64}$/.test(digest)) return null;
  const json = await readFile(join(guideObjectsDir(workspace, index.sha256), 'questions', digest + '.json'), 'utf8').catch(
    () => null
  );
  return json && hash(json) === digest ? json : null;
}

/** 同一代只读一次。旧讲稿也能按讲法名和讲解内容查找，不用重装或在干跑时补写索引。 */
const methods = new WeakMap<BookIndex, Promise<GuideMethod[]>>();
export function bookMethods(index: BookIndex): Promise<GuideMethod[]> {
  let pending = methods.get(index);
  if (!pending) {
    pending = readMethods(index);
    methods.set(index, pending);
    pending.catch(() => methods.delete(index));
  }
  return pending;
}

async function readMethods(index: BookIndex): Promise<GuideMethod[]> {
  const dir = indexGeneration.get(index);
  if (!dir || !generationId(index) || index.layout !== 'math') return [];
  const entries = await questionIndex(index);
  if (!entries || !Object.keys(entries).length) return [];
  const out: GuideMethod[] = [];
  const { pages } = await readZoneDir(dir);
  for (const p of Object.values(pages)) {
    walkZones(p.zones, z => {
      if (!z.explanation || entries[key(p.page, z.id)] !== hash(JSON.stringify(z.explanation))) return;
      for (const m of z.explanation.methods) {
        const prep = z.teacher?.prep?.find(t => t.method === m.id);
        out.push({ page: p.page, zone: z.id, kind: z.kind, method: m.id, name: m.name,
          speech: m.steps.map(s => s.say).join(' '), ...(prep ? { prep } : {}) });
      }
    });
  }
  return out;
}
