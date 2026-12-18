/** 只连接本地会话服务。多个真实 CLI 与家长进程共用临时 HOME，强制过期、丢响应与换户。 */
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { memberRequest, memberStatus, logoutMember, startMemberLogin } from '../src/app/member/auth.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-rotate-'));
process.env.HOME = process.env.USERPROFILE = home;
const random = () => randomBytes(32).toString('base64url');
const profile = {
  devices: [{ id: randomUUID(), label: '书房', current: true, issued: '2026-12-16T00:00:00Z' }],
  active: true, coverageEnd: '2027-01-15T00:00:00Z', betaEnd: '2027-03-16T00:00:00Z',
  serverTime: '2026-12-17T00:00:00Z', sessionExpiresAt: '2027-03-17T00:00:00Z',
  accessExpiresAt: '2026-12-17T01:00:00Z', sessionMaxEnd: '2027-12-16T00:00:00Z',
};
let token = random(), refreshToken = random(), expired = false, rotations = 0;
let mode = '', dropped = '', loggedOut = false;
let beforeFailure: (() => Promise<void>) | undefined;
const calls: string[] = [];
const server = createServer(async (req, res) => {
  const path = req.url!, header = req.headers.authorization;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c);
  const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
  calls.push(path);
  const reply = (value: unknown, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
  if (path === '/beta/api/pair') {
    const ticket = random() + '.' + random();
    return reply({ ticket, check:'A12345', secret:random(), link:base+'#pair='+ticket, expires:Math.floor(Date.now()/1000)+120 });
  }
  if (path === '/beta/api/claim') return reply({ ...profile, token, refreshToken });
  if (path === '/beta/api/refresh') {
    assert.equal(header, undefined);
    assert.deepEqual(Object.keys(body), ['refreshToken']);
    if (dropped && body.refreshToken === dropped) {
      dropped = '';
      return reply({ ...profile, token, refreshToken });
    }
    if (mode === 'offline') return reply({ reason:'service' }, 503);
    if (mode === 'revoked' || body.refreshToken !== refreshToken) return reply({ reason:'unauthorized' }, 401);
    if (mode === 'unrelated') return reply({ ...profile, token, refreshToken, devices:[{ ...profile.devices[0], id:randomUUID() }] });
    rotations++;
    expired = false;
    token = random();
    refreshToken = random();
    if (mode === 'drop' || mode === 'partial') {
      dropped = body.refreshToken;
      if (mode === 'partial') res.writeHead(200, { 'content-type': 'application/json' }).end('{"token":');
      else res.destroy();
      return;
    }
    await delay(95);
    return reply({ ...profile, token, refreshToken });
  }
  assert(!JSON.stringify(body).includes(refreshToken));
  if (expired || header !== 'Bearer ' + token) {
    await beforeFailure?.();
    return reply({ reason:expired ? 'access_expired' : 'unauthorized' }, 401);
  }
  if (path === '/beta/api/logout') return reply({ loggedOut:loggedOut=true });
  if (path === '/beta/v1/me') return reply(profile);
  if (!profile.active) return reply({ reason:'membership_expired' },403);
  return reply({ path, body });
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/beta';
process.env.COTUTOR_MEMBER_URL = base;
const file = join(home, '.config/cotutor/member-sessions', createHash('sha256').update(base).digest('hex') + '.json');
const saved = async () => JSON.parse(await readFile(file, 'utf8'));
const cliStatus = async () => {
  const { stdout, stderr } = await promisify(execFile)(process.execPath, [join(import.meta.dirname, '../bin/cotutor.js'), 'member', 'status', '--json']);
  assert(!(stdout+stderr).includes(token) && !(stdout+stderr).includes(refreshToken));
  const result = JSON.parse(stdout);
  assert.equal(result.loggedIn, true);
  assert.equal(result.sessionExpiresAt, profile.sessionExpiresAt);
  assert.equal(result.sessionMaxEnd, profile.sessionMaxEnd);
};
try {
  const login = async () => assert.equal((await (await startMemberLogin()).claim())?.loggedIn, true);
  await login();
  assert.equal((await saved()).refreshToken, refreshToken);
  // 两个进程都先读到旧凭据，再同时进入续期。
  expired = true;
  let failures = 0;
  let release!: () => void;
  const both = new Promise<void>(resolve => { release = resolve; });
  beforeFailure = async () => {
    if (++failures === 2) release();
    if (failures <= 2) await both;
  };
  const timeout = setTimeout(() => release(), 10_000);
  await Promise.all([cliStatus(), cliStatus()]);
  clearTimeout(timeout);
  assert.equal(failures, 2);
  assert.equal(rotations, 1);
  assert.equal(calls.filter(p => p === '/beta/api/refresh').length, 1);
  assert.equal((await saved()).token, token);
  if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600);
  beforeFailure = undefined;

  // 同进程并发、重发原请求。新命令可在本机服务不重启时复用结果。
  const request = await memberRequest();
  expired = true;
  const body = { cotutor:'0.6.1' };
  const path = '/v1/items/train/download';
  const [,download] = await Promise.all([memberStatus(), request(path,body)]);
  assert.equal(rotations, 2);
  assert.deepEqual(download, {path:'/beta'+path,body});
  await cliStatus();
  const previous = await saved();
  expired = true;
  mode = 'offline';
  await assert.rejects(memberStatus(), {status:503});
  await assert.rejects(logoutMember(), {status:503});
  assert.deepEqual(await saved(),previous);
  mode = 'unrelated';
  await assert.rejects(memberStatus());
  assert.deepEqual(await saved(),previous);
  mode = 'drop';
  await request('/v1/catalog');
  assert.equal(dropped, '');
  assert.equal(rotations, 3);
  assert.equal((await saved()).refreshToken, refreshToken);
  // 访问令牌失效返回 unauthorized，刷新已完成但正文中途断开。
  token = random();
  mode = 'partial';
  await request('/v1/guides/guide-1');
  assert.equal(dropped, '');
  assert.equal(rotations, 4);
  assert.equal((await saved()).refreshToken, refreshToken);
  mode = '';
  profile.active = false;
  await assert.rejects(request(path, body), {status:403});
  assert.equal(rotations,4);
  expired = true;
  const inactive = await memberStatus();
  assert(inactive.loggedIn && !inactive.active);
  assert.equal(rotations,5);
  profile.active = true;
  assert.equal((await memberStatus()).active,true);
  expired = true;
  await logoutMember();
  assert(loggedOut);
  assert.equal(rotations,6);
  await assert.rejects(saved(),{code:'ENOENT'});

  await login();
  const stale = await memberRequest();
  const other = { ...(await saved()), deviceId:randomUUID(), token:random(), refreshToken:random() };
  const count = calls.length;
  // 旧请求在途时切换家庭。不能替新家庭续期或重发旧下载。
  expired = true;
  beforeFailure = async () => writeFile(file,JSON.stringify(other));
  await assert.rejects(stale(path,body),{status:401});
  await assert.rejects(stale(path,body),{status:401});
  assert.deepEqual(await saved(),other);
  assert.equal(calls.length,count+1);
  beforeFailure = undefined;
  mode = 'revoked';
  await writeFile(file,JSON.stringify({...other,base:base+'/wrong'}));
  assert.equal((await memberStatus()).loggedIn,false);
  assert.equal(calls.length,count+1);
  await writeFile(file,JSON.stringify(other));
  assert.equal((await memberStatus()).loggedIn,false);
  await assert.rejects(saved(),{code:'ENOENT'});
  console.log('会员自动续期、跨进程轮换、断网、换户与撤销通过');
} finally {
  server.close();
  server.closeAllConnections();
  await rm(home,{recursive:true,force:true});
}
