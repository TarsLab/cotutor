/**
 * 舞台包:src/ui/stage/(React + 课包的画面 src/ui/stage/chalk/ + excalidraw)→ dist/stage/stage.js + chunk-*.js + stage.css + index.html(esbuild);
 * 另一个入口 cover.js(src/ui/stage/pdf.ts)是孩子端首页画课本封面的那一小块。
 * 字体进包(2026-11-07 起):excalidraw 的字体拷到 dist/stage/fonts/,index.html 把 EXCALIDRAW_ASSET_PATH 指到 /stage/。
 * 这样运行时不要 excalidraw、react、react-dom 这几个包(它们只在打包时用,在 devDependencies):装 cotutor 从 275 个包变 15 个、346 MB 变 123 MB,
 * Windows 上第一次装从 3 分钟变 1 分钟;画板、小课堂、做课包在两种装法下逐项一样(实测过)。
 * react / react-dom / excalidraw 强制解析到本包的 node_modules(不钉住的话,link 进来的包会打进两份 React)。
 * src/chalk 的模块没有副作用(package.json 的 sideEffects 只认 css):舞台只用 assembleBundle,zod 与场景契约整个摇掉,首屏不带。
 *
 * **splitting: true**(2026-09-11):整包 8 MB,但其中 mermaid / cytoscape / katex 这些是 excalidraw
 * 自己用 `import()` 懒加载的,不拆就被 esbuild 全部内联进一个文件,开个场景卡也得先下 8 MB。
 * 拆开之后打开舞台只要 stage.js + 它静态依赖的那几个 chunk(约 1.3 MB),其余按需取;
 * chunk 是 stage.js 的相对 import,
 * 服务端 `/stage/<文件>` 本来就整目录给(src/app/http/stage.ts),不用另配路由。
 *
 * pdf.js(课本)原样拷进 dist/stage/pdf/,不进 stage.js:只有铺课本时才取。
 *
 * 跑法:pnpm run build:stage(prepublishOnly 也跑);开发时缺了 doctor 点名。
 */
