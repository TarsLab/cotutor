/**
 * 整册交付探针的本机会员端。复用发布校验、云函数路由与私有对象签名逻辑，
 * 原件和音频仅进临时家庭与内存桶。会话、权益、撤回均仅在本进程存在。
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guideSources } from '../../cotutor-member/tools/publish-guides.mjs';
import { combineGuideUnits, compileGuideUnit } from '../src/memory/textbook-guide-pack.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { memoryGuideBucket, prepareBookGuide, publishBetaGuides } from '../../cotutor-member/scripts/beta-publish-guides.mjs';
import { withdrawGuide } from '../../cotutor-member/scripts/beta-withdraw-guide.mjs';
import beta from '../../cotutor-member/cloudfunctions/cotutor-beta/index.js';
import policy from '../../cotutor-member/cloudfunctions/cotutor-beta/guide-withdrawals.js';
import guides from '../../cotutor-member/cloudfunctions/cotutor-beta/guides.js';
import programs from '../../cotutor-member/cloudfunctions/cotutor-beta/programs.js';
import { SQUARES_SOURCE } from '../src/schema/book-squares.ts';

// 用同一批源稿重建旧交付格式。旧版只带完整单元，没有逐题和录音文件表。
async function publishFormer(bucket, commit) {
  const source = SQUARES_SOURCE;
  const checkout = fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
  const { book, readUnit } = guideSources(checkout, 'books/小学/数学/人教版/二年级上册/' + source, commit);
  const packs = book.units.map(unit => compileGuideUnit(...readUnit(unit)));
  const objects = packs.map(pack => {
    const bytes = Buffer.from(JSON.stringify(pack));
    return { bytes, sha256: guides.digest(bytes) };
  });
  const extractor = packs[0].content.extractor;
  const minCotutor = checkGuideRelease(combineGuideUnits(packs, source, extractor, book.revision));
  const units = book.units.map((unit, i) => ({ ...unit, sha256: objects[i].sha256, bytes: objects[i].bytes.length }));
  const release = { ...book, units, extractor, minCotutor, commit };
  await publishBetaGuides({ release, objects }, bucket, { local: true });
  return release;
}

export async function bookMember(home, dir, previous, localKeyPair, trial, source = trial?.source ?? SQUARES_SOURCE, proof) {
  if (trial) programs.checked(trial);
  const bucket = memoryGuideBucket();
  const publish = async (path, origin) => {
    const book = await prepareBookGuide(path, origin?.commit ?? 'd'.repeat(40), origin, localKeyPair);
    if (origin) assert.ok(book.sourceChecked, '必须重建指定提交中的整册与脚本');
    assert.equal(book.release.source, source);
    const before = bucket.files.size;
    await publishBetaGuides(book, bucket, { local: true });
    console.log('内存桶发布', book.release.revision, '新增对象（含清单）', bucket.files.size - before);
    return book.release;
  };
  const first = previous ? await publishFormer(bucket, previous) : await publish(dir, proof);
  const env = 'beta-test', token = randomBytes(32).toString('base64url');
  const stub = 'https://' + env + '.api.tcloudbasegateway.com/v1/storages/object/sign/cotutor-beta/';
  const sign = new Map(), batches = [], downloads = [], checks = [];
  let base, owned = false, corrupt, interrupted;
  const entitlements = trial ? [programs.entitlement] : [];
  bucket.createSignedUrls = async (paths, seconds) => {
    assert.equal(seconds, 900);
    assert.ok(paths.length && paths.length <= 50);
    const nonce = randomBytes(12).toString('hex');
    return { data: paths.map(path => {
      assert.ok(bucket.files.has(path));
      sign.set(path, '?test=' + nonce);
      return { path, fullSignedURL: stub + path + sign.get(path) };
    }) };
  };
  const handler = beta.makeHandler({
    config: { BETA_BASE: 'https://test.invalid/cotutor-beta', BETA_PAIR_KEY: randomBytes(32).toString('hex'), BETA_ENV_ID: env },
    authProvider: {}, page: '',
    backend: {
      async rpc(action, args) {
        assert.equal(action, 'me');
        assert.ok(args.token === guides.digest(token));
        return { status: 200, books: owned ? [...entitlements, guides.bookNames.get(source)] : entitlements };
      },
      async record() {},
      async gradeAudio() { return null; }, // 本探针只上架随书资源，没有独立的年级字词音库。
      programManifest: async () => trial,
      withdrawals: (...args) => policy.withdrawals(bucket, ...args),
      guides: guides.reader(bucket, localKeyPair?.publicKey),
      async signGuides(release) {
        const row = await guides.signedUnits(bucket, env, release);
        batches.push(row.units.map(u => u.sha256));
        for (const unit of row.units) {
          assert.ok(unit.url.startsWith(stub));
          unit.url = unit.url.replace(stub, base + '/objects/');
        }
        return row;
      },
      async signGuideFiles(release, hashes) {
        const result = await guides.signedFiles(bucket, env, release, hashes);
        batches.push(hashes);
        for (const f of result.files) {
          assert.ok(f.url.startsWith(stub));
          f.url = f.url.replace(stub, base + '/objects/');
        }
        return result;
      },
    },
  });
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, base), prefix = '/cotutor-beta/objects/';
    if (url.pathname.startsWith(prefix)) {
      const key = url.pathname.slice(prefix.length);
      if (req.headers.authorization || !sign.has(key) || url.search !== sign.get(key)) {
        res.writeHead(403); res.end(); return;
      }
      const bytes = bucket.files.get(key), hash = guides.digest(bytes);
      downloads.push(hash);
      if (hash === interrupted) {
        interrupted = undefined;
        res.writeHead(200, { 'content-length': bytes.length });
        res.write(bytes.subarray(0, Math.floor(bytes.length / 2)), () => res.destroy());
        return;
      }
      if (hash === corrupt) { corrupt = undefined; res.end(Buffer.alloc(bytes.length)); return; }
      res.end(bytes);
      return;
    }
    await handler(req, res);
    if (req.method === 'GET') checks.push({ current: url.searchParams.get('current'), status: res.statusCode });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const close = async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  };
  try {
    base = 'http://127.0.0.1:' + server.address().port + '/cotutor-beta';
    const folder = join(home, '.config/cotutor/member-sessions');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, guides.digest(base) + '.json'), JSON.stringify({ base, token }), { mode: 0o600, flag: 'wx' });
    const url = base + '/v1/guides/v4/' + first.extractor + '/' + source + '.json?cotutor=';
    const control = async (version, login) => {
      const headers = { 'X-Cotutor-Guide-Delivery': 'batch' };
      if (login) headers.Authorization = 'Bearer ' + token;
      const r = await fetch(url + version, { headers, redirect: 'error' });
      await r.arrayBuffer();
      return r.status;
    };
    const version = first.minCotutor;
    assert.equal(await control(version, false), 401);
    assert.equal(await control(version, true), 403);
    owned = true;
    const older = first.tools ? '0.6.15' : first.minCotutor === '0.6.12' ? '0.6.11' : first.resources ? '0.6.9' : trial ? '0.6.8' : previous ? '0.6.0' : first.programs ? '0.6.7' : '0.6.6';
    assert.equal(await control(older, true), 426);
    assert.equal(sign.size, 0);
    console.log('匿名 401、未开通 403、低版本 426，均无文件签名');
    checks.length = 0;
    return {
      base, first, publish, close, checks, downloads, batches,
      set ownsBook(value) { owned = value; },
      damageOnce(hash) { corrupt = hash; },
      interruptOnce(hash) { interrupted = hash; },
      async withdraw(revision) {
        const args = ['guides', String(revision), '--source', source, '--extractor', String(first.extractor)];
        const preview = await withdrawGuide(args, bucket, localKeyPair?.publicKey);
        const result = await withdrawGuide([...args, '--sha256', preview.sha256, '--apply'], bucket, localKeyPair?.publicKey);
        assert.equal(result.state, '已撤回');
      },
    };
  } catch (error) { await close(); throw error; }
}
