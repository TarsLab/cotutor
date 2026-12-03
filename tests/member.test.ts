/** 从家长的 CLI 入口验隐私、两盘提交、冲突与故障恢复。Linux 上 vault 放 /dev/shm，和 workspace 分盘。 */
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { fakeMember } from './_fake-member.ts';
import { verifyMemberCode } from '../src/app/member/code.ts';
import { MemberDownloadSchema } from '../src/schema/member.ts';

const member = await fakeMember();
const home = await mkdtemp(join(tmpdir(),'cotutor-member-test-'));
const vault = await mkdtemp(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(),'member-vault-'));
const root = join(home,'child'), bin = join(import.meta.dirname,'../bin/cotutor.js');
const keys = join(home,'public.json');
await writeFile(keys,JSON.stringify(member.keys));
const env = { ...process.env, HOME:home, USERPROFILE:home, COTUTOR_MEMBER_URL:member.url, COTUTOR_MEMBER_TEST_KEYS:keys };
const run = async (args: string[], preload?: string) => {
  const r = await promisify(execFile)(process.execPath,[...(preload ? ['--import',pathToFileURL(preload).href] : []),bin,...args,'--json'],{env});
  return JSON.parse(r.stdout);
};
const pull = (force = false, preload?: string) => run(['member','pull',...(force ? ['--force'] : []),'train','--workspace',root],preload);
const code = member.issue(), text = (file: string) => readFile(file,'utf8');
try {
  assert.equal(verifyMemberCode(member.issue({ exp:'2026-12-03' }),member.keys,new Date('2026-12-03T15:59:59Z')).id,'m-test');
  assert.throws(()=>verifyMemberCode(member.issue({exp:'2026-12-03'}),member.keys,new Date('2026-12-03T16:00:00Z')),/有效期/);
  assert.throws(()=>verifyMemberCode(code.slice(0,-2)+'xx',member.keys),/无效/);
  assert.throws(()=>verifyMemberCode(code,{}),/无效/);
  await run(['init','demo','--dir',root,'--vault',vault,'--grade','2','--name','隐私样例']);
  await mkdir(join(vault,'教材'),{recursive:true});
  await writeFile(join(vault,'教材','数学二年级上册-人教版.pdf'),'本机课本原文');
  await writeFile(join(vault,'教材','隐私样例的照片.pdf'),'私人资料');
  await run(['member','activate',code]);
  assert.equal((await run(['member','status'])).tail,'test');
  assert.equal(member.calls.length,0);
  await run(['member','list','--workspace',root]);
  const q = new URL(member.calls[0].url,member.url).searchParams;
  assert.deepEqual([...q.keys()].sort(),['books','cotutor','grade','term']);
  assert.equal(q.get('books'),'数学二年级上册-人教版');
  const lecture = join(root,'lectures/train/lecture.md'), workbook = join(vault,'练习册/火车/workbook.json');
  await mkdir(join(vault,'练习册/火车'),{recursive:true});
  await writeFile(workbook,'自己做的');
  await assert.rejects(pull(true));
  assert.equal(await text(workbook),'自己做的');
  await rm(join(vault,'练习册/火车'),{recursive:true});
  member.state.corrupt = 'workbooks/火车/workbook.json';
  await assert.rejects(pull());
  assert(!existsSync(lecture) && !existsSync(workbook));
  member.state.corrupt = '';
  member.state.badPath = true;
  assert(!MemberDownloadSchema.safeParse(member.manifest()).success);
  await assert.rejects(pull());
  member.state.badPath = false;
  await pull();
  assert.equal(await text(lecture),'第一版');
  assert.equal(await text(workbook),'习题');
  assert(member.calls.filter(c=>c.store).every(c=>!c.auth && c.method==='GET' && !c.body));
  for (const c of member.calls.filter(c=>!c.store)) {
    assert.equal(c.auth,'Bearer '+code);
    if (c.method==='POST') { assert.equal(c.url,'/v1/items/train/download'); assert.deepEqual(Object.keys(JSON.parse(c.body)),['cotutor']); }
    else assert(!c.body);
  }
  const provenance = join(root,'.cotutor/member-items.json');
  assert(JSON.parse(await text(provenance)).items.train.files['vault:练习册/火车/workbook.json']);
  member.item.version++;
  member.content['lectures/train/lecture.md']='第二版';
  member.content['workbooks/火车/workbook.json']='新习题';
  // 模拟进程在第一个部件换好、第二个还没换时退出。下一次 serve 须离线回退整笔。
  const hook = join(home,'power-loss.mjs');
  await writeFile(hook, "import fs from 'node:fs/promises';import {sep} from 'node:path';import {syncBuiltinESMExports} from 'node:module';const move=fs.rename;fs.rename=async(a,b)=>{await move(a,b);if(String(a).endsWith(sep+'new')&&String(b).endsWith(sep+'lectures'+sep+'train'))process.exit(87)};syncBuiltinESMExports();");
  await assert.rejects(pull(false,hook));
  assert(existsSync(join(root,'.cotutor/member-transaction.json')));
  const requests = member.calls.length;
  const server = spawn(process.execPath,[bin,'serve','--workspace',root,'--http','--port','0'],{env,stdio:['ignore','pipe','pipe']});
  const stopped = new Promise(resolve=>server.once('exit',resolve));
  let serveLog = '';
  server.stdout.on('data',chunk=>{ serveLog += chunk; });
  server.stderr.on('data',chunk=>{ serveLog += chunk; });
  try {
    const deadline = Date.now() + 90_000;
    while (!serveLog.includes('cotutor serve {') && server.exitCode === null && Date.now() < deadline) await new Promise(r=>setTimeout(r,100));
    assert(serveLog.includes('cotutor serve {'), '试用服务没有起来 ' + serveLog.slice(-1000));
    assert(!existsSync(join(root,'.cotutor/member-transaction.json')));
    assert.equal(await text(lecture),'第一版'); assert.equal(await text(workbook),'习题');
    assert.equal(JSON.parse(await text(provenance)).items.train.version,1);
    assert.equal(member.calls.length,requests);
  } finally { server.kill(); await stopped; }
  member.state.onObject = async path => {
    if (path === 'workbooks/火车/workbook.json') await writeFile(lecture,'我的讲稿');
  };
  await assert.rejects(pull(), e=>String((e as {stdout: string}).stdout).includes('目录有变动'));
  delete member.state.onObject;
  assert.equal(await text(lecture),'我的讲稿');
  assert.equal(await text(workbook),'习题');
  const changed = await pull();
  assert.deepEqual(changed.kept,['lectures/train/lecture.md']);
  assert.deepEqual(changed.differences['lectures/train/lecture.md'].lines,['- 我的讲稿','+ 第二版']);
  assert.equal(await text(workbook),'新习题');
  await pull(true);
  assert.equal(await text(lecture),'第二版'); assert.equal(await text(lecture+'.bak'),'我的讲稿');
  if (process.platform!=='win32') assert.equal((await stat(join(home,'.config/cotutor/member.json'))).mode&0o777,0o600);
  for (const error of [401,403,426]) { member.state.error=error; await assert.rejects(pull(),e=>String((e as { stdout:string }).stdout).includes('服务端拒绝')); }
  member.state.error=0;
  const sibling = join(home,'sibling'), external = await mkdtemp(join(tmpdir(),'member-external-'));
  try {
    await run(['init','sibling','--dir',sibling,'--grade','2']);
    const cfgFile = join(sibling,'cotutor.json'), cfg = JSON.parse(await text(cfgFile));
    cfg.paths.workbooks = external;
    await writeFile(cfgFile,JSON.stringify(cfg));
    await run(['member','pull','train','--workspace',sibling]);
    member.content['workbooks/火车/workbook.json'] = '试用版';
    member.item.version++;
    await run(['member','pull','train','--workspace',sibling,'--sandbox']);
    const box = join(home,'.sandbox/sibling');
    const local = JSON.parse(await text(join(box,'cotutor.json'))).paths.workbooks;
    assert(local.startsWith(box) && (await text(join(local,'火车/workbook.json'))) === '试用版');
    assert.equal(await text(join(external,'火车/workbook.json')),'新习题');
    assert.equal(JSON.parse(await text(join(sibling,'.cotutor/member-items.json'))).items.train.version,2);
  } finally { await rm(external,{recursive:true,force:true}); }
  await run(['member','forget']);
  await assert.rejects(run(['member','activate',member.issue({exp:'2025-02-01'})]));
  const after = member.calls.length;
  await writeFile(join(home,'.config/cotutor/member.json'),JSON.stringify({code:member.issue({exp:'2025-02-01'})}));
  await assert.rejects(pull());
  assert.equal(member.calls.length,after); assert.equal(await text(workbook),'新习题');
  console.log('会员命令、字段、跨部件故障恢复、内容更新与离线使用通过');
} finally { await member.close(); await rm(home,{recursive:true,force:true}); await rm(vault,{recursive:true,force:true}); }
