/**
 * 安装一套会员内容。每个部件在目标盘旁边暂存，来源记录也参与同一笔提交。
 * 持有 SQLite 的进程锁期间才换目录。进程中断后，下一次 pull 或 serve 照日志恢复上一套完整内容。
 */
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { cp, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, rmdir } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MEMBER_DIRS, MemberSourcesSchema, MemberTransactionSchema, type MemberTransaction, memberPartPath, memberPathKey, memberRelativePath, type MemberDownload, type MemberPart, type MemberSources } from '../../schema/member.ts';
import type { Workspace } from '../../schema/workspace.ts';
import { lineDiff } from '../cli/tutors.ts';
import { fileStat, readOptional, writeJson } from './files.ts';

const inside = (root: string, path: string): boolean => path === root || path.startsWith(root + sep);
const meta = (ws: Workspace) => join(ws.root, '.cotutor');
const journalFile = (ws: Workspace) => join(meta(ws), 'member-transaction.json');
const rootOf = (ws: Workspace, kind: MemberPart['kind']) => kind === 'workbook' ? ws.paths.workbooks : ws.dirs[MEMBER_DIRS[kind]];
type Entry = MemberTransaction['entries'][number];

function locations(ws: Workspace, tx: string, e: Entry, index: number) {
  const target = e.kind === 'sources' ? join(meta(ws), 'member-items.json') : join(rootOf(ws, e.kind), e.name);
  const scratch = join(dirname(target), '.member-' + tx + '-' + index);
  return { target, scratch, staged: join(scratch, 'new'), old: join(scratch, 'old') };
}

async function finish(ws: Workspace, txn: MemberTransaction): Promise<void> {
  for (let i = txn.entries.length - 1; i >= 0; i--) {
    const e = txn.entries[i];
    const paths = locations(ws, txn.tx, e, i);
    if (txn.phase === 'moving') {
      if (await fileStat(paths.old)) {
        await rm(paths.target, { recursive: true, force: true });
        await rename(paths.old, paths.target);
      } else if (!e.existed && !(await fileStat(paths.staged))) {
        await rm(paths.target, { recursive: true, force: true });
      }
    }
  }
  // 全部回退后再清暂存。若回退中途退出，旧目录仍在或已回到原位，可以再次恢复。
  for (const [i, e] of txn.entries.entries()) await rm(locations(ws, txn.tx, e, i).scratch, { recursive: true, force: true });
  await rm(journalFile(ws), { force: true });
}

export async function withMemberInstallLock<T>(ws: Workspace, run: () => Promise<T>, busy?: () => T): Promise<T> {
  await mkdir(meta(ws), { recursive: true });
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(meta(ws), 'member-install.sqlite'));
  try {
    try { db.exec('BEGIN IMMEDIATE'); }
    catch (e) {
      if ((e as { errcode?: number }).errcode !== 5) throw e;
      if (busy) return busy();
      throw new Error('这个孩子正在安装另一套内容，请稍后重试。');
    }
    const pending = await readOptional(journalFile(ws));
    if (pending !== undefined) await finish(ws, MemberTransactionSchema.parse(pending));
    return await run();
  } finally { db.close(); }
}
export async function recoverMemberInstall(ws: Workspace): Promise<void> {
  if (await fileStat(journalFile(ws))) await withMemberInstallLock(ws, async () => {}, () => undefined);
}

/** 以前的 sandbox 可以直接读家庭共用目录。首次安装时给副本拍一份快照，并让后续首页和命令都读它。 */
async function isolateWorkbooks(ws: Workspace): Promise<void> {
  if (!ws.sandbox) return;
  const box = await realpath(ws.root);
  const source = ws.paths.workbooks;
  const actual = await realpath(source).catch(() => resolve(source));
  if (inside(box, actual)) return;
  const dir = await mkdtemp(join(meta(ws), 'member-workbooks-'));
  try {
    if (await fileStat(source)) await cp(source, dir, { recursive: true, dereference: true });
    const config = JSON.parse(await readFile(ws.files.config, 'utf8'));
    config.paths = { ...config.paths, workbooks: dir };
    await writeJson(ws.files.config, config);
    ws.paths.workbooks = dir;
  } catch (e) { await rm(dir, { recursive: true, force: true }); throw e; }
}

function sourcePrefix(ws: Workspace, kind: MemberPart['kind']): string {
  if (kind !== 'workbook') return MEMBER_DIRS[kind] + '/';
  if (!inside(ws.paths.vault, ws.paths.workbooks)) return 'workbooks:';
  const dir = relative(ws.paths.vault, ws.paths.workbooks).split(sep).join('/');
  return 'vault:' + (dir ? dir + '/' : '');
}

export async function readMemberSources(ws: Workspace): Promise<MemberSources> {
  const record = await readOptional(join(meta(ws), 'member-items.json'));
  return MemberSourcesSchema.parse(record === undefined ? { items: {} } : record);
}

