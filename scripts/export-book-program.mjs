/**
 * node scripts/export-book-program.mjs <输出.html> <局部包.zones.json> ...
 * 把公开的小程序、短句和同一份播放器封进离线网页。原件、教师资料和个人记录不随网页分发。
 */
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { activityIndex } from '../src/memory/textbook-activity-index.ts';
import { walkZones } from '../src/schema/zones.ts';
import { programDefine } from './book-program-build.mjs';

const [out, ...files] = process.argv.slice(2);
if (!out?.endsWith('.html') || !files.length) throw Error('请提供输出 HTML 和至少一个讲稿包');
const programs = [];
for (const file of files) {
  const { content } = parseZonePack(await readFile(file, 'utf8'));
  activityIndex(content, false);
  for (const page of content.pages) walkZones(page.zones, z => {
    const a = z.teacher?.activity;
    if (a?.layout !== 'explore') return;
    for (const part of a.parts) if (part.work?.program)
      programs.push({ title: a.heading, page: page.printed, label: part.work.pages[0], program: part.work.program });
  });
}
if (!programs.length) throw Error('没有可预览的随题程序');
const built = await build({
  entryPoints: [fileURLToPath(new URL('../src/ui/stage/book-program-preview.tsx', import.meta.url))],
  bundle: true, minify: true, write: false, outdir: 'preview', format: 'iife', target: ['es2020', 'safari15'],
  jsx: 'automatic', define: { ...await programDefine(), __COTUTOR_STAGE__: 'true', 'process.env.NODE_ENV': '"production"' },
});
const part = ext => built.outputFiles.find(o => o.path.endsWith(ext)).text;
await writeFile(out, `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; worker-src blob:; connect-src 'none'">
<title>随书互动 · 离线体验</title>
<style>${part('.css')}</style><div id="root"></div>
<script type="application/json" id="programs">${JSON.stringify(programs).replaceAll('<', '\\u003c')}</script>
<script>${part('.js').replace(/<\/script/gi, '<\\/script')}</script></html>`);
console.log(out, programs.length, '份随题程序');
