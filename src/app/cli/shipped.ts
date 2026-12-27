/** 所有出厂件共用的来源记录;修改时保留其他种类的 hash。 */
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { UsageError } from '../workspace.ts';

export const SHIPPED_FILE = '.cotutor/shipped.json';

export const GRADE_AUDIO_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export interface GradeAudioRecord {
  /** 教材所在年级。旧版只支持教学包同年级，读旧记录时用 teachingPack.grade。 */
  grade?: number;
  name: string;
  hash: string;
  bookSha256: string;
  voice: string;
  revision: number;
  count: number;
}

export interface ShippedManifest {
  /** 已安装的出厂教学包，与孩子档案里的当前年级分开。 */
  teachingPack: { grade: number };
  /** 一册原件的每个音色只启用一份已审配音，hash 是对应 manifest.json 的 SHA-256。 */
  gradeAudio?: GradeAudioRecord[];
  /** 出厂 skill(做课包的四个 chalk-* + 本包的机器件)的 hash,与 activity 同一套机制(src/app/cli/skills.ts) */
  skills?: Record<string, { hash: string; version: string }>;
  /** 出厂主题(themes/<name>/)的目录 hash,同一套机制(src/app/cli/themes.ts) */
  themes?: Record<string, { hash: string; version: string }>;
  /** 出厂 activity(agents/<老师>/activities/<名>.md,键是「老师/名」),同一套机制(src/app/cli/activities.ts) */
  activities?: Record<string, { hash: string; version: string }>;
  version: string;
}

export const sha256 = (text: string): string => `sha256:${createHash('sha256').update(text).digest('hex')}`;

export async function readManifest(root: string): Promise<ShippedManifest> {
  let text: string;
  try { text = await readFile(join(root, SHIPPED_FILE), 'utf8'); }
  catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') throw new UsageError(`缺少 ${join(root, SHIPPED_FILE)}，请恢复已安装教学包的出厂记录。`);
    throw err;
  }
  try {
    const raw = JSON.parse(text) as ShippedManifest;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('顶层要是对象');
    if (!raw.teachingPack || !Number.isInteger(raw.teachingPack.grade) || raw.teachingPack.grade < 1 || raw.teachingPack.grade > 6) throw new Error('teachingPack.grade 要是 1–6 的整数');
    if (raw.gradeAudio !== undefined) {
      if (!Array.isArray(raw.gradeAudio)) throw new Error('gradeAudio 要是数组');
      const seen = new Set<string>();
      const hash = (s: unknown) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
      for (const rec of raw.gradeAudio) {
        if (!rec || (rec.grade !== undefined && (!Number.isSafeInteger(rec.grade) || rec.grade < 1 || rec.grade > 6)) ||
            typeof rec.name !== 'string' || !GRADE_AUDIO_NAME.test(rec.name) || !hash(rec.hash) || !hash(rec.bookSha256) ||
            typeof rec.voice !== 'string' || !rec.voice.trim() || !Number.isSafeInteger(rec.revision) || rec.revision < 1 ||
            !Number.isSafeInteger(rec.count) || rec.count < 1) throw new Error('gradeAudio 已审配音记录无效');
        const key = rec.bookSha256 + '/' + rec.voice;
        if (seen.has(key)) throw new Error('gradeAudio 重复指定同一册同一音色');
        seen.add(key);
      }
    }
    for (const key of ['activities', 'skills', 'themes'] as const) {
      const records = raw[key];
      if (records === undefined) continue;
      if (!records || typeof records !== 'object' || Array.isArray(records)) throw new Error(`${key} 要是对象`);
      for (const rec of Object.values(records)) {
        if (!rec || typeof rec.hash !== 'string' || typeof rec.version !== 'string') throw new Error(`${key} 的记录要有 hash 和 version`);
      }
    }
    return { ...raw, version: raw.version ?? '0' };
  } catch (err) {
    throw new UsageError(`${join(root, SHIPPED_FILE)} 出厂记录用不了:${(err as Error).message}。请恢复或修复记录,不会重置 hash 或猜测年级。`);
  }
}

export async function writeManifest(root: string, m: ShippedManifest): Promise<void> {
  const file = join(root, SHIPPED_FILE);
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, `${JSON.stringify({ ...m, _note: '年级教学包、已审配音和出厂文件的来源记录，供安装和更新时核对，机器写入，无需手改' }, null, 2)}\n`);
  await rename(tmp, file);
}
