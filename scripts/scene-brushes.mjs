/**
 * 将本版原页画笔中的色卡、固定轮廓和固定落点编成逐篇数据槽。只有本机可信 TS 参与构建。
 * 旧稿用原值，新稿传进相同函数的独立闭包。随书数据不拼入源码，不用求值或远程 import。
 * 画笔改了槽位时构建要失败，避免旧图层的颜色或裁框被错用到另一笔。
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { validOutline, fixedPoints } from '../src/schema/scene-brush-data.ts';

const stage = fileURLToPath(new URL('../src/ui/stage/', import.meta.url));
const read = file => readFileSync(join(stage, file), 'utf8');

export function brushes() {
  const text = read('book-landscape.tsx');
  return new Map([...text.matchAll(/case '([a-z]+)': return bindBrush\(\(await import\('\.\/([^']+)'\)\)\.(\w+), layers\)/g)]
    .map(([,renderer,file,fn]) => [file, {renderer,fn}]));
}

export function brushTemplate(file, {renderer,fn}) {
  const text = read(file);
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const palette = [], paths = [], marks = [], edits = [], imports = [], exports = [];
  const replace = (node, value) => edits.push([node.getStart(), node.end, value]);
  function slot(node, list, field) {
    let i = list.indexOf(node.text);
    if (i < 0) i = list.push(node.text) - 1;
    replace(node, '__sheet.' + field + '[' + i + ']');
  }
  function scan(n) {
    if (ts.isImportDeclaration(n)) {
      imports.push(n.getText());
      replace(n, ''); return;
    }
    if (ts.isFunctionDeclaration(n) && n.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) {
      exports.push(n.name.text);
      replace(n.modifiers.find(m => m.kind === ts.SyntaxKind.ExportKeyword), '');
    }
    if (ts.isStringLiteralLike(n) && !(ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === ts.SyntaxKind.PlusToken)) {
      if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(n.text)) slot(n,palette,'palette');
      else if (validOutline(n.text)) slot(n,paths,'paths');
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
      const op = n.expression.name.text;
      // 只替换画布固定点。循环、内存分配、缩放倍数和像素访问边界始终由本机代码决定。
      if (Object.hasOwn(fixedPoints,op) && n.arguments.length === fixedPoints[op] &&
          n.arguments.every(a => /^-?(?:\d+\.?\d*|\.\d+)$/.test(a.getText()) && Math.abs(Number(a.getText())) <= 4096)) {
        const index = marks.push([op,...n.arguments.map(a => Number(a.getText()))]) - 1;
        n.arguments.forEach((a,j) => replace(a, '__sheet.marks[' + index + '][' + (j+1) + ']'));
        return;
      }
    }
    ts.forEachChild(n,scan);
  }
  scan(tree);
  if (!exports.includes(fn) || !palette.length) throw Error('未找到动景画笔或色卡 ' + file);
  let body = text;
  for (const [a,b,value] of edits.reverse()) body = body.slice(0,a) + value + body.slice(b);
  const defaults = {palette,paths,marks};
  const signature = createHash('sha256').update(JSON.stringify([renderer,defaults])).digest('hex').slice(0,16);
  const spec = [signature, palette.map(s=>s.length-1).join(''), paths.length, marks.map(([op])=>op[0]).join('')];
  // 新稿从家庭服务取得画笔数据。旧版默认值单独分片，只有缺少随书图层的历史记录才加载。
  // 构建产物仅导出入口。其余导出供源码的纯函数测试，画笔内部仍在同一个词法作用域。
  const contents = [
    "import {checkBrushes as __check} from '../../schema/scene-brush-data.ts';", ...imports,
    'function __make(__sheet){', body, 'return ' + fn + ';}',
    'export async function ' + fn + '(...args){',
    '  const legacy = await import("legacy-scene:' + renderer + '");',
    '  return __make(legacy.default)(...args);',
    '}',
    fn + '.withBrushes = data => {',
    '  __check(data,' + JSON.stringify(renderer) + ',' + JSON.stringify(spec) + ');',
    '  return __make(data);',
    '};',
  ].join('\n');
  return {spec,defaults,contents};
}

export function sceneBrushes() {
  const entries = brushes(), defaults = new Map();
  if (entries.size !== 167) throw Error('缺少按需动景入口');
  return { name:'scene-brushes', setup(build) {
    build.onResolve({filter:/^legacy-scene:/}, ({path}) => ({path,namespace:'legacy-scene'}));
    build.onLoad({filter:/.*/,namespace:'legacy-scene'}, ({path}) => ({
      contents:'export default ' + JSON.stringify(defaults.get(path.slice('legacy-scene:'.length))),
    }));
    build.onLoad({filter:/\.ts$/}, async ({path}) => {
      const file = basename(path), entry = entries.get(file);
      if (!entry || dirname(path) !== dirname(join(stage,file))) return;
      const {spec,contents,defaults:old} = brushTemplate(file,entry);
      defaults.set(entry.renderer,old);
      const { brushSlots } = await import('../src/schema/scene-brush-slots.ts');
      if (JSON.stringify(spec) !== JSON.stringify(brushSlots[entry.renderer])) throw Error('画笔槽位已变，更换格式版本后再交付 ' + file);
      return { contents, loader:'ts' };
    });
  }};
}
