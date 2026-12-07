/**
 * 听写的存放:workspace 根的 dictation/<id>.json,一次听写一个文件;孩子的笔迹整个不进 git(目录里放一份 .gitignore)。
 * id = 开始的时刻 YYYY-MM-DD-HHMM,同一分钟再开加 -2、-3。先写临时文件再换名,页面轮询读不到半截。
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DictationWord } from '../../schema/dictation.ts';
import type { CharJudge, InkPoint } from './match.ts';
import type { PhotoItem } from '../photo-words/recognize.ts';

export const ID_RE = /^\d{4}-\d{2}-\d{2}-\d{4}(?:-\d{1,2})?$/;

/** 擦掉的一笔:什么时候擦的(离开始多少毫秒,撤销、擦掉、点「给答案」清掉的都算) */
export interface InkGone {
  t: number;
  pts: InkPoint[];
}

/** 一个格里写的:留下来的笔,撤销 / 擦掉了几次;擦掉的笔另记在 gone(录像里在擦的那一刻消失;老数据没有) */
export interface CharInk {
  strokes: InkPoint[][];
  undos: number;
  gone?: InkGone[];
  /** 写之前点了「不会写,给答案」,看了笔顺照着描红写的 */
  revealed?: boolean;
}

/** 一个词写的一遍 */
export interface Attempt {
  at: string;
  chars: CharInk[];
  judges: CharJudge[];
}

/**
 * 孩子做的事,录像按它排时间:
 * 写的时候 show 出了这个词、say 老师念了一遍(n 第几遍)、again 点了再念、reveal 点了「给答案」(服务端记)、order 看了一遍笔顺、done 写好了这个字;
 * 对答案时 strokeOrder 点开一个字逐笔看、rewrite 问了再写一遍点「好」、self 自己说「我想再写」。
 * 录像要的:trace 给答案后换成照着写(看笔顺放完或落笔,老记录是点「我来写」)、open 点听写本上的一格回去改、close 从逐笔看 / 再写一遍回到对一对、
 * view 屏幕多大(w、h,进页面与转屏)与写字格的档(pad,换档也记)、away / back 切到别处 / 回来。
 */
export const EVENT_KINDS = ['show', 'say', 'again', 'reveal', 'order', 'done', 'strokeOrder', 'rewrite', 'self', 'trace', 'open', 'close', 'view', 'away', 'back'] as const;
export interface DictationEvent {
  /** 服务端收到的时刻 */
  at: string;
  /** 孩子端的时刻:离这次听写开始(startedAt)多少毫秒,和笔迹的点同一个尺子;老数据没有 */
  t?: number;
  kind: (typeof EVENT_KINDS)[number];
  word: number;
  char?: number;
  /** say 是第几遍 */
  n?: number;
  /** view:孩子屏幕的 CSS 尺寸 */
  w?: number;
  h?: number;
  /** view:写字格的档(l 铺满 / m 500 / s 380);老数据没有,按 l */
  pad?: 'l' | 'm' | 's';
}

export interface Session {
  id: string;
  /** 拍照开始的:哪张照片(dictation/photos/<photo>.jpg)、照片上认出的课名 */
  photo?: string;
  lesson?: string | null;
  /** 从课本书后的表里挑的(听写页的「选一课」):哪张表、哪一行(src/memory/textbook-words.ts 的 key)、印的编号、那张表在第几页 */
  book?: DictationBook;
  tutor: string | null;
  /** 英文单词听写(一个单词一个四线三格,不逐字母比);汉字的不写 */
  lang?: 'en';
  words: DictationWord[];
  startedAt: string;
  /** 第一遍:一个词一项,还没写的 null */
  first: (Attempt | null)[];
  /** 交了、开始对答案的时刻;之后第一遍不能改 */
  checkedAt: string | null;
  /** 对答案时问了「这个再写一遍?」的词 */
  asked: number[];
  /** 再写的:一个词可以写几遍;trace = 照着课本「我会写」那样描红写的一遍(不算再写,家长端、对一对看的是没描红的那遍) */
  rewrites: { word: number; self: boolean; trace?: true; attempt: Attempt }[];
  events: DictationEvent[];
  doneAt: string | null;
}

export interface DictationBook {
  /** 选课时服务端核对过的 PDF 文件名。旧听写没有册名。 */
  file?: string;
  table: 'ci' | 'zi';
  key: string;
  no: string;
  printed: number | null;
}

export const rootOf = (wsRoot: string): string => join(wsRoot, 'dictation');
const fileOf = (wsRoot: string, id: string): string => join(rootOf(wsRoot), `${id}.json`);

const GITIGNORE = '# 听写的数据(孩子的笔迹)不进 git\n*\n';

async function ensureRoot(wsRoot: string): Promise<void> {
  await mkdir(rootOf(wsRoot), { recursive: true });
  const f = join(rootOf(wsRoot), '.gitignore');
  if ((await readFile(f, 'utf8').catch(() => null)) !== GITIGNORE) await writeFile(f, GITIGNORE);
}

