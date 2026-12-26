/** 舞台和离线预览的构建共用此入口。WASM 随 Worker 内嵌，离线打开不取外部脚本或引擎。 */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

export async function programDefine() {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('../src/ui/stage/book-program-worker.ts', import.meta.url))],
    platform: 'browser', bundle: true, write: false, format: 'iife', target: ['es2020', 'safari15'],
    // Emscripten 的 Node 分支在浏览器中不会进入，不能让打包器尝试解析它。
    external: ['fs'], minify: true,
  });
  return { __BOOK_WORKER__: JSON.stringify(result.outputFiles[0].text) };
}