/** 来源记录只存相对文件名。老安装也能用它找回视频、动画和实际练习册目录中的部件。 */
export function recordedMemberParts(ws: Workspace, files: Record<string, string>): MemberPart[] {
  const parts: MemberPart[] = [];
  for (const kind of Object.keys(MEMBER_DIRS) as MemberPart['kind'][]) {
    const prefix = sourcePrefix(ws, kind);
    const names = new Set<string>();
    for (const key of Object.keys(files)) {
      if (!key.startsWith(prefix)) continue;
      const rel = key.slice(prefix.length);
      if (!memberRelativePath(rel) || !rel.includes('/')) throw new Error('来源记录中的路径不合规。');
      names.add(rel.split('/')[0]);
    }
    for (const name of names) parts.push({ kind, name });
  }
  return parts;
}

/** 下载其他部件时家长仍可能编辑原目录。换入前重对目录树，连自添的文件也要保留。 */
async function treeStamp(root: string): Promise<string | null> {
  if (!(await fileStat(root))) return null;
  const hash = createHash('sha256');
  async function visit(rel: string): Promise<void> {
    const path = join(root, rel);
    const s = await lstat(path, { bigint: true });
    hash.update(JSON.stringify([rel, String(s.ino), String(s.size), String(s.ctimeNs), String(s.mtimeNs)]));
    if (s.isDirectory()) for (const name of (await readdir(path)).sort()) await visit(join(rel, name));
  }
  await visit('');
  return hash.digest('hex');
}

async function digest(file: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const buf of createReadStream(file)) hash.update(buf);
  return 'sha256:' + hash.digest('hex');
}
async function download(file: MemberDownload['files'][number], path: string, fetchFile: FetchFile): Promise<void> {
  const res = await fetchFile(file.url);
  if (!res.ok || !res.body) throw new Error('文件下载失败，请重新下载这一套。');
  await mkdir(dirname(path), { recursive: true });
  let bytes = 0;
  const hash = createHash('sha256');
  const check = new Transform({ transform(chunk: Buffer, _encoding, next) {
    bytes += chunk.length;
    if (bytes > file.size) { next(new Error('下载的文件超过清单大小。')); return; }
    hash.update(chunk); next(null, chunk);
  } });
  await pipeline(Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]), check, createWriteStream(path, { flags: 'wx' }));
  if (bytes !== file.size || 'sha256:' + hash.digest('hex') !== file.sha256) throw new Error('文件大小或 SHA-256 不符：' + file.path);
}
type FetchFile = (url: string) => Promise<Response>;

async function localFile(base: string, rel: string): Promise<string | null> {
  let path = base;
  for (const segment of rel.split('/')) {
    path = join(path, segment);
    if ((await fileStat(path))?.isSymbolicLink()) throw new Error('请先移开部件中指向别处的链接：' + rel);
  }
  const st = await fileStat(path);
  if (st && !st.isFile()) throw new Error('文件位置已经有目录：' + rel);
  return st ? digest(path) : null;
}

export interface MemberDifference { local: string | null; incoming: string | null; lines?: string[] }

/** 二进制和长 JSON 只比摘要。短讲稿与练习册沿用 refresh 的逐行差异。 */
async function difference(dest: string, incoming: string, local: string | null, file?: MemberDownload['files'][number]): Promise<MemberDifference> {
  const result: MemberDifference = { local, incoming: file?.sha256 ?? null };
  if (!local || !file || !/\.(md|json)$/i.test(dest) || file.size > 65536 || (await fileStat(dest))!.size > 65536) return result;
  const [a, b] = await Promise.all([readFile(dest, 'utf8'), readFile(incoming, 'utf8')]);
  if (a.split('\n').length * b.split('\n').length <= 250000) result.lines = lineDiff(a, b).slice(0, 40);
  return result;
}

