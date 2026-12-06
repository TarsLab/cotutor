/**
 * 作业照片上认出的字词,存在照片旁边:`captures/<日期>/<HHMM>-<n>.jpg.words.json`(认的进度与结果,数学作业漏掉整页题文时可补认一次)。
 * 谁用:一节课的照片页——这里认出的换成课本的样子(src/chalk/kit/photo.ts),老师的看、圈照它找框,孩子点字舞台照它在本地算出是哪个字,不等老师。
 * 什么时候认:孩子在写了「认字收到什么」的 activity 里发照片,runner 那一轮一开始就在后台认(和老师写讲稿同时),流式,一行一项地落盘;
 * 板开着时页面轮询这份文件,框一个一个出来。听写页自己的照片(dictation/photos/)不走这里。
 * 认的规则(提示词怎么拼、一行一段怎么解析)在 ./recognize.ts;看图的请求由调用的那层交进来(场景不引 media)。
 */
import { readFile, rename, writeFile } from 'node:fs/promises';
import { lineInQuestion } from '../../shared/photo-box.ts';
import { VISION_TIMEOUT_MS, type PhotoCell, type PhotoItem, type PhotoLine, type PhotoPart, type PhotoProgress, type PhotoQuestion, type Recognize } from './recognize.ts';

export interface WordsRecord {
  /** 开始认的时刻 */
  at: string;
  /** running 正在认(items 是已经认出的)/ done 认完 / failed 没认成(items 是失败前认出的) */
  state: 'running' | 'done' | 'failed';
  items: PhotoItem[];
  lesson: string | null;
  /** 正文全文:一行一个字符串,词之间空一格 */
  full: string[];
  /** 正文一行一行的框(点正文里任意一个字用);认的时候要了行框才有 */
  lines?: PhotoLine[];
  /** 每道题的框(作业照片,分题);认的时候要了行框才有 */
  questions?: PhotoQuestion[];
  /** 英语课本页印着栏目名的块(朗读一块一块读);认英文、要了行框才有 */
  parts?: PhotoPart[];
  /** 看拼音写词语的格:印的拼音、孩子实际写的(只给老师和找框,孩子端不要);要了行框才有 */
  cells?: PhotoCell[];
  /** 已按栏目识别过题号。旧照片保留词框，只在问到题时补取分栏题框。 */
  sectionQuestions?: true;
  /** 数学作业已补认。partial 留着首遍可用的部分，老师可直接看原图。 */
  mathReview?: 'partial' | 'supplemented';
  error?: string;
  model?: string;
  ms?: number;
}

/** 给孩子端的样子:认到哪了、带框的字词(没框的点不了,不发) */
export interface KidWords {
  state: WordsRecord['state'] | 'none';
  /** 旧的数学作业可能在这次开口后补认，舞台可再取文字层。 */
  mayRetry?: true;
  items: { text: string; box: [number, number, number, number]; pick: boolean }[];
  /** 正文的行:字与框 */
  lines: PhotoLine[];
  /** 英语课本页的栏目(朗读的块);没有不发 */
  parts?: PhotoPart[];
}

export const wordsFile = (photoFile: string): string => `${photoFile}.words.json`;

export async function readWords(photoFile: string): Promise<WordsRecord | null> {
  try {
    return JSON.parse(await readFile(wordsFile(photoFile), 'utf8')) as WordsRecord;
  } catch {
    return null;
  }
}

let tmpSeq = 0;
async function writeWords(photoFile: string, r: WordsRecord): Promise<void> {
  const file = wordsFile(photoFile);
  // 先写临时文件再换名:页面轮询读不到半截
  const tmp = `${file}.${process.pid}.${++tmpSeq}.tmp`;
  await writeFile(tmp, `${JSON.stringify(r)}\n`);
  await rename(tmp, file);
}

/** 正在认的那份多久没认完算丢了(服务中途重起):比看图的超时长一点,过了就重认 */
const STALE_MS = VISION_TIMEOUT_MS + 15_000;

/** 至少两道题都没有一行正文落在框内。没有编号的图片和只有一道图形题的照片照常使用。 */
export function missingMathText(p: { questions?: readonly { box: readonly number[] }[]; lines?: readonly { box: readonly number[] }[] }): boolean {
  const questions = p.questions ?? [];
  return questions.length >= 2 && !questions.some(q => p.lines?.some(l => lineInQuestion(l.box, q.box)));
}

/** 旧认字结果可能只有第一栏的题框。正文仍有两个印着的栏目时，按需从原图补认，原来的词框继续供点读。 */
export function missingPhotoSections(p: WordsRecord): boolean {
  if (p.sectionQuestions || !p.questions?.length || p.questions.some(q => q.section)) return false;
  const heads = new Set<string>();
  for (const line of p.lines ?? []) {
    const m = /^([A-Z])(?:[.、:：)]\s*|\s+(?=[A-Z])|$)|^([一二三四五六七八九十]+)、/.exec(line.text.trim());
    if (m) heads.add(m[1] ?? m[2]);
  }
  return heads.size > 1;
}

