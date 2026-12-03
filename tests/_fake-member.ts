/** 会员 CLI 的两个本地 HTTP 对端，分别记录到会员服务和文件存储的请求。每轮测试在临时家里生成钥对。 */
import { createServer, type IncomingMessage } from 'node:http';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { MemberDownload, MemberItem, MemberPayload } from '../src/schema/member.ts';

export async function fakeMember() {
  const pair = generateKeyPairSync('ed25519');
  const keys = { test: pair.publicKey.export({ format: 'pem', type: 'spki' }).toString() };
  const issue = (extra: Partial<MemberPayload> = {}) => {
    const p = { id: 'm-test', k: 'test', tier: 'basic', iat: '2025-01-01', exp: '2099-01-01', ...extra };
    const head = 'CM1.' + Buffer.from(JSON.stringify(p)).toString('base64url');
    return head + '.' + sign(null, Buffer.from(head), pair.privateKey).toString('base64url');
  };
  const calls: { store: boolean; url: string; auth?: string; method?: string; body: string }[] = [];
  async function record(req: IncomingMessage, store: boolean) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    calls.push({ store, url: req.url!, auth: req.headers.authorization, method: req.method, body: Buffer.concat(chunks).toString() });
  }
  const item: MemberItem = { id: 'train', title: '火车', grade: 2, term: '上', subject: '数学', source: { edition: '人教版' }, summary: '', minCotutor: '0.5.0', version: 1, size: 0, parts: [{ kind:'lecture', name:'train' }, { kind:'workbook', name:'火车' }] };
  const content: Record<string,string | Buffer> = { 'lectures/train/lecture.md': '第一版', 'lectures/train/video.mp4': '影片', 'workbooks/火车/workbook.json': '习题' };
  const state: { error: number; reason?: string; empty?: boolean; corrupt: string; badPath: boolean; onObject?: (path: string) => Promise<void> } = { error: 0, corrupt: '', badPath: false };
  const listen = async (server: ReturnType<typeof createServer>) => {
    await new Promise<void>(yes=>server.listen(0,'127.0.0.1', yes));
    return 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  };
  const objects = createServer(async (req,res) => {
    await record(req, true);
    const path = decodeURIComponent(req.url!.slice(1));
    await state.onObject?.(path);
    res.end(path === state.corrupt ? '坏' : content[path]);
  });
  const objectUrl = await listen(objects);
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
    if (state.error) { res.writeHead(state.error).end(JSON.stringify({ reason:state.reason || 'refused', message:state.reason === 'revoked' ? '这张激活码已被吊销。' : '服务端拒绝这次下载。' })); return; }
    const m = manifest();
    res.end(JSON.stringify(req.url?.startsWith('/v1/catalog?') ? { items: state.empty ? [] : [m.item] } : m));
  });
  const url = await listen(api);
  return { keys, issue, calls, state, url, item, content, manifest, close: async () => {
    await Promise.all([api,objects].map(s => new Promise<void>(yes=>s.close(()=>yes()))));
  } };
}
