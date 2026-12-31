/**
 * 舞台和单文件预览共用的独立 Worker 入口。每个动作新建 QuickJS 上下文，
 * 只交换 JSON 字符串，不给讲稿绑定宿主函数，不保留跨动作的全局对象。
 */
import variant from '@jitl/quickjs-singlefile-cjs-release-sync';
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import type { SheetInput } from '../../schema/book-sheet-frame.ts';
import type { ProgramInput } from '../../schema/book-program.ts';
import type { TeachingTreeInput } from '../../schema/teaching-tree.ts';

const engine = newQuickJSWASMModuleFromVariant(variant);
self.onmessage = async ({ data }: MessageEvent<{ source: string; input: ProgramInput | TeachingTreeInput | SheetInput }>) => {
  try {
    const module = await engine;
    const ctx = module.newContext();
    try {
      // 树式画面允许更多图元和局面。独立探究程序的预算单独计算。
      const tree = 'api' in data.input;
      const sheet = 'api' in data.input && data.input.api === 3;
      ctx.runtime.setMemoryLimit((sheet ? 14 : tree ? 8 : 4) * 1024 * 1024);
      ctx.runtime.setMaxStackSize((tree ? 512 : 256) * 1024);
      // 试做要从上一帧复核动作再重画。2026-12-31 iPad mini 6 Safari 拨钟约需 200 ms。
      const paper = 'api' in data.input && data.input.api === 2 && data.input.mode === 'paper';
      const until = performance.now() + (sheet ? 160 : paper ? 320 : tree ? 100 : 80);
      ctx.runtime.setInterruptHandler(() => performance.now() > until);
      // 教具由宿主传入固定种子。独立探究程序沿用原来的环境。
      const setup = 'api' in data.input ? 'delete globalThis.Date; delete Math.random; ' : '';
      const result = ctx.evalCode(setup + 'JSON.stringify((\n' + data.source + '\n)(' + 'JSON.parse(' + JSON.stringify(JSON.stringify(data.input)) + ')))',
        'lesson.js', { type: 'global', strict: true });
      if (result.error) {
        result.error.dispose();
        throw new Error();
      }
      const raw = result.value.consume(v => ctx.typeof(v) === 'string' ? ctx.getString(v) : '');
      // 已执行完却没有返回值或返回过大，给播放器一个明确的非法画面。空串保留给运行故障。
      self.postMessage(raw && raw.length <= (tree ? 524288 : 32768) ? raw : 'null');
    } finally { ctx.dispose(); }
  } catch { self.postMessage(''); }
};
