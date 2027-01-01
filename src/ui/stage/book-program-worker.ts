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
// 共用执行器按宿主编号留四份静态源码。编号仅用于此 Worker 的消息，脚本看不到编号和其他源码。
const programs: string[] = [];
self.onmessage = async ({ data }: MessageEvent<{ program?: number; source?: string; input: ProgramInput | TeachingTreeInput | SheetInput }>) => {
  try {
    let source = data.source;
    if (data.program !== undefined) {
      const i = data.program;
      if (!Number.isInteger(i) || i < 0 || i >= 4) throw new Error();
      if (source !== undefined) programs[i] = source;
      else source = programs[i];
    }
    if (typeof source !== 'string') throw new Error();
    const module = await engine;
    const ctx = module.newContext();
    try {
      // 树式画面允许更多图元和局面。独立探究程序的预算单独计算。
      const tree = 'api' in data.input;
      const sheet = 'api' in data.input && data.input.api === 3;
      ctx.runtime.setMemoryLimit((sheet ? 14 : tree ? 8 : 4) * 1024 * 1024);
      ctx.runtime.setMaxStackSize((tree ? 512 : 256) * 1024);
      // 2026-12-31 iPad mini 6 Safari 实测，时钟跟学每帧约 140 ms，试做复核动作再重画约 200 ms。
      const until = performance.now() + (sheet ? 160 : tree ? 320 : 80);
      ctx.runtime.setInterruptHandler(() => performance.now() > until);
      // 教具由宿主传入固定种子。独立探究程序沿用原来的环境。
      const setup = 'api' in data.input ? 'delete globalThis.Date; delete Math.random; ' : '';
      const result = ctx.evalCode(setup + 'JSON.stringify((\n' + source + '\n)(' + 'JSON.parse(' + JSON.stringify(JSON.stringify(data.input)) + ')))',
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
