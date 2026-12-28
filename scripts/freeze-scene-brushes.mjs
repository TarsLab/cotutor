/**
 * 从 39cbe6f1 只读检出重建 0.6.11 离线兼容快照。仅用于复核，日常编辑与构建无需检出历史版本。
 * 将旧版画笔槽定位到受限指令中的字面量。不能用新版编排套用历史色卡，槽的顺序可能已改变。
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import { brushSlots } from '../src/schema/scene-brush-slots.ts';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]);
const out=new URL('../assets/scene-v2/',import.meta.url);
const { brushes,brushTemplate }=await import(pathToFileURL(join(root,'scripts/scene-brushes.mjs')));
mkdirSync(out,{recursive:true});
for(const [file,entry] of brushes()){
  const {renderer}=entry;
  const {spec,defaults,contents}=brushTemplate(file,entry);
  assert.deepEqual(spec,brushSlots[renderer]);
  const source=contents.slice(contents.indexOf('\n')+1,contents.indexOf('return '+entry.fn+';}',contents.indexOf('function __make')))
    .replace('function __make(__sheet){','const __sheet=0;').replace('function '+entry.fn+'(', 'export function '+entry.fn+'(');
  const {score}=compileAnimation(renderer, name=> name===renderer+'-background.ts'?source:readFileSync(join(root,'src/ui/stage',name),'utf8'));
  function mark(x) {
    if(!Array.isArray(x))return x;
    const [op,base,k]=x;
    if(op==='index'&&base[0]==='.'&&base[1][1]==='__sheet')return ['@',base[2],k];
    return x.map(mark);
  }
  const snapshot={spec,defaults,score:mark(score)};
  writeFileSync(new URL(renderer+'.json',out),JSON.stringify(snapshot)+'\n');
}
