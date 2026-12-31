/**
 * 访问控制改动后运行 node scripts/probe-lan-access.mjs [网卡名]。
 * 在本机私网 IPv4 和回环地址各开临时服务，只收同一地址的自连。请求走实际套接字，
 * 让服务自己区分来源和 TLS。验证不了另一台设备的路由、防火墙、扫码和浏览器行为。
 * 临时家庭用合成 PDF 和测试 Key。只有探针客户端信任仓库里的测试证书。
 */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeKeys } from '../tests/_keys.ts';
import { makePdf } from '../tests/_text-pdf.ts';

const name = process.argv[2];
const lan = Object.entries(networkInterfaces())
  .filter(([id]) => !name || id === name)
  .flatMap(([, addresses]) => addresses)
  .find(a => a.family === 'IPv4' && !a.internal && /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(a.address));
assert.ok(lan, '未找到私网 IPv4，请接入家庭网络，必要时指定网卡名。');
const home = await mkdtemp(join(tmpdir(), 'cotutor-lan-access-'));
process.env.HOME = process.env.USERPROFILE = home;
for (const k of Object.keys(process.env)) if (k.startsWith('COTUTOR_')) delete process.env[k];
let outbound = 0;
globalThis.fetch = async () => { outbound++; throw Error('探针不访问外部服务'); };
const servers = [];
const file = '数学二年级下册-试验版.pdf', query = new URLSearchParams({ b: file, p: '1' });
const pdf = makePdf([['BIRCH']]);
const pin = '2468';
const sentry = 'LAN-PROBE-PRIVATE';

async function start(host, ctx, tls) {
  const { createHandler } = await import('../src/app/http/app.ts');
  const { liveUpgrade } = await import('../src/app/ws/route.ts');
  const handler = createHandler(ctx);
  const server = tls ? https.createServer(tls, handler) : http.createServer(handler);
  server.prependListener('connection', socket => {
    if (socket.remoteAddress !== host) socket.destroy();
  });
  server.on('upgrade', async (req, socket, head) => {
    if (!await liveUpgrade(req, socket, head, ctx)) socket.destroy();
  });
  server.listen(0, host);
  await once(server, 'listening');
  servers.push(server);
  const port = server.address().port;
  const origin = (tls ? 'https' : 'http') + '://' + host + ':' + port;
  ctx.listen = () => ({ https: !!tls, ip: origin, name: origin });
  return async (path, status, { method = 'GET', body, cookie, type = 'application/json', upgrade } = {}) => {
    const headers = { origin, 'content-type': type, ...(cookie && { cookie }) };
    if (upgrade) Object.assign(headers, { connection: 'Upgrade', upgrade: 'websocket',
      'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==' });
    const req = (tls ? https : http).request({ host, port, method, path, headers, agent: false,
      localAddress: host, ...(tls && { ca: tls.cert, servername: 'localhost' }) });
    req.setTimeout(10000, () => req.destroy(Error('请求超时 ' + path)));
    req.end(body && (Buffer.isBuffer(body) ? body : JSON.stringify(body)));
    const [res] = await once(req, 'response');
    const chunks = [];
    for await (const chunk of res) chunks.push(chunk);
    const data = Buffer.concat(chunks);
    assert.equal(res.statusCode, status, `${tls ? 'HTTPS' : 'HTTP'} ${host === lan.address ? '私网' : '回环'} ${method} ${path}`);
    if (status === 403) {
      assert.ok(!res.headers['set-cookie'] && !data.includes(sentry) && !data.includes(home), path);
      assert.ok(!data.includes("fetch('/api/auth'"), '拒绝页不显示 PIN 表单');
    }
    return { data, headers: res.headers, json: () => JSON.parse(data.toString()) };
  };
}

async function child(get, ready) {
  await get('/', 200);
  const home = (await get('/api/kid/home', 200)).json();
  assert.equal(home.ready, ready);
  assert.equal(home.tutors.some(t => t.capabilities.live), ready);
  const day = (await get('/api/kid/conversations/math-tutor/today', 200)).json();
  assert.equal(day.capabilities.live, ready);
  assert.equal(day.thread, null);
  assert.deepEqual((await get('/api/kid/textbook/pdf?' + query, 200)).data, pdf);
  const lines = (await get('/api/kid/textbook/lines?' + query, 200)).json();
  assert.equal(lines.pages[0].lines[0].text, 'BIRCH');
}

