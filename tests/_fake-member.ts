/** 会员 CLI 的两个本地 HTTP 对端，分别记录到会员服务和文件存储的请求。临时设备凭据与短时浏览器确认分开。 */
import { createServer, type IncomingMessage } from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { MemberDownload, MemberItem } from '../src/schema/member.ts';
import type { ProgramPatch } from '../src/schema/program-patch.ts';
import type { MemberTextbook, ZoneRelease } from '../src/schema/zone-pack.ts';

export async function fakeMember() {
  const random = () => randomBytes(32).toString('base64url');
  const token = random(), secret = random(), ticket = random() + '.' + random(), deviceKey = random() + '.' + random();
  const profile = { devices: [{ id: randomUUID(), label: '书房电脑', current: true, issued: new Date().toISOString() }],
    active: true, coverageEnd:'2099-01-01T00:00:00Z', betaEnd:'2099-02-01T00:00:00Z', serverTime:new Date().toISOString() };
  const login = { waiting: false, badLink: false, loggedIn:false, badToken:false, expired:false, retryAt: '', renewable:false };
  const calls: { store: boolean; url: string; auth?: string; method?: string; body: string }[] = [];
  async function record(req: IncomingMessage, store: boolean) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    calls.push({ store, url: store ? req.url! : req.url!.replace(/^\/beta/, ""), auth: req.headers.authorization, method: req.method, body: Buffer.concat(chunks).toString() });
  }
  const item: MemberItem = { id: 'train', title: '火车', grade: 2, term: '上', subject: '数学', source: { edition: '人教版' }, summary: '', minCotutor: '0.5.0', version: 1, size: 0, parts: [{ kind:'lecture', name:'train' }, { kind:'workbook', name:'火车' }] };
  const content: Record<string,string | Buffer> = { 'lectures/train/lecture.md': '第一版', 'lectures/train/video.mp4': '影片', 'workbooks/火车/workbook.json': '习题' };
  const state: { error: number; reason?: string; empty?: boolean; corrupt: string; interrupt?: string; badPath: boolean; onObject?: (path: string) => Promise<void> } = { error: 0, corrupt: '', badPath: false };
  const listen = async (server: ReturnType<typeof createServer>) => {
    await new Promise<void>(yes=>server.listen(0,'127.0.0.1', yes));
    return 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  };
  const objects = createServer(async (req,res) => {
    await record(req, true);
    const path = decodeURIComponent(req.url!.slice(1));
    await state.onObject?.(path);
    if (path === state.interrupt) {
      const file = Buffer.from(content[path]);
      res.writeHead(200, { 'content-length': file.length });
      res.write(file.subarray(0, file.length >> 1), () => res.destroy());
      return;
    }
    res.end(path === state.corrupt ? '坏' : content[path]);
  });
  const objectUrl = await listen(objects);
  const textbooks: { books: MemberTextbook[]; release?: Omit<ZoneRelease, 'url'>; legacy?: boolean; locked?: boolean; preview?: unknown; program?: ProgramPatch } = { books: [] };
  function manifest(): MemberDownload {
    const files = Object.entries(content).map(([path, data]) => ({
      path, size: Buffer.byteLength(data), sha256: 'sha256:' + createHash('sha256').update(data).digest('hex'), url: objectUrl + '/' + encodeURIComponent(path),
    }));
    item.size = files.reduce((n,f)=>n+f.size,0);
    if (state.badPath) files[0].path = '../其他目录/lecture.md';
    return { item, files };
  }
  const api = createServer(async (req,res) => {
    await record(req, false);
    res.setHeader('content-type', 'application/json');
    const q = calls.at(-1)!;
    const send = (data: unknown, status = 200) => res.writeHead(status).end(JSON.stringify(data));
    if (!req.url?.startsWith('/beta/')) return send({reason:'route_missing'},404);
    if (q.url === '/api/pair') {
      const { label, client } = JSON.parse(q.body);
      if (!label || client !== 'cli' || q.auth) return send({reason:'invalid_pair'},400);
      profile.devices[0].label = label;
      return send({ticket, secret, deviceKey, check:'A013BC', expires:Math.floor(Date.now()/1000)+(login.expired ? -1 : 120),
        link:(login.badLink ? url+'/wrong' : url) + '#pair=' + ticket});
    }
    if (q.url === '/api/claim') {
      const data = JSON.parse(q.body);
      if (q.auth || data.ticket !== ticket || data.secret !== secret) return send({reason:'invalid_pair'},400);
      if (login.waiting) { login.waiting = false; return send({reason:'waiting'},202); }
      if (login.retryAt) return send({reason:'switch_limited',message:'switch_limited',retryAt:login.retryAt},429);
      login.loggedIn = true;
      return send({...profile, token:login.badToken ? 'invalid' : token, ...(login.renewable ? { refreshToken: random() } : {})});
    }
    if (q.auth !== 'Bearer ' + token || !login.loggedIn) return send({reason:'unauthorized'},401);
    if (state.error) return send({ reason:state.reason || 'refused', message:'服务端拒绝这次下载。' },state.error);
    if (q.url === '/api/logout') { login.loggedIn = false; return send({loggedOut:true}); }
    if (q.url === '/v1/me') return send(profile);
    if (!profile.active) return send({reason:'membership_expired'},403);
    if (q.url === '/v1/textbooks') return send({ books: textbooks.books.map(({ preview: _preview, ...b }) => b) });
    if (q.url === '/v1/textbooks?previews=1') return textbooks.legacy ? send({ reason: 'request' }, 400) : send({ books: textbooks.books });
    if (/^\/v1\/textbooks\/[a-f0-9]{64}\/preview$/.test(q.url))
      return textbooks.preview ? send(textbooks.preview) : send({ reason: 'preview_missing' }, 404);
    if (q.url.startsWith('/v1/guides/')) return textbooks.locked ? send({ reason: 'book_not_owned' }, 403) : send({ reason: 'guide_missing' }, 404);
    if (q.url.startsWith('/v1/programs/')) {
      if (textbooks.locked) return send({ reason: 'book_not_owned' }, 403);
      if (!textbooks.program) return send({ reason: 'program_missing' }, 404);
      return send(new URL(q.url, url).searchParams.get('check') === '1' ? textbooks.program :
        { ...textbooks.program, url: objectUrl + '/program.zones.json' });
    }
    if (q.url.startsWith('/v1/zones/')) {
      return textbooks.release ? send({ ...textbooks.release, url: objectUrl + '/basic.zones.json' }) : send({ reason:'missing' },404);
    }
    const m = manifest();
    send(q.url.startsWith('/v1/catalog?') ? { items: state.empty ? [] : [m.item] } : m);
  });
  const url = await listen(api) + '/beta';
  return { login, token, secret, ticket, deviceKey, profile, calls, state, url, objectUrl, item, content, manifest, textbooks, close: async () => {
    await Promise.all([api,objects].map(s => new Promise<void>(yes=>s.close(()=>yes()))));
  } };
}
