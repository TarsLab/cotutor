/**
 * 舞台、审稿和封面分别启动。esbuild 按「有哪些入口可达」拆包，每一个 import() 也算一个入口。
 * 只在舞台内打开的按需模块，可以显式依赖舞台已加载的共享分片，这样小分片能按真正的入口合并。
 * 二次连接只读首轮内存中的 JS，不拼接模块正文，保留 ESM 的导出、单例和动态加载边界。
 */
import { build, transform } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { deepStrictEqual } from 'node:assert';

// esbuild 的动态 JS 入口不会自动挂载 CSS，且默认会把所有分支样式合到 stage.css。
// 仅将无外部资源的专用样式编进所属分片。ESM 保证同一份样式只安装一次，组件挂载时已经生效。
const moved = /[/\\]stage[/\\]book-(?:study-guide|multiples-picture|explore-(?:axis|abacus|clock|column|place|rank|instrument|picture|shapes)|work|sort|ruler|route|cards|ride-draw|piano)\.tsx?$/;
const retired = /[/\\]book-(?:(?:activity|body|campus|distance|division|explore|measure|multiples|operation|practice|product|reasoning|relation|sharing|shop|sorting|study|times|track|unit)-paper|(?:sharing|sorting|times)-choice|lesson-picture|explore-play)\.(?:css|tsx)$/;
const pageStyles = /[/\\]book-(?:page-guide|grid-guide|piano|square-lesson)\.css$/;
const deferred = path => pageStyles.test(path) ||
  /[/\\]book-(?:english-study|trial|explore-(?:scratch|start|work)|guide-roll|instrument-paper|lesson-(?:scratch|guide|paper)|page-pad|study-guide|prose|program)\.css$/.test(path);