async function protectedHttp(get, cookie) {
  for (const path of ['/parent', '/parent/home', '/parent/member', '/parent/qr', '/dev', '/preview', '/reel',
    '/dictation?reel=test', '/api/dictation', '/api/audio/math-tutor/2027-01-05.live/100000.wav',
    '/api/auth', '/api/config', '/api/workspace', '/api/overview/today', '/api/dev/devices', '/api/parent/books',
    '/api/parent/vault/tree', '/api/parent/courseware', '/api/parent/bailian', '/api/parent/member'])
    await get(path, 403, { cookie });
  await get('/api/parent/books', 403, { method: 'HEAD', cookie });
  await get('/api/auth', 403, { method: 'POST', body: { pin }, cookie });
  await get('/api/parent/bailian', 403, { method: 'PUT', body: {}, cookie });
  await get('/api/parent/member/catalog', 403, { method: 'POST', body: {}, cookie });
  await get('/api/parent/books/upload?file=test.pdf', 403, { method: 'POST', body: pdf, type: 'application/pdf', cookie });
  // 选不存在的老师，确认 WebSocket 分派也受限制，不会真正启动通话。
  await get('/api/live/nope-tutor/ws', 403, { upgrade: true, cookie });
  const health = (await get('/api/health', 200, { cookie })).json();
  assert.deepEqual(health, { ok: true }, 'HTTP 远端健康检查不含诊断和配置');
}

try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext } = await import('../src/app/http/app.ts');
  const { setPin } = await import('../src/app/http/access.ts');
  const now = () => new Date(2027, 0, 5, 10);
  const { root } = await initWorkspace({ slug: 'lan', grade: 2, now: now(), dir: join(home, 'ws') });
  const ws = loadWorkspace(root);
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(join(ws.paths.textbooks, file), pdf);
  await writeFile(join(ws.paths.vault, sentry + '.md'), sentry);
  const context = () => createContext(ws, { now, env: { HOME: home } });
  const local = await start('127.0.0.1', context());
  const plain = await start(lan.address, context());
  await child(plain, false);
  await protectedHttp(plain);
  // 请求体连 JSON 都无法解析时也必须先拒绝远程管理，不能把 PIN 交给业务逻辑。
  await plain('/api/auth', 403, { method: 'POST', body: Buffer.from('{') });
  await local('/parent/home', 200);
  await local('/parent/qr?to=parent', 403);
  assert.ok((await local('/api/parent/vault/tree', 200)).data.includes(sentry));
  console.log('HTTP 无 PIN，私网自学和本机家长权限通过');

  writeKeys(home, { payg: 'sk-0123456789abcdef0123', workspaceId: 'llm-test' });
  const fixture = join(import.meta.dirname, '../tests/fixtures/tls');
  const secure = await start(lan.address, context(), {
    cert: await readFile(join(fixture, 'cert.pem')), key: await readFile(join(fixture, 'key.pem')),
  });
  await child(secure, true);
  await secure('/api/live/nope-tutor/ws', 404, { upgrade: true });
  await secure('/parent/home', 200);
  await secure('/api/parent/vault/tree', 403);
  await secure('/api/parent/member', 403);
  await setPin(pin);
  await local('/dev', 200);
  await local('/api/config', 200);
  await child(plain, false);
  await protectedHttp(plain);
  await child(secure, true);
  await secure('/parent/home', 401);
  await secure('/api/config', 401);
  const login = await secure('/api/auth', 200, { method: 'POST', body: { pin } });
  const [header] = login.headers['set-cookie'];
  assert.match(header, /; Secure(?:;|$)/i);
  assert.match(header, /; HttpOnly(?:;|$)/i);
  const cookie = header.split(';')[0];
  for (const path of ['/parent/home', '/parent/qr?to=parent', '/dev', '/api/config', '/api/parent/member'])
    await secure(path, 200, { cookie });
  assert.ok((await secure('/api/parent/vault/tree', 200, { cookie })).data.includes(sentry));
  await protectedHttp(plain, cookie);
  assert.equal(outbound, 0);
  console.log('HTTP 已设 PIN、HTTPS 家长登录、私网孩子课本及会话隔离通过。仅本机网卡自连。');
} finally {
  await Promise.all(servers.map(server => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  })));
  await rm(home, { recursive: true, force: true });
}