import { build } from 'esbuild';
import { programDefine } from './book-program-build.mjs';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pkgDir = (name) => join(root, 'node_modules', name);
const out = join(root, 'dist', 'stage');
await mkdir(out, { recursive: true });
const t0 = Date.now();
const r = await build({
  // cover.js:孩子端首页画课本封面用的那一小块(src/ui/stage/pdf.ts),不带 React、excalidraw
  entryPoints: { 'guide-review': join(root, 'src', 'ui', 'stage', 'guide-review.tsx'), stage: join(root, 'src', 'ui', 'stage', 'main.tsx'), cover: join(root, 'src', 'ui', 'stage', 'pdf.ts') },
  bundle: true,
  outdir: out,
  entryNames: '[name]',
  chunkNames: 'chunk-[hash]',
  splitting: true,
  format: 'esm',
  target: ['es2020', 'safari15'],
  minify: true,
  sourcemap: false,
  jsx: 'automatic',
  define: { ...await programDefine(), __COTUTOR_STAGE__: 'true', 'process.env.NODE_ENV': '"production"', 'process.env.IS_PREACT': '"false"' },
  loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file', '.svg': 'dataurl', '.png': 'dataurl' },
  alias: { react: pkgDir('react'), 'react-dom': pkgDir('react-dom'), '@excalidraw/excalidraw': pkgDir('@excalidraw/excalidraw') },
  logLevel: 'warning',
  metafile: true,
});
await writeFile(
  join(out, 'index.html'),
  `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>stage</title>
<script>window.EXCALIDRAW_ASSET_PATH = '/stage/';</script>
<link rel="stylesheet" href="/kid/theme.css">
<link rel="stylesheet" href="/stage/stage.css">
<div id="root"></div>
<script type="module" src="/stage/stage.js"></script>
</html>
`,
);
// 字体:运行时从这里给(src/app/http/stage.ts 的 fontsDir),不再找 node_modules 里的 excalidraw
await rm(join(out, 'fonts'), { recursive: true, force: true });
await cp(join(pkgDir('@excalidraw/excalidraw'), 'dist', 'prod', 'fonts'), join(out, 'fonts'), { recursive: true });
// pdf.js(课本做底,2026-11-14):不打进 stage.js,原样拷到 dist/stage/pdf/。舞台铺课本时才 import('/stage/pdf/pdf.min.mjs'),
// 服务端读课本的文字层也用这一份(src/memory/textbook-pdf.ts 的 loadPdfjs);pdfjs-dist 只在 devDependencies,装 cotutor 不带它
const pdfOut = join(out, 'pdf');
await rm(pdfOut, { recursive: true, force: true });
await mkdir(pdfOut, { recursive: true });
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) await cp(join(pkgDir('pdfjs-dist'), 'legacy', 'build', f), join(pdfOut, f));
await cp(join(pkgDir('pdfjs-dist'), 'cmaps'), join(pdfOut, 'cmaps'), { recursive: true });
await cp(join(pkgDir('pdfjs-dist'), 'standard_fonts'), join(pdfOut, 'standard_fonts'), { recursive: true });
// 统编语文圆标需要 JBIG2，带 ICC 配置的数学原图还要用 QCMS 转成屏幕颜色。
await mkdir(join(pdfOut, 'wasm'));
for (const f of ['jbig2.wasm', 'jbig2_nowasm_fallback.js', 'openjpeg.wasm', 'openjpeg_nowasm_fallback.js',
  'qcms_bg.wasm', 'LICENSE_QCMS', 'LICENSE_PDFJS_QCMS',
  'LICENSE_JBIG2', 'LICENSE_PDFJS_JBIG2', 'LICENSE_OPENJPEG', 'LICENSE_PDFJS_OPENJPEG']) await cp(join(pkgDir('pdfjs-dist'), 'wasm', f), join(pdfOut, 'wasm', f));
// 打开舞台立刻要下的 = 入口 + 它的静态 import 链(其余 chunk 由 excalidraw 与做课包的 import() 按需取)
const outs = r.metafile.outputs;
// 旧版跟学讲词和老师端判题依据只供家庭服务还原旧课，不能随舞台入口或按需分片交付。
for (const output of Object.values(outs)) {
  for (const [file, info] of Object.entries(output.inputs)) {
    if (!info.bytesInOutput) continue;
    if (file.endsWith('book-illustration-legacy.ts')) throw new Error('舞台包含旧包判题依据 ' + file);
    if (/book-[\w-]+-v36\.(json|ts)$/.test(file)) throw new Error('舞台包含旧版讲词 ' + file);
  }
}
const entry = Object.keys(outs).find((f) => outs[f].entryPoint?.endsWith('main.tsx'));
const eager = new Set();
const walk = (f) => {
  if (!f || eager.has(f) || !outs[f]) return;
  eager.add(f);
  for (const im of outs[f].imports ?? []) if (im.kind === 'import-statement') walk(im.path);
};
walk(entry);
for (const f of Object.keys(outs)) if (f.endsWith('.css')) eager.add(f);
const kb = (b) => `${(b / 1024).toFixed(0)}K`;
const sum = (files) => files.reduce((n, f) => n + outs[f].bytes, 0);
const js = Object.keys(outs).filter((f) => f.endsWith('.js'));
console.log(
  `build:stage ${((Date.now() - t0) / 1000).toFixed(1)}s\n` +
    `  入口与首屏:${[...eager].map((f) => `${f.replace(/^.*dist\//, 'dist/')} ${kb(outs[f].bytes)}`).join(' + ')}\n` +
    `  = 打开舞台先下 ${kb(sum([...eager]))};按需 chunk ${js.length - [...eager].filter((f) => f.endsWith('.js')).length} 个,合计 ${kb(sum(js) - sum([...eager].filter((f) => f.endsWith('.js'))))}`,
);