function panelStyles(target) {
  return {
    name: 'book-panel-styles',
    setup(ctx) {
      ctx.onLoad({ filter: /book-[^/\\]+\.css$/ }, async ({ path }) => {
        if (!deferred(path)) return;
        const source = await readFile(path, 'utf8');
        if (/@import|url\s*\(/i.test(source)) throw Error('按需样式不能依赖其他文件 ' + path);
        const { code } = await transform(source, { loader: 'css', minify: true, target });
        return { loader: 'js', contents: `const style = document.createElement('style');
          style.textContent = ${JSON.stringify(code)};
          document.head.append(style);` };
      });
    },
  };
}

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
  for (const [file, output] of Object.entries(raw)) if (file.endsWith('/stage.css')) {
    for (const path of Object.keys(output.inputs)) if (retired.test(path) || deferred(path))
      throw Error('首屏包含专用样式 ' + path);
  }
  const js = Object.keys(raw).filter(file => file.endsWith('.js'));
  // 题稿推演、装订、判据校验只在制稿和家庭服务执行，按需分片也不能附带。
  for (const file of js) {
    for (const [input, info] of Object.entries(raw[file].inputs)) {
      if (info.bytesInOutput && (retired.test(input) || moved.test(input)))
        throw Error(file + ' 包含已移交随书程序的画面 ' + input);
      if (info.bytesInOutput && /\/schema\/book-(?:lesson-steps|lesson-material|activity-source|sheet|independent)\.ts$/.test(input))
        throw Error(file + ' 包含题稿校验规则 ' + input);
    }
  }
  function entryOf(name) {
    const entry = js.find(file => raw[file].entryPoint?.endsWith('/stage/' + name));
    if (!entry) throw Error(name + ' 缺少按需入口');
    return entry;
  }
  const panels = ['book-lesson-guide.tsx', 'book-lesson-paper.tsx',
    'book-instrument-paper.tsx', 'book-sheet-row.tsx', 'book-option-ink.ts',
    'book-prose-sheet.tsx', 'homework-example.tsx', 'book-page-guide.tsx'];
  const entries = panels.map(entryOf);
  const [guide, , paper, sheet, , prose, example, page] = entries;
  // 探究题和解释器按需打开，跟学面板不预取这些辅助画面。
  for (const name of ['book-explore-guide.tsx', 'book-tool-runtime.ts'])
    entryOf(name);
  const roots = js.filter(file => ['stage.js', 'guide-review.js', 'cover.js'].includes(basename(file)));
  for (const root of [...roots, ...entries]) {
    const opensSheet = root === paper || root === sheet;
    for (const file of reachable(raw, root)) {
      for (const [input, info] of Object.entries(raw[file].inputs)) {
        if (!info.bytesInOutput) continue;
        const label = raw[root].entryPoint ?? root;
        // 原页仍需题框和裁图，主讲画面只由作业例题和独立审稿页使用。
        if (root !== example && basename(root) !== 'guide-review.js' &&
            /\/stage\/book-explanation\.tsx?$/.test(input))
          throw Error(label + ' 提前加载了例题画面 ' + input);
        if (root !== prose && /\/stage\/book-prose-(?:guide|picture|paper)\.tsx$/.test(input) ||
            roots.includes(root) && deferred(input) ||
            root !== page && pageStyles.test(input))
          throw Error(label + ' 提前加载了 ' + input);
        if (root === guide && /\/stage\/book-explore-[^/]+\.tsx$/.test(input))
          throw Error(label + ' 提前加载了 ' + input);
        if (roots.includes(root) && /\/schema\/book-(?:row-check|lesson-fields|sheet-record)\.ts$/.test(input))
          throw Error(label + ' 提前加载了题面规则 ' + input);
        // 解释器与帧校验只在实际用到程序时加载。逐问答卷直接挂载随书行，草稿则单独加载这一行。
        if (/\/(?:book-tool-runtime|teaching-tree)\.ts$/.test(input) ||
            !opensSheet && /\/(?:book-program-runtime|book-paper-workers|book-sheet-runtime|book-sheet-frame|book-sheet-view)\.tsx?$/.test(input))
          throw Error(label + ' 提前加载了 ' + input);
        const panel = panels.findIndex(name => input.endsWith('/stage/' + name));
        if (panel >= 0 && entries[panel] !== root && !(root === paper && entries[panel] === sheet))
          throw Error(label + ' 提前加载了 ' + input);
      }
    }
  }
}

// 与 index.html 实际请求保持一致。合并后的静态 JS 和单份 stage.css 以压缩源码字节计，不含网络压缩。
// 2026-12-30 首屏低于 640 KiB。保留小幅增长余量，防止一次引入整套语言包或按需面板。
export function checkStageBudget({ linked, eager }) {
  const initial = new Set(eager);
  for (const file of Object.keys(linked)) if (basename(file) === 'stage.css') initial.add(file);
  const bytes = [...initial].reduce((n, file) => n + linked[file].bytes, 0);
  if (bytes > 700 * 1024) throw Error('舞台首屏 JS 与 CSS 超过 700 KiB，实为 ' + bytes + ' 字节，请核对静态依赖');
  return initial;
}

export async function bundleStage(options) {
  const first = await build({ ...options, write: false, plugins: [...options.plugins ?? [], panelStyles(options.target)] });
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
    // 纯 CSS 共享分片在第一轮会生成 0 字节的 JS 占位文件，二次连接可省去空文件。
    const executable = file => raw[file].bytes !== 0;
    deepStrictEqual(inputs.filter(executable).sort(), [...reachable(raw, key)].filter(executable).sort(), key + ' 的首屏依赖改变');
  }
  for (const output of Object.values(linked)) {
    if (output.entryPoint) output.entryPoint = raw[original(output.entryPoint)].entryPoint;
  }
  const assets = first.outputFiles.filter(f => !f.path.endsWith('.js'));
  for (const [file, info] of Object.entries(raw)) if (!file.endsWith('.js')) linked[file] = info;
  return { raw, linked, eager: reachable(linked, main), files: [...assets, ...result.outputFiles] };
}
