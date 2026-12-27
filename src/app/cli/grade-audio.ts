/**
 * 年级包只含配音依赖，安装记录属于家庭。doctor 和 refresh 不能因依赖下架、离线或会员过期而撤下已安装的配音。
 * 制作端的目录不得混入公开发行物，smoke 在打包前检查。
 */
import { join } from 'node:path';
import { GradeAudioDependenciesSchema } from '../../schema/grade-audio.ts';
import { GRADE_AUDIO_DIR } from '../../schema/workspace.ts';
import { readAudioPack } from '../grade-audio.ts';
import { fileStat, readOptional } from '../member/files.ts';
import type { GradePack } from './grades.ts';
import { readManifest } from './shipped.ts';

export async function gradeAudioCatalog(pack: GradePack) {
  const raw = await readOptional(join(pack.dir, 'grade-audio.json'));
  return GradeAudioDependenciesSchema.parse(raw === undefined ? [] : raw);
}

export async function checkGradeAudio(root: string) {
  const { gradeAudio = [], teachingPack } = await readManifest(root);
  const base = join(root, GRADE_AUDIO_DIR);
  return Promise.all(gradeAudio.map(async rec => {
    const { name, revision, count } = rec;
    const dir = join(base, rec.hash);
    const valid = await (async () => {
      if (!(await fileStat(base))?.isDirectory()) return false;
      const { manifest, hash } = await readAudioPack(dir, rec.grade ?? teachingPack.grade);
      return hash === rec.hash && manifest.revision === revision && manifest.items.length === count &&
        manifest.voice === rec.voice && manifest.bookSha256 === rec.bookSha256;
    })().catch(() => false);
    return { name, valid, note: '第 ' + revision + ' 版，' + count + ' 处' };
  }));
}
