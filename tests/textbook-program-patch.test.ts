/** 单题安装只覆盖选中的子题。自造页验证同页手校、目录缺页和签名异常，不带真实教材或发布密钥。 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MATH_2B_SOURCE as source } from '../src/schema/book-squares.ts';
import { pickBookZones, type Zone, type ZonePage, type Workspace } from '../src/schema/index.ts';
import { firstGuideTarget } from '../src/memory/textbook-install.ts';
import { indexGeneration, installedZonesDir, vaultZonesDir } from '../src/memory/textbook-disk.ts';
import { installProgramPatch, mergeProgramPage, programPatchStatus, rollbackProgramPatch, verifiedProgramPatch } from '../src/memory/textbook-program-patch.ts';
import { ZoneInstallConflict } from '../src/memory/textbook-update.ts';
import { bookZones, writeZonePages } from '../src/memory/textbook-zones.ts';
import { mathIndexOf } from './_math-book.ts';

const sibling: Zone = { id:'61-1.3', kind:'problem', label:'保留的第三题', box:[20,30,200,230] };
const old: Zone = { id:'61-1.4', kind:'problem', label:'原第四题', box:[20,240,200,350] };
const replacement: Zone = { ...old, label:'新转盘', box:[10,240,240,400] };
const page = (children: Zone[]): ZonePage => ({ v:3, page:66, kind:'正文', name:'61',
  zones:[{ id:'61-1', kind:'column', label:'练一练', box:[20,30,200,350], children }] });
const before = page([sibling,old]), patch = page([replacement]);
const merged = mergeProgramPage(before,patch);
assert.deepEqual(merged.zones[0].children, [sibling,replacement]);
assert.deepEqual(merged.zones[0].box, [10,30,240,400]);
assert.equal(before.zones[0].children![1].label, '原第四题');
assert.deepEqual(mergeProgramPage(page([sibling]),patch), merged);
assert.throws(() => mergeProgramPage({ ...before, page:65 },patch), ZoneInstallConflict);
assert.throws(() => mergeProgramPage(page([sibling,old,old]),patch), ZoneInstallConflict);
assert.throws(() => mergeProgramPage({ ...before, zones:[{ ...before.zones[0], kind:'figure' }] },patch), ZoneInstallConflict);

const root = await mkdtemp(join(tmpdir(), 'cotutor-program-patch-'));
try {
  const ws = { root, paths: { textbooks: join(root, '教材') } } as Workspace, dir = installedZonesDir(root, source);
  const generation = randomUUID(), active = join(dir,'.packages',generation);
  const index = { ...mathIndexOf(), sha:'b'.repeat(16), sha256:source };
  const cache = join(root,'.cotutor','textbooks');
  assert.equal(await firstGuideTarget(ws, source, index.sha), dir);
  assert.equal(await firstGuideTarget(ws, source, index.sha, 15), undefined);
  const legacy = vaultZonesDir(ws.paths.textbooks, index.sha);
  await writeZonePages(legacy, index, [merged], 'workbench');
  assert.equal(await firstGuideTarget(ws, source, index.sha), undefined, '旧目录的手校优先');
  await mkdir(active,{recursive:true});
  await writeFile(join(dir,'.current'),generation);
  await writeZonePages(active,index,[merged],'pack');
  indexGeneration.set(index,active);
  const picked = async () => {
    const pages = [65,66];
    const zones = await bookZones(root,cache,index,pages,true);
    return pickBookZones({lessons:[{ ...index.lessons[0], pages:[65,66] }]}, zones, pages).pages;
  };
  // 其他课或普通局部安装仍须整课齐全。单题试点仅在缺页时把合成的一页放入规则稿。
  assert.deepEqual(await picked(),[]);
  await writeFile(join(active,'.program.json'),'{}');
  assert.deepEqual(await picked(),[merged]);

  // 即使复制了页和清单，单凭本地的标记文件仍取不到执行权限，失败也不会移动生效指针。
  assert.equal(await verifiedProgramPatch(index,66,replacement),false);
  await writeFile(join(active,'.program.zones.json'),'{}');
  assert.equal(await verifiedProgramPatch(index,66,replacement),false);
  assert.equal(await programPatchStatus(ws,source),undefined);
  assert.equal(await firstGuideTarget(ws, source, index.sha, 14), undefined);
  assert.equal(await firstGuideTarget(ws, source, index.sha), undefined);
  await assert.rejects(installProgramPatch(ws,Buffer.from('{}'),{}),/讲稿清单/);
  await assert.rejects(rollbackProgramPatch(ws,source,'过期'),ZoneInstallConflict);
  await assert.rejects(rollbackProgramPatch(ws,'../其他教材','过期'),ZoneInstallConflict);
  assert.equal(await readFile(join(dir,'.current'),'utf8'),generation);
} finally { await rm(root,{recursive:true,force:true}); }

console.log('单题合并、缺页回读与未签名程序隔离通过');
