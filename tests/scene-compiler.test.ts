/**
 * 随书编译器在制包时核对模块和入口，避免等到孩子翻到这一页才发现漏写导出。
 * 用舞台的三个内置模块核查实际笔触名，其余源稿全部在内存中构造。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import * as garden from '../src/ui/stage/garden-art.ts';
import * as watercolor from '../src/ui/stage/scene-watercolor.ts';
import * as nature from '../src/ui/stage/first-nature.ts';

const entry = 'export function createPebblesPainter(){return ()=>{};}';
function compile(source:string, helpers:Record<string,string>={}) {
  const files:Record<string,string> = {'pebbles-background.ts':source,...helpers};
  const seen = new Set<string>();
  return compileAnimation('pebbles',file=>{
    assert(Object.hasOwn(files,file), '不应读取 '+file);
    assert(!seen.has(file), '同一依赖只能读取一次 '+file);
    seen.add(file);
    return files[file];
  });
}

for (const [file,pens] of Object.entries({
  'garden-art.ts':garden, 'scene-watercolor.ts':watercolor, 'first-nature.ts':nature,
})) compile(`import { ${Object.keys(pens).join(',')} } from './${file}';`+entry);
compile("import { ease as fade } from './garden-art.ts'; import { type Pen } from './scene-watercolor.ts';"+entry);
assert.throws(()=>compile("import { ease } from './scene-watercolor.ts';"+entry), /scene-watercolor\.ts 未导出 ease/);
assert.throws(()=>compile("import { wave as shift } from './tip.ts';"+entry,
  {'tip.ts':'function wave(){}'}), /tip\.ts 未导出 wave/);
assert.throws(()=>compile('function createPebblesPainter(){}'), /pebbles-background\.ts 缺少绘图入口 createPebblesPainter/);
assert.throws(()=>compile('export const createPebblesPainter=0;'),/绘图入口函数/);
assert.throws(()=>compile(entry+entry.replace('Pebbles','PEBBLES')),/绘图入口函数/);
assert.throws(()=>compile('export default function createPebblesPainter(){}'),/不支持/);
compile('export const createPebblesPainter=()=>()=>{};');

// UTF-8 字节预算含注释。多次引用同一文件不重复计费，多个不同文件合起来也受限。
const big = '/*'+'水'.repeat(32*1024)+'*/';
const shared = "import { x } from './tip.ts'; import { x as y } from './tip.ts';"+entry;
const helper = 'export const x=1;';
const plain = compile(shared, {'tip.ts':helper});
assert.deepEqual(compile(big+shared, {'tip.ts':big+helper}), plain);
assert.throws(()=>compile(big+big+entry),/pebbles-background\.ts 动景源码过大/);
assert.throws(()=>compile(big+shared+"import { x as z } from './extra.ts';",
  {'tip.ts':big+helper, 'extra.ts':big+helper}), /extra\.ts 动景源码过大/);
