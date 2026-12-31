/** 书架封面的后台下载。临时家庭加回环会员服务，从首页接口核对孩子实际拿到的图。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { fakeMember } from './_fake-member.ts';
import { pdfIdentity } from '../src/memory/textbook-pdf.ts';

const home = await mkdtemp(join(tmpdir(), 'member-covers-'));
process.env.HOME = process.env.USERPROFILE = home;
delete process.env.COTUTOR_WORKSPACE;
const member = await fakeMember(), live = globalThis.fetch;
process.env.COTUTOR_MEMBER_URL = member.url;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { startMemberLogin, logoutMember } = await import('../src/app/member/auth.ts');
  const { guideUpdates } = await import('../src/app/member/guide-updates.ts');
  const { syncShelfCovers } = await import('../src/app/member/covers.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { root } = await initWorkspace({ slug: 'cover-test', grade: 2 });
  const ws = loadWorkspace(root), file = '数学二年级上册-试验版.pdf', other = '数学三年级下册-试验版.pdf';
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(join(ws.paths.textbooks, file), makePdf([['PINE']]));
  await writeFile(join(ws.paths.textbooks, other), makePdf([['ELM']]));
  const math = ws.config.tutors['math-tutor'];
  math.book = file;
  math.bookTerm = (await (await import('../src/app/textbook-shelf.ts')).bookNeeds(ws)).find(t => t.tutor === 'math-tutor')!.season;
  const { sha256: source } = await pdfIdentity(join(ws.paths.textbooks, file));

  let cover: { status: number; data: unknown };
  const offer = (name: string, body: Buffer) => {
    member.content[name] = body;
    cover = { status: 200, data: { v: 1, source, sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length, url: member.objectUrl + '/' + name } };
  };
  const webp = (text: string) => Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBPVP8 '), Buffer.from(text)]);
  const requests: Request[] = [];
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init), { hostname, pathname } = new URL(req.url);
    if (hostname !== '127.0.0.1') throw Error('仅允许回环请求');
    if (pathname.includes('/v1/covers/')) {
      requests.push(req);
      return Response.json(cover.data, { status: cover.status });
    }
    if (req.url.startsWith(member.objectUrl)) requests.push(req);
    return live(input, init);
  };
  let now = 0;
  const updates = guideUpdates(() => ws, () => false, () => now);
  const check = async () => {
    requests.length = 0;
    await updates.check();
    return requests.map(r => new URL(r.url).pathname.replace('/beta/v1/covers/v1/' + source + '.json', '查'));
  };
  const ctx = createContext(ws);
  const shown = async () => {
    const { pages } = (await route('GET', '/api/kid/home', ctx)).json as { pages: { tutor: string; tiles: { id: string; cover?: { shelfImage?: string } }[] }[] };
    const url = pages.find(p => p.tutor === 'math-tutor')!.tiles.find(t => t.id === 'textbook')!.cover?.shelfImage;
    if (!url) return null;
    const got = await route('GET', url, ctx);
    assert.equal(got.contentType, 'image/webp');
    return readFile(got.file!);
  };

  offer('one', webp('一'));
  assert.deepEqual(await check(), [], '没登录不联网');
  assert.equal(await shown(), null, '没登录用原封面');
  await (await startMemberLogin()).claim();
  assert.deepEqual(await check(), ['查', '/one'], '只查摆在首页的册');
  assert.equal(requests[0].headers.get('authorization'), 'Bearer ' + member.token);
  assert.ok(!requests[1].headers.has('authorization'), '取图不带会员凭据');
  assert.deepEqual(await shown(), webp('一'));
  assert.deepEqual(await check(), [], '当天不再查');

  now += 86_400_000;
  assert.deepEqual(await check(), ['查'], '没换图不重下');
  now += 86_400_000;
  offer('two', webp('二'));
  member.state.corrupt = 'two';
  assert.deepEqual(await check(), ['查', '/two']);
  assert.deepEqual(await shown(), webp('一'), '下坏了保留旧图');
  assert.deepEqual(await check(), []);
  now += 15 * 60_000;
  member.state.corrupt = '';
  assert.deepEqual(await check(), ['查', '/two'], '失败后隔一会儿再试');
  assert.deepEqual(await shown(), webp('二'));

  now += 86_400_000;
  offer('html', Buffer.from('<svg onload=alert(1)>'));
  await check();
  assert.deepEqual(await shown(), webp('二'), '不是 WebP 的不收');
  now += 86_400_000;
  offer('three', webp('三'));
  (cover!.data as { source: string }).source = 'a'.repeat(64);
  assert.deepEqual(await check(), ['查'], '别的书的封面不取');
  now += 86_400_000;
  cover = { status: 404, data: { reason: 'cover_missing' } };
  assert.deepEqual(await check(), ['查']);
  assert.deepEqual(await shown(), webp('二'), '云端撤下后本机照用');
  now += 86_400_000 - 1;
  assert.deepEqual(await check(), [], '没有封面当天不反复问');
  requests.length = 0;
  await syncShelfCovers({ ...ws, sandbox: { from: root, vault: ws.paths.vault, forkedAt: new Date().toISOString() } });
  assert.equal(requests.length, 0, '试用副本不联网');
  await logoutMember();
  assert.deepEqual(await shown(), webp('二'), '退出登录后仍能用');
  updates.stop();
  console.log('书架封面登录后下载、换图、失败重试与离线保留通过');
} finally {
  globalThis.fetch = live;
  await member.close();
  await rm(home, { recursive: true, force: true });
}
