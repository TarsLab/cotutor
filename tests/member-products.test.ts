/** 用实际生成的动画和视频验证上架检查的 CLI 分支。同一份场景源的老用法由 chalk 测试覆盖。 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const scratch = await mkdtemp(join(tmpdir(), 'member-products-'));
const bin = join(import.meta.dirname, '../bin/cotutor.js');
const check = async (cmd: string, dir: string) => {
  try {
    const { stdout } = await promisify(execFile)(process.execPath, [bin,cmd,'check',dir,'--json']);
    return JSON.parse(stdout);
  } catch (e) {
    const err = e as { code: number; stdout: string };
    if (err.code !== 1) throw e;
    return JSON.parse(err.stdout);
  }
};
try {
  const id = '2026-09-18-po13-jian-8', bundle = join(scratch,id);
  await cp(join(import.meta.dirname,'fixtures/bundles',id),bundle,{recursive:true});
  const { steps } = JSON.parse(await readFile(join(bundle,'manifest.json'),'utf8')) as { steps: { audioSrc: string }[] };
  await mkdir(join(bundle,'audio'),{recursive:true});
  for (const { audioSrc } of steps) await writeFile(join(bundle,audioSrc),'测试声音');
  const product = await check('chalk',bundle);
  assert(product.ok,JSON.stringify(product.findings));
  assert(product.files.includes('bake.json') && product.files.includes(steps[0].audioSrc));
  await rm(join(bundle,steps[0].audioSrc));
  assert.equal((await check('chalk',bundle)).ok,false);
  await writeFile(join(bundle,'bake.json'),'{}');
  assert.equal((await check('chalk',bundle)).ok,false);

  const name = '2026-10-06-pingjunfen', lecture = join(scratch,name);
  await cp(join(import.meta.dirname,'fixtures/lectures',name),lecture,{recursive:true});
  assert.equal((await check('lecture',lecture)).ok,true);
  await writeFile(join(lecture,'lecture.md'),'# 一节课\n0:00 开始\n9:00 结束');
  assert.equal((await check('lecture',lecture)).ok,false);
  console.log('成品动画、引用文件、烘焙结果和视频讲稿时刻检查通过');
} finally { await rm(scratch,{recursive:true,force:true}); }
