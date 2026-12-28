/** 舞台二次连接的回归。用两个按需画笔把公共模块拆碎，核对启动、打开一篇、审稿和封面独立进入的范围。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { bundleStage } = await import(new URL('../scripts/stage-chunks.mjs', import.meta.url).href);
const dir = await mkdtemp(join(tmpdir(), 'cotutor-stage-chunks-'));
try {
  const src = {
    'package.json': '{"type":"module"}',
    'cover.js': 'export const paper = {}',
    'guide-review.js': 'export { paper } from "./cover.js"; export const preview = () => import("./preview.js")',
    'preview.js': 'export { paper } from "./cover.js"',
    'a.js': 'globalThis.loaded.push("a"); export const a = {}',
    'b.js': 'globalThis.loaded.push("b"); export const b = {}',
    'first.js': 'globalThis.loaded.push("first"); export { a } from "./a.js"',
    'second.js': 'globalThis.loaded.push("second"); export { b } from "./b.js"',
    'stage.js': `
      export { paper } from "./cover.js";
      export { a } from "./a.js"; export { b } from "./b.js";
      export const first = () => import("./first.js"), second = () => import("./second.js");
    `,
  };
  for (const [name, contents] of Object.entries(src)) await writeFile(join(dir, name), contents);
  const outdir = join(dir, 'dist');
  await mkdir(outdir);
  const { files, eager } = await bundleStage({
    entryPoints: { stage: join(dir, 'stage.js'), 'guide-review': join(dir, 'guide-review.js'), cover: join(dir, 'cover.js') },
    bundle: true, splitting: true, format: 'esm', minify: true, metafile: true, outdir, chunkNames: 'chunk-[hash]',
  });
  for (const file of files) await writeFile(file.path, file.contents);
  assert.equal(eager.size, 3, '入口、封面共享模块、合并的 a 和 b');
  const load = (name: string) => import(pathToFileURL(join(outdir, name + '.js')).href);
  const loaded: string[] = [];
  Object.assign(globalThis, { loaded });
  const review = await load('guide-review'), cover = await load('cover');
  assert.equal((await review.preview()).paper, cover.paper);
  assert.deepEqual(loaded, []);
  const stage = await load('stage');
  assert.equal(stage.paper, cover.paper);
  assert.deepEqual(loaded, ['a', 'b']);
  assert.equal((await stage.first()).a, stage.a);
  assert.deepEqual(loaded, ['a', 'b', 'first']);
  assert.equal((await stage.second()).b, stage.b);
  assert.deepEqual(loaded, ['a', 'b', 'first', 'second']);
} finally {
  await rm(dir, { recursive: true, force: true });
}