export async function installMemberItem(ws: Workspace, manifest: MemberDownload, force: boolean, fetchFile: FetchFile) {
  return withMemberInstallLock(ws, async () => {
    const { item, files } = manifest;
    if (item.parts.some(p => p.kind === 'workbook') || ws.sandbox) await isolateWorkbooks(ws);
    const sources = await readMemberSources(ws);
    const previous = sources.items[item.id];
    if (previous && previous.version > item.version) throw new Error('这里已经装了更新的版本。');
    const before = previous?.files ?? {};
    const parts = [...item.parts];
    for (const old of recordedMemberParts(ws, before)) {
      if (!parts.some(p => p.kind === old.kind && p.name === old.name)) parts.push(old);
    }
    const stamps = new Map<string, string | null>();
    const txn: MemberTransaction = { tx: randomUUID(), phase: 'preparing', entries: [] };
    for (const part of parts) {
      const root = rootOf(ws, part.kind);
      await mkdir(root, { recursive: true });
      if (ws.sandbox && !inside(await realpath(ws.root), await realpath(root))) throw new Error('试用只能写入副本。');
      const existing = await fileStat(join(root, part.name));
      const prefix = sourcePrefix(ws, part.kind) + part.name + '/';
      const owned = Object.keys(before).some(k => k.startsWith(prefix));
      if (Object.entries(sources.items).some(([id, other]) => id !== item.id && Object.keys(other.files).some(k => memberPathKey(k).startsWith(memberPathKey(prefix))))) throw new Error('其他一套内容已经使用目录 ' + part.name);
      if (existing && (!owned || !existing.isDirectory())) throw new Error('已有同名目录，请先改名或移开：' + part.name);
      if (part.kind !== 'workbook') {
        const other = part.kind === 'bundle' ? 'lecture' : 'bundle';
        const retiring = parts.some(p => p.kind === other && p.name === part.name) && !item.parts.some(p => p.kind === other && p.name === part.name);
        if (!retiring && item.parts.some(p => p.kind === part.kind && p.name === part.name) && await fileStat(join(rootOf(ws, other), part.name))) throw new Error('已有同编号的小课堂：' + part.name);
      }
      const target = join(root, part.name);
      const stamp = await treeStamp(target);
      if (!!existing !== (stamp !== null)) throw new Error('本机目录有变动，请重新安装。');
      stamps.set(target, stamp);
      txn.entries.push({ ...part, existed: !!existing });
    }
    txn.entries.push({ kind: 'sources', name: 'member-items.json', existed: !!await fileStat(join(meta(ws), 'member-items.json')) });
    const kept: string[] = [], backups: string[] = [];
    const differences: Record<string, MemberDifference> = {};
    const hashes: Record<string, string> = {};
    await writeJson(journalFile(ws), txn);
    try {
      for (const [index, entry] of txn.entries.entries()) {
        const { target, scratch, staged } = locations(ws, txn.tx, entry, index);
        await mkdir(scratch);
        if (entry.kind === 'sources') {
          sources.items[item.id] = { title: item.title, version: item.version, pulledAt: new Date().toISOString(), files: hashes };
          await writeJson(staged, sources);
          continue;
        }
        const wire = memberPartPath({ kind: entry.kind, name: entry.name }) + '/';
        const prefix = sourcePrefix(ws, entry.kind) + entry.name + '/';
        const incoming = new Map(files.filter(f => f.path.startsWith(wire)).map(f => [f.path.slice(wire.length), f]));
        for (const [rel, f] of incoming) await download(f, join(scratch, 'incoming', rel), fetchFile);
        if (entry.existed) await cp(target, staged, { recursive: true, verbatimSymlinks: true });
        else await mkdir(staged);
        const oldPaths = Object.keys(before).filter(k => k.startsWith(prefix)).map(k => k.slice(prefix.length));
        for (const rel of new Set([...incoming.keys(), ...oldPaths])) {
          const f = incoming.get(rel), key = prefix + rel, dest = join(staged, rel);
          const current = await localFile(staged, rel);
          if (f) hashes[key] = f.sha256;
          if (current === (f?.sha256 ?? null)) continue;
          if (current !== (before[key] ?? null)) {
            if (!force) {
              kept.push(key);
              differences[key] = await difference(dest, join(scratch, 'incoming', rel), current, f);
              continue;
            }
            if (current) {
              let bak = dest + '.bak';
              for (let n = 1; await fileStat(bak); n++) bak = dest + '.' + n + '.bak';
              await rename(dest, bak);
              backups.push(prefix + relative(staged, bak).split(sep).join('/'));
            }
          }
          if (!f) {
            await rm(dest, { force: true });
            for (let parent = dirname(dest); parent !== staged; parent = dirname(parent)) {
              try { await rmdir(parent); }
              catch (e) { if (['ENOTEMPTY', 'EEXIST', 'ENOENT'].includes((e as NodeJS.ErrnoException).code ?? '')) break; throw e; }
            }
          } else {
            await mkdir(dirname(dest), { recursive: true });
            await rename(join(scratch, 'incoming', rel), dest);
          }
        }
        if (!incoming.size) {
          if (!(await readdir(staged)).length) await rm(staged, { recursive: true });
          else if (entry.kind !== 'workbook' && item.parts.some(p => p.kind !== 'workbook' && p.name === entry.name)) throw new Error('同编号的小课堂还有本机文件，请先移开：' + entry.name);
        }
      }
      for (const [path, stamp] of stamps) {
        if (await treeStamp(path) !== stamp) throw new Error('下载期间本机目录有变动，已保留修改，请重新安装。');
      }
      txn.phase = 'moving';
      await writeJson(journalFile(ws), txn);
      for (const [index, entry] of txn.entries.entries()) {
        const { target, old, staged } = locations(ws, txn.tx, entry, index);
        if (entry.existed) await rename(target, old);
        if (await fileStat(staged)) await rename(staged, target);
      }
      await writeJson(journalFile(ws), { ...txn, phase: 'done' });
      txn.phase = 'done';
    } finally { await finish(ws, txn); }
    return { kept, differences, backups };
  });
}