let tmpSeq = 0;
export async function writeSession(wsRoot: string, s: Session): Promise<void> {
  await ensureRoot(wsRoot);
  const file = fileOf(wsRoot, s.id);
  // 临时文件各取各的名:同一次听写同时写两回(并发的请求)不能抢同一个临时文件
  const tmp = `${file}.${process.pid}.${++tmpSeq}.tmp`;
  await writeFile(tmp, `${JSON.stringify(s)}\n`);
  await rename(tmp, file);
}

export async function readSession(wsRoot: string, id: string): Promise<Session | null> {
  if (!ID_RE.test(id)) return null;
  try {
    const session = JSON.parse(await readFile(fileOf(wsRoot, id), 'utf8')) as Session & { home?: unknown; n?: unknown };
    delete session.home;
    delete session.n;
    return session;
  } catch {
    return null;
  }
}

/** 全部听写,新的在前 */
export async function listSessions(wsRoot: string): Promise<Session[]> {
  const names = await readdir(rootOf(wsRoot)).catch(() => [] as string[]);
  const ids = names.filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).filter((id) => ID_RE.test(id));
  const out: Session[] = [];
  for (const id of ids.sort().reverse()) {
    const s = await readSession(wsRoot, id);
    if (s) out.push(s);
  }
  return out;
}

/** 单词本一张照片一行。原词取第一次拍照选的词；重听写沿用同一张照片，只更新这一行能接着写的进度。 */
export function wordBookRows(sessions: Session[], tutor: string | null, today: string) {
  const rows = new Map<string, { id: string; day: string; photo: string; words: string[]; resume: { id: string; next: number } | null }>();
  const mine = sessions.filter((s) => s.lang === 'en' && s.photo && s.tutor === tutor);
  mine.sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id, 'en', { numeric: true }));
  for (const s of mine) {
    const photo = s.photo!;
    const day = s.id.slice(0, 10);
    const row = rows.get(photo) ?? { id: s.id, day, photo, words: s.words.map((w) => w.chars), resume: null };
    row.resume = day === today && !s.doneAt ? { id: s.id, next: s.first.findIndex((w) => !w) } : null;
    rows.set(photo, row);
  }
  return [...rows.values()];
}

const p2 = (n: number): string => String(n).padStart(2, '0');

/** 新 id:日期-时分;同一分钟已经有了(taken)加 -2、-3 */
export function newId(wsRoot: string, now: Date, taken: (id: string) => boolean = (id) => existsSync(fileOf(wsRoot, id))): string {
  const base = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}-${p2(now.getHours())}${p2(now.getMinutes())}`;
  let id = base;
  for (let k = 2; taken(id); k++) id = `${base}-${k}`;
  return id;
}

export async function createSession(wsRoot: string, init: { tutor: string | null; words: DictationWord[]; photo?: string; lesson?: string | null; book?: DictationBook; lang?: 'en' }, now: Date): Promise<Session> {
  await ensureRoot(wsRoot);
  const s: Session = { id: newId(wsRoot, now), ...init, startedAt: now.toISOString(), first: init.words.map(() => null), checkedAt: null, asked: [], rewrites: [], events: [], doneAt: null };
  await writeSession(wsRoot, s);
  return s;
}

// ---- 拍照认词表:dictation/photos/<id>.jpg 与 <id>.json(认的进度与结果) ----

export interface PhotoRecord {
  id: string;
  at: string;
  /** running 正在认(items 是已经认出的)/ done 认完 / failed 没认成(error 说为什么,items 是失败前认出的) */
  state: 'running' | 'done' | 'failed';
  items: PhotoItem[];
  lesson: string | null;
  /** 正文全文:一行一个字符串,词之间空一格(孩子端能点着加词) */
  full: string[];
  error?: string;
  model?: string;
  ms?: number;
  /** 认的是英文单词(英语老师卡上的拍照听写) */
  lang?: 'en';
}

export const photosDir = (wsRoot: string): string => join(rootOf(wsRoot), 'photos');
export const photoFile = (wsRoot: string, id: string): string => join(photosDir(wsRoot), `${id}.jpg`);

export async function writePhotoRecord(wsRoot: string, r: PhotoRecord): Promise<void> {
  const file = join(photosDir(wsRoot), `${r.id}.json`);
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(r)}\n`);
  await rename(tmp, file);
}

export async function readPhotoRecord(wsRoot: string, id: string): Promise<PhotoRecord | null> {
  if (!ID_RE.test(id)) return null;
  try {
    return JSON.parse(await readFile(join(photosDir(wsRoot), `${id}.json`), 'utf8')) as PhotoRecord;
  } catch {
    return null;
  }
}

/** 存一张照片,开一份 running 的记录 */
export async function createPhoto(wsRoot: string, data: Buffer, now: Date, lang?: 'en'): Promise<PhotoRecord> {
  await ensureRoot(wsRoot);
  await mkdir(photosDir(wsRoot), { recursive: true });
  const id = newId(wsRoot, now, (x) => existsSync(photoFile(wsRoot, x)));
  await writeFile(photoFile(wsRoot, id), data);
  const r: PhotoRecord = { id, at: now.toISOString(), state: 'running', items: [], lesson: null, full: [], ...(lang ? { lang } : {}) };
  await writePhotoRecord(wsRoot, r);
  return r;
}
