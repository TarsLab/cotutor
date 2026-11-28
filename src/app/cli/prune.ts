/** 离线清理 workspace 的运行记录。会话以索引的本地日为准，一天的轮次、通话附件一起移除。 */
import { randomUUID } from 'node:crypto';
import { lstat, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { localDate } from '../../shared/time.ts';
import { EVALS_DIR } from '../replay.ts';
import { UsageError } from '../workspace.ts';

const missing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === 'ENOENT';

async function entries(dir: string) {
  try {
    if (!(await lstat(dir)).isDirectory()) throw new UsageError(`运行记录目录不是普通目录：${dir}`);
    return await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (missing(error)) return [];
    throw error;
  }
}

// 旧运行时的记录没有日期文件名。只有整份文件的最后写入也早于边界，才能一起清掉。
async function retiredLogs(dir: string, cutoff: string, gone: string[]) {
  for (const item of await entries(dir)) {
    const path = join(dir, item.name);
    if (item.isDirectory()) await retiredLogs(path, cutoff, gone);
    else if (item.isFile() && item.name.endsWith('.jsonl') && localDate((await lstat(path)).mtime) < cutoff) gone.push(path);
  }
}

export function checkCutoff(date: string | undefined): string {
  if (!date || !/^\d{4}-\d\d-\d\d$/.test(date) || localDate(new Date(date + 'T12:00:00')) !== date || date > localDate(new Date())) {
    throw new UsageError('请给保留的第一天（YYYY-MM-DD，最晚今天）');
  }
  return date;
}

/** 调用方保证 workspace 停写。只枚举应用自己的记录目录，预检完所有日期后才改文件，可重复运行。 */
export async function pruneHistory(root: string, cutoff: string, apply: boolean) {
  checkCutoff(cutoff);
  const gone: string[] = [];
  for (const area of ['conversations', EVALS_DIR]) {
    const dir = join(root, area);
    for (const tutor of await entries(dir)) {
      if (!tutor.isDirectory()) continue;
      for (const item of await entries(join(dir, tutor.name))) {
        const path = join(dir, tutor.name, item.name);
        if (area === EVALS_DIR && tutor.name === 'activity-eval') {
          if (!item.isFile() || !/-\d{4}-\d\d-\d\dT[\d-]+Z\.json$/.test(item.name)) continue;
          const { at } = JSON.parse(await readFile(path, 'utf8'));
          if (typeof at !== 'string' || !Number.isFinite(Date.parse(at))) throw new UsageError(`评测时间读不出来：${path}`);
          if (localDate(new Date(at)) < cutoff) gone.push(path);
        } else if ((item.isFile() || (item.isDirectory() && /\.(?:live|cards)$/.test(item.name))) && /^\d{4}-\d\d-\d\d\./.test(item.name) && item.name.slice(0, 10) < cutoff) {
          gone.push(path);
        }
      }
    }
  }
  const state = join(root, '.cotutor');
  const files = await entries(state);
  await retiredLogs(join(state, 'qwen'), cutoff, gone);
  for (const item of await entries(join(state, 'board'))) {
    const path = join(state, 'board', item.name);
    if (item.isFile() && /^[a-z0-9-]+-[0-9a-f]+\.md$/.test(item.name) && localDate((await lstat(path)).mtime) < cutoff) gone.push(path);
  }
  const serveLog = join(state, 'serve.log');
  if (files.some((item) => item.name === 'serve.log' && item.isFile()) && localDate((await lstat(serveLog)).mtime) < cutoff) gone.push(serveLog);
  for (const item of await entries(join(state, 'kid-log'))) {
    if (item.isFile() && /^\d{4}-\d\d-\d\d\.jsonl$/.test(item.name) && item.name.slice(0, 10) < cutoff) gone.push(join(state, 'kid-log', item.name));
  }
  const voice = join(state, 'voice-diag.jsonl');
  let voiceRows = 0;
  if (files.some((f) => f.name === 'voice-diag.jsonl' && f.isFile())) {
    const source = await readFile(voice, 'utf8');
    const kept = source.split(/(?<=\n)/).filter((line) => {
      if (!line.trim()) return true;
      const { at } = JSON.parse(line);
      if (typeof at !== 'string' || !Number.isFinite(Date.parse(at))) throw new UsageError(`语音诊断时间读不出来：${voice}`);
      if (localDate(new Date(at)) >= cutoff) return true;
      voiceRows++;
      return false;
    });
    if (apply && voiceRows) {
      const temp = voice + '.' + randomUUID() + '.tmp';
      try {
        await writeFile(temp, kept.join(''), { flag: 'wx', mode: (await lstat(voice)).mode & 0o777 });
        if (await readFile(voice, 'utf8') !== source) throw new UsageError('语音诊断还在写入，停下服务再清理');
        await rename(temp, voice);
      } finally { await rm(temp, { force: true }); }
    }
  }
  if (apply) for (const path of gone) await rm(path, { recursive: true, force: true });
  return { cutoff, entries: gone.length, voiceRows, applied: apply };
}