interface WordsOptions { now?: () => Date; mathRetry?: Recognize; waitForActive?: boolean }
type WordsJob = { done: Promise<void> };
const active = new Map<string, Promise<WordsJob | null>>();

/** 抢到这张图才读旧进度，避免两轮同时触发同一份补认。 */
export async function startWords(photoFile: string, recognize: Recognize, opts: WordsOptions = {}): Promise<WordsJob | null> {
  const existing = active.get(photoFile);
  if (existing) return opts.waitForActive ? existing : null;
  const started = prepareWords(photoFile, recognize, opts).then(job => {
    if (job) return { done: job.done.finally(() => active.delete(photoFile)) };
    active.delete(photoFile);
    return null;
  }, err => {
    active.delete(photoFile);
    throw err;
  });
  active.set(photoFile, started);
  return started;
}

async function prepareWords(photoFile: string, recognize: Recognize, { now = () => new Date(), mathRetry }: WordsOptions): Promise<{ done: Promise<void> } | null> {
  const had = await readWords(photoFile);
  if (had?.state === 'running' && now().getTime() - Date.parse(had.at) < STALE_MS) return null;
  if (had?.mathReview && had.state === 'running') {
    await writeWords(photoFile, { ...had, state: 'done' });
    return null;
  }
  const repair = had && mathRetry && !had.mathReview && missingMathText(had);
  const sections = had?.state === 'done' && missingPhotoSections(had);
  if (had && had.state !== 'running' && !repair && !sections) return null;
  const data = await readFile(photoFile).catch(() => null);
  if (!data) return null;
  const at = now().toISOString();
  const image = { data, mime: data.subarray(0, 4).equals(Buffer.from([137, 80, 78, 71])) || /\.png$/i.test(photoFile) ? 'image/png' : 'image/jpeg' };
  if (sections) {
    return { done: recognize(image, () => {}).then(async r => {
      if (!r.ok || !r.questions?.some(q => q.section)) return;
      const found = new Set(r.questions.map(q => q.no));
      const kept = had.questions?.filter(q => !found.has(q.no)) ?? [];
      await writeWords(photoFile, { ...had, questions: [...r.questions, ...kept], sectionQuestions: true });
    }).catch(() => {}) };
  }
  let last: PhotoProgress = { items: [], lesson: null, full: [] };
  const initial: WordsRecord = { ...(repair ? had : last), at, state: 'running', ...(repair ? { mathReview: 'partial' } : {}) };
  await writeWords(photoFile, initial);
  let queue = Promise.resolve();
  const put = (r: WordsRecord): void => { queue = queue.then(() => writeWords(photoFile, r)).catch(() => undefined); };
  const done = (async () => {
    let record: WordsRecord;
    if (repair) record = { ...had, at };
    else {
      const r = await recognize(image, p => { last = p; put({ at, state: 'running', ...p }); })
        .catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : String(err), ...last, ms: 0 }));
      record = { at, state: r.ok ? 'done' : 'failed', items: r.items, lesson: r.lesson, full: r.full, lines: r.lines, questions: r.questions, ...(r.parts ? { parts: r.parts } : {}), ...(r.cells ? { cells: r.cells } : {}), sectionQuestions: true,
        ms: r.ms, ...(r.ok ? { model: r.model } : { error: r.error }) };
    }
    if (mathRetry && missingMathText(record)) {
      // 先持久化首遍的题框。补认进行中和中途断电都不会把它们冲掉。
      record = { ...record, state: 'done', mathReview: 'partial' };
      await queue;
      await writeWords(photoFile, { ...record, state: 'running' });
      const more = await mathRetry(image, () => {}).catch(() => null);
      if (more?.ok) {
        const questions = [...(more.questions ?? []), ...(record.questions ?? []).filter(q => !more.questions?.some(x => x.no === q.no && x.section === q.section))];
        if (!missingMathText({ questions, lines: more.lines })) {
          const complete = questions.every(q => more.lines?.some(l => lineInQuestion(l.box, q.box)));
          record = { at, state: 'done', mathReview: complete ? 'supplemented' : 'partial', full: more.full, lines: more.lines, questions, sectionQuestions: true,
            items: more.items.length ? more.items : record.items, lesson: more.lesson ?? record.lesson, model: more.model, ms: (record.ms ?? 0) + more.ms };
        }
      }
    }
    await queue;
    await writeWords(photoFile, record);
  })();
  return { done };
}

/** 孩子端要的那一份:只有带框的项,念法、哪一栏不发;英语课本页的栏目给舞台切朗读的块 */
export function kidWords(r: WordsRecord | null): KidWords {
  if (!r) return { state: 'none', items: [], lines: [] };
  return { state: r.state, ...(r.state === 'done' && !r.mathReview && missingMathText(r) ? { mayRetry: true as const } : {}), items: r.items.flatMap((it) => (it.box ? [{ text: it.text, box: it.box, pick: it.pick }] : [])), lines: r.lines ?? [], ...(r.parts?.length ? { parts: r.parts } : {}) };
}
