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

// 跟学、答卷和逐问画法各有按需入口。随书卷不带旧控件和样式，历史卷再按行选旧控件。
export function checkLessonChunks(raw) {
  const js = Object.keys(raw).filter(file => file.endsWith('.js'));
  // 逐问布局推算只用于制稿、装包和家庭服务核对，按需分片也只读取绑定好的教具编排。
  for (const file of js) {
    for (const [input, info] of Object.entries(raw[file].inputs)) {
      if (info.bytesInOutput && /\/schema\/(?:book-lesson-steps|legacy-math\/(?:lesson|model))\.ts$/.test(input))
        throw Error(file + ' 包含教具推演规则 ' + input);
    }
  }
  const panels = ['book-lesson-guide', 'book-lesson-paper', 'legacy-math/lesson-picture', 'book-instrument-paper', 'legacy-math/scratch',
    'book-lesson-picture', 'book-sheet-row', 'legacy-math/paper'];
  function entryOf(name) {
    const entry = js.find(file => raw[file].entryPoint?.endsWith('/stage/' + name + '.tsx'));
    if (!entry) throw Error(name + ' 缺少按需入口');
    return entry;
  }
  const entries = panels.map(entryOf);
  const [guide, , picture, , scratch, , sheet, historicalPaper] = entries;
  for (const [file, out] of Object.entries(raw)) {
    if (!file.endsWith('/stage.css')) continue;
    for (const [input, info] of Object.entries(out.inputs)) {
      if (info.bytesInOutput && input.includes('/legacy-math/')) throw Error('全局样式提前加载了旧数学控件 ' + input);
    }
  }
  // 读题探究、猜算式和倍数总结没有随书脚本，仍应各自按需打开。
  for (const name of ['book-explore-guide', 'book-study-guide', 'book-multiples-picture']) entryOf(name);
  const capability = input => input?.includes('/stage/legacy-math/controls/') && input.endsWith('.tsx');
  const extensions = js.filter(file => capability(raw[file].entryPoint));
  // 按输入文件检查静态依赖。连线题可以用积木投影，但不能经共享分片载入整个作图画板。
  const drawing = entryOf('legacy-math/controls/drawing');
  const children = root => [...reachable(raw, root)].flatMap(file =>
    raw[file].imports.filter(im => !im.external && im.kind === 'dynamic-import').map(im => im.path));
  const boards = new Set(children(drawing).map(file => raw[file].entryPoint));
  if (!boards.size) throw Error('作图画板缺少按需入口');
  const lazy = new Set([drawing, entryOf('legacy-math/controls/match'), entryOf('legacy-math/controls/links')]);
  function checkControls(name, label, peers = []) {
    const registry = entryOf('legacy-math/controls/' + name);
    const controls = children(registry);
    if (!controls.length) throw Error(label + '缺少按需入口');
    const inputs = new Set(controls.map(file => raw[file].entryPoint));
    for (const root of new Set([registry, ...peers, ...controls])) {
      for (const file of reachable(raw, root)) {
        for (const [input, info] of Object.entries(raw[file].inputs)) {
          if (info.bytesInOutput && input !== raw[root].entryPoint && inputs.has(input))
            throw Error(raw[root].entryPoint + ' 提前加载了' + label + ' ' + input);
        }
      }
    }
  }
  // 小数涂色可以复用等份图，不能连带载入分数涂色。
  checkControls('shapes', '填绘控件', extensions);
  // 投掷记录与作图分别加载。表格以外的调查笔记也会用到条形图。
  checkControls('table', '表格控件');
  // 点小数点、单圈选数和手写举例可以复用图元，不能同时加载对应的联动预览。
  checkControls('preview', '联动预览', extensions);
  // 鸡兔表与换鸡兔共用计数规则，只有操作问需要加载可点击的动物。
  checkControls('actions', '操作控件', extensions);
  // 转向图、三角形举例和成绩排名只复用轮廓或排卡，不应同时加载叠图、分类和计量排序。
  checkControls('select', '选择控件', extensions);
  // 小数预览共享数字图元。抄表与分组共享原格排法，不应经统计试做带入其他题的表头。
  checkControls('mark', '标记控件', extensions);
  checkControls('layout', '答格排版', extensions);
  // 配餐和调查各自记笔。小数涂色只借用等份图，移取周长才单独取尺，旧量角器与射线分开。
  checkControls('notes', '笔记控件', extensions);
  checkControls('color', '涂色控件', extensions);
  checkControls('measure', '测量控件', extensions);
  // 独立学号题不读入摆船等控件。验算器与长数字键盘也可以各自打开。
  checkControls('numbers', '分组记录控件', extensions);
  checkControls('calculator', '计算控件', extensions);
  const treasure = entryOf('legacy-math/treasure-plan');
  for (const file of reachable(raw, treasure)) {
    if (raw[file].inputs['src/ui/stage/legacy-math/campus-map.tsx']?.bytesInOutput)
      throw Error('藏宝图只需要北向标，不应提前加载校园选点');
  }
  entryOf('legacy-math/controls/trials');
  const compatibility = js.find(file => raw[file].entryPoint?.endsWith('/stage/legacy-math/paper-mode.ts'));
  if (!compatibility) throw Error('旧题面识别缺少按需入口');
  const roots = js.filter(file => ['stage.js', 'guide-review.js', 'cover.js'].includes(basename(file)));
  const publicInk = js.filter(file => raw[file].entryPoint?.endsWith('/stage/book-option-ink.ts'));
  for (const root of [...roots, ...entries, ...publicInk, compatibility, ...extensions]) {
    const historical = [picture, scratch, historicalPaper, compatibility, ...extensions].includes(root);
    for (const file of reachable(raw, root)) {
      for (const [input, info] of Object.entries(raw[file].inputs)) {
        if (!info.bytesInOutput) continue;
        if (lazy.has(root) && boards.has(input)) throw Error(raw[root].entryPoint + ' 提前加载了作图画板 ' + input);
        if (capability(input) && input !== raw[root].entryPoint ||
            root === guide && /\/stage\/book-(?:explore-[^/]+|study-guide|multiples-picture|track-picture)\.tsx$/.test(input))
          throw Error((raw[root].entryPoint ?? root) + ' 提前加载了 ' + input);
        if (root !== picture && (/\/math-drawing-(?:bindings|slots)\.json$/.test(input) ||
            /\/stage\/legacy-math\/(?:program|pen|lesson-picture|weigh-picture)\.tsx?$/.test(input)))
          throw Error((raw[root].entryPoint ?? root) + ' 提前加载了数学画法 ' + input);
        if (input.endsWith('/stage/legacy-math/paper-mode.ts') && root !== compatibility)
          throw Error(raw[root].entryPoint + ' 提前加载了旧题面识别');
        // 首屏及随书讲解、作答、回显都不引旧题型。动态导入本身不算提前加载。
        if (!historical && input.includes('/legacy-math/')) {
          const kind = input.includes('/schema/') ? '题面规则' : '数学画法';
          throw Error((raw[root].entryPoint ?? root) + ' 提前加载了' + kind + ' ' + input);
        }
        if (roots.includes(root) && /\/schema\/book-(?:activity-source|lesson-steps|row-check|lesson-material|lesson-fields|lesson-reveal)\.ts$/.test(input))
          throw Error((raw[root].entryPoint ?? root) + ' 提前加载了题面规则 ' + input);
        // QuickJS 和帧校验只在教具首次打开时加载。
        if (/\/(?:book-tool-runtime|teaching-frame|teaching-tree)\.ts$/.test(input) ||
            root !== sheet && /\/(?:book-program-runtime|book-paper-workers|book-sheet-runtime|book-sheet-frame)\.ts$/.test(input))
          throw Error((raw[root].entryPoint ?? root) + ' 提前加载了 ' + input);
        const panel = panels.findIndex(name => input.endsWith('/stage/' + name + '.tsx'));
        if (panel >= 0 && entries[panel] !== root)
          throw Error((raw[root].entryPoint ?? root) + ' 提前加载了 ' + input);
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
