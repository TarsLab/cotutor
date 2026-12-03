/** 上架与 chalk check 直接检查烤好的课包，列出播放器实际引用的资源供上架工具取用。 */
import { readFile, realpath, stat } from 'node:fs/promises';
import { basename, join, relative, sep } from 'node:path';
import { parseBundle } from '../../../chalk/bundle.ts';
import { checkScene, type Finding } from '../../../chalk/check.ts';
import { bakeMatches } from '../../../chalk/paint.ts';
import { memberRelativePath } from '../../../schema/member.ts';

function addReferences(node: unknown, files: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    if ((key === 'src' || key === 'audioSrc') && typeof value === 'string') files.add(value);
    else addReferences(value, files);
  }
}

export async function checkBundleProduct(dir: string): Promise<{ findings: Finding[]; files: string[] }> {
  const files = new Set(['scene.json', 'manifest.json', 'bake.json']);
  const findings: Finding[] = [];
  try {
    const [scene, manifest, bake] = await Promise.all([...files].map(n => readFile(join(dir, n), 'utf8').then(t => JSON.parse(t))));
    if (scene?.schema !== 'chalk-scene' || scene.version !== 1 || manifest?.schema !== 'lesson-manifest' || ![1, 2].includes(manifest.version)) throw new Error('课包格式或版本不对');
    const parsed = parseBundle(scene, manifest).scene;
    if (parsed.id !== basename(dir) || !parsed.steps.length) throw new Error('课包编号要与目录一致，并且要有讲解步骤');
    findings.push(...checkScene(parsed).findings);
    if (!bakeMatches(bake, scene)) throw new Error('bake.json 与当前画面不一致，请重新烤课包');
    addReferences(parsed, files);
    const root = await realpath(dir);
    for (const file of files) {
      if (!memberRelativePath(file)) throw new Error('课包引用要用包内相对路径');
      const path = await realpath(join(dir, file));
      if (relative(root, path).split(sep)[0] === '..' || !(await stat(path)).isFile()) throw new Error('缺少包内文件 ' + file);
    }
  } catch (e) { findings.push({ level: 'error', rule: 'bundle', message: e instanceof Error ? e.message : '课包读不出来' }); }
  return { findings, files: [...files] };
}
