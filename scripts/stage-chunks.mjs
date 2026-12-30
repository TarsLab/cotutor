/**
 * 舞台、审稿和封面分别启动。esbuild 按「有哪些入口可达」拆包，每一个 import() 也算一个入口。
 * 只在舞台内打开的按需模块，可以显式依赖舞台已加载的共享分片，这样小分片能按真正的入口合并。
 * 二次连接只读首轮内存中的 JS，不拼接模块正文，保留 ESM 的导出、单例和动态加载边界。
 */
import { build } from 'esbuild';
import { basename, resolve } from 'node:path';
import { deepStrictEqual } from 'node:assert';

function reachable(outputs, entry, dynamic = false, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const im of outputs[entry].imports) {
    if (!im.external && (im.kind === 'import-statement' || dynamic && im.kind === 'dynamic-import'))
      reachable(outputs, im.path, dynamic, seen);
  }
  return seen;
}

// 逐问答卷、示范草稿和原页回显只在对应入口加载。跟学不能提前携带整张答卷或其他课型的插图。
export function checkLessonChunks(raw) {
  const js = Object.keys(raw).filter(file => file.endsWith('.js'));
  // 题稿推演、装订、判据校验只在制稿和家庭服务执行，按需分片也不能附带。
  for (const file of js) {
    for (const [input, info] of Object.entries(raw[file].inputs)) {
      if (info.bytesInOutput && /\/schema\/book-(?:lesson-steps|lesson-material|activity-source|sheet)\.ts$/.test(input))
        throw Error(file + ' 包含题稿校验规则 ' + input);
    }
  }
  function entryOf(name) {
    const entry = js.find(file => raw[file].entryPoint?.endsWith('/stage/' + name));
    if (!entry) throw Error(name + ' 缺少按需入口');
    return entry;
  }
  const panels = ['book-lesson-guide.tsx', 'book-lesson-paper.tsx', 'book-lesson-picture.tsx',
    'book-instrument-paper.tsx', 'book-sheet-row.tsx', 'book-option-ink.ts'];
  const entries = panels.map(entryOf);
  const [guide, , , paper, sheet] = entries;
  // 探究题、猜算式和倍数总结仍按需打开，跟学面板不预取这些辅助画面。
  for (const name of ['book-explore-guide.tsx', 'book-study-guide.tsx', 'book-multiples-picture.tsx', 'book-tool-runtime.ts'])
    entryOf(name);
  const roots = js.filter(file => ['stage.js', 'guide-review.js', 'cover.js'].includes(basename(file)));
  for (const root of [...roots, ...entries]) {
    const opensSheet = root === paper || root === sheet;
    for (const file of reachable(raw, root)) {
      for (const [input, info] of Object.entries(raw[file].inputs)) {
        if (!info.bytesInOutput) continue;
        const label = raw[root].entryPoint ?? root;
        if (root === guide && /\/stage\/book-(?:explore-[^/]+|study-guide|multiples-picture|track-picture)\.tsx$/.test(input))
          throw Error(label + ' 提前加载了 ' + input);
        if (roots.includes(root) && /\/schema\/book-(?:row-check|lesson-fields|sheet-record)\.ts$/.test(input))
          throw Error(label + ' 提前加载了题面规则 ' + input);
        // 解释器与帧校验只在实际用到程序时加载。逐问答卷直接挂载随书行，草稿则单独加载这一行。
        if (/\/(?:book-tool-runtime|teaching-frame|teaching-tree)\.ts$/.test(input) ||
            !opensSheet && /\/(?:book-program-runtime|book-paper-workers|book-sheet-runtime|book-sheet-frame|book-sheet-view)\.tsx?$/.test(input))
          throw Error(label + ' 提前加载了 ' + input);
        const panel = panels.findIndex(name => input.endsWith('/stage/' + name));
        if (panel >= 0 && entries[panel] !== root && !(root === paper && entries[panel] === sheet))
          throw Error(label + ' 提前加载了 ' + input);
      }
    }
  }
}

export async function bundleStage(options) {
  const first = await build({ ...options, write: false });
  const raw = first.metafile.outputs;
  const js = Object.keys(raw).filter(f => f.endsWith('.js'));
  const byName = new Map(js.map(f => [basename(f), f]));
  const roots = Object.keys(options.entryPoints).map(name => byName.get(name + '.js'));
  const main = byName.get('stage.js');
  // 不让审稿和封面（含其按需依赖）顺带加载舞台代码。入口自身也不能被重复执行。
  const excluded = new Set();
  for (const key of roots) if (key !== main) reachable(raw, key, true, excluded);
  const initial = reachable(raw, main);
  const shared = [...initial].filter(f => !raw[f].entryPoint);
  const imports = shared.map(f => '\nimport "./' + basename(f) + '";').join('');
  const files = new Map(first.outputFiles.map(f => [f.path, f]));
  const result = await build({
    entryPoints: roots.map(f => basename(f)), outdir: options.outdir,
    format: 'esm', splitting: true, bundle: true, minify: true, metafile: true,
    target: options.target, chunkNames: options.chunkNames, write: false,
    plugins: [{
      name: 'stage-chunks',
      setup(ctx) {
        ctx.onResolve({ filter: /.*/ }, ({ path }) => ({
          path: byName.get(basename(path)), namespace: 'split', sideEffects: true,
        }));
        ctx.onLoad({ filter: /.*/, namespace: 'split' }, ({ path }) => {
          const file = files.get(resolve(path));
          const lazy = raw[path].entryPoint && !excluded.has(path) && !initial.has(path);
          return { contents: lazy ? file.text + imports : file.contents };
        });
      },
    }],
  });
  const linked = result.metafile.outputs;
  const original = key => key.slice('split:'.length);
  for (const key of roots) {
    // 每个入口启动时必须正好执行原来那批模块，包括同一份 React。按需模块不能提前。
    const inputs = [...reachable(linked, key)].flatMap(f => Object.keys(linked[f].inputs).map(original));
    deepStrictEqual(inputs.sort(), [...reachable(raw, key)].sort(), key + ' 的首屏依赖改变');
  }
  for (const output of Object.values(linked)) {
    if (output.entryPoint) output.entryPoint = raw[original(output.entryPoint)].entryPoint;
  }
  const assets = first.outputFiles.filter(f => !f.path.endsWith('.js'));
  for (const [file, info] of Object.entries(raw)) if (!file.endsWith('.js')) linked[file] = info;
  return { raw, linked, eager: reachable(linked, main), files: [...assets, ...result.outputFiles] };
}
