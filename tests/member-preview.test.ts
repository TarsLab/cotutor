/** 无课本的临时家庭走会员预览。测试对象是短二进制夹具，只验证传输、边界和分段，不访问真实配音服务。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fakeMember } from './_fake-member.ts';
import { BOOK_INDEX_VERSION, type MemberTextbookPreview } from '../src/schema/index.ts';

const home = await mkdtemp(join(tmpdir(), 'member-preview-'));
process.env.HOME = process.env.USERPROFILE = home;
delete process.env.COTUTOR_WORKSPACE;
const member = await fakeMember();
process.env.COTUTOR_MEMBER_URL = member.url;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { root } = await initWorkspace({ slug: 'preview', grade: 2 });
const ctx = createContext(loadWorkspace(root));
const choice = { source: 'a'.repeat(64), sha256: 'b'.repeat(64) };
const data = Buffer.from([73, 68, 51, 255, 0, 54, 138]);
const audio = { sha256: createHash('sha256').update(data).digest('hex'), bytes: data.length };
const preview: MemberTextbookPreview = {
  v: 1, ...choice, title: '样课', page: 44, printed: 39, voice: '龙安灵心', voiceId: 'longanlingxin_v3.1', durationMs: 3000,
  segments: [
    { id: 'p1', kind: 'title', text: '样课', box: [350, 100, 650, 120], startMs: 100, endMs: 1100 },
    { id: 'p2', kind: 'line', text: '读一读', box: [100, 200, 900, 230], startMs: 1200, endMs: 3000 },
  ],
  audio: { ...audio, url: member.objectUrl + '/sample.mp3' },
};
async function post(path: string, body: object, status = 200) {
  const result = await route('POST', '/api/parent/member/' + path, ctx, body);
  const text = JSON.stringify(result.json);
  assert.equal(result.status, status, text);
  assert(!text.includes(member.token) && !text.includes(member.objectUrl) && !text.includes('sample.mp3'));
  return JSON.parse(text);
}
const listen = (status = 200) => post('textbooks/preview', choice, status);
try {
  await listen(401);
  const { attemptId } = await post('login/start', { label: '测试电脑' });
  await post('login/poll', { attemptId });
  member.calls.length = 0;
  await post('textbooks/preview', { ...choice, url: preview.audio.url }, 400);
  await post('textbooks/preview', { ...choice, sha256: '../other' }, 400);
  assert.equal(member.calls.length, 0);

  member.textbooks.books.push({
    ...choice, name: '语文二年级上册-统编版', pages: 126, extractor: BOOK_INDEX_VERSION, revision: 4, bytes: 600, preview: true,
  });
  const catalog = await post('textbooks', {});
  assert.equal(catalog.books[0].state, 'missing');
  assert.equal(catalog.books[0].preview, true);
  assert.deepEqual(member.calls.map(c => c.url), ['/v1/textbooks?previews=1']);
  member.textbooks.legacy = true;
  assert.equal((await post('textbooks', {})).books[0].preview, undefined);
  assert.deepEqual(member.calls.slice(1).map(c => c.url), ['/v1/textbooks?previews=1', '/v1/textbooks']);
  member.textbooks.legacy = false;
  const before = await readdir(root, { recursive: true });
  member.calls.length = 0;
  member.profile.active = false;
  await listen(403);
  member.profile.active = true;
  await listen(404);
  member.content['sample.mp3'] = data;
  for (const change of [
    { source: '0'.repeat(64) }, { sha256: '0'.repeat(64) },
  ]) {
    member.textbooks.preview = { ...preview, ...change };
    await listen(409);
  }
  const [first, second] = preview.segments;
  for (const change of [
    { extra: true }, { durationMs: 2500 }, { voiceId: 'unavailable' }, { segments: [] },
    { segments: [first, { ...second, id: first.id }] }, { segments: [first, { ...second, startMs: 950 }] },
    { segments: [{ ...first, box: [0, 0, 5, 1001] }] }, { segments: [{ ...first, box: [7, 2, 7, 5] }] },
    { audio: { ...preview.audio, bytes: 2 * 1024 * 1024 + 1 } },
    { audio: { ...preview.audio, url: 'file:///sample.mp3' } },
  ]) {
    member.textbooks.preview = { ...preview, ...change };
    await listen(502);
  }
  assert(!member.calls.some(c => c.store));
  for (const change of [{ bytes: data.length - 1 }, { bytes: data.length + 1 }, { sha256: 'c'.repeat(64) }]) {
    member.textbooks.preview = { ...preview, audio: { ...preview.audio, ...change } };
    await listen(502);
  }
  member.textbooks.preview = preview;
  assert.deepEqual(await listen(), { ...preview, audio: { ...audio, base64: data.toString('base64') } });
  assert.equal(member.calls.filter(c => c.store).length, 4);
  for (const call of member.calls) {
    assert.equal(call.method, 'GET');
    assert.equal(call.body, '');
    assert.equal(call.auth, call.store ? undefined : 'Bearer ' + member.token);
    assert.equal(call.url, call.store ? '/sample.mp3' : '/v1/textbooks/' + choice.sha256 + '/preview');
  }
  assert.deepEqual((await readdir(root, { recursive: true })).sort(), before.sort());
  console.log('无 PDF 的会员试听、片段校验、权限和旧目录兼容通过');
} finally {
  await member.close();
  await rm(home, { recursive: true, force: true });
}
