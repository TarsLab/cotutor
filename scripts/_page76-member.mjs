/**
 * 第 76 页本机验收专用。用相邻会员仓的真实处理器和上架工具，存储、会话、权益和计数只在本进程模拟。
 * 返回的撤回方法只操作此处的内存桶，绝不解析云环境、凭据或发布参数。
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { preparePageGuide, publishPageGuide } from '../../cotutor-member/scripts/beta-publish-page-guide.mjs';
import { withdrawGuide } from '../../cotutor-member/scripts/beta-withdraw-guide.mjs';
import beta from '../../cotutor-member/cloudfunctions/cotutor-beta/index.js';
import policy from '../../cotutor-member/cloudfunctions/cotutor-beta/guide-withdrawals.js';
import page from '../../cotutor-member/cloudfunctions/cotutor-beta/page-guides.js';
import { digest } from '../../cotutor-member/cloudfunctions/cotutor-beta/guides.js';

export async function localPageMember(home, directories) {
  const files = new Map(), signed = new Set(), calls = [];
  const token = randomBytes(32).toString('base64url'), env = 'beta-test';
  const stub = 'https://' + env + '.api.tcloudbasegateway.com/v1/storages/object/sign/cotutor-beta/';
  const downloads = [];
  let base, objects = 0, usage = 0;
  const bucket = {
    async list(prefix, { limit }) {
      const keys = [...files.keys()].filter(k => k.startsWith(prefix)).sort().reverse();
      return { data: { objects: keys.slice(0, limit).map(key => ({ key })), hasNext: keys.length > limit } };
    },
    async download(key) { return files.has(key) ? { data: new Blob([files.get(key)]) } : { error: { status: 404 } }; },
    async upload(key, data, options) {
      assert.equal(options.upsert, false);
      assert.ok(!files.has(key));
      files.set(key, data);
      return {};
    },
    async createSignedUrls(paths, seconds) {
      assert.equal(seconds, 900);
      for (const path of paths) { assert.ok(files.has(path)); signed.add(path); }
      return { data: paths.map(path => ({ path, fullSignedURL: stub + path + '?signed=simulated' })) };
    },
  };
  const publish = async dir => {
    const prepared = await preparePageGuide(dir, 'd'.repeat(40));
    await publishPageGuide(prepared, bucket);
    return prepared.row;
  };
  for (const dir of directories) await publish(dir);
  const handler = beta.makeHandler({
    config: { BETA_BASE: 'https://test.invalid/cotutor-beta', BETA_PAIR_KEY: randomBytes(32).toString('hex'), BETA_ENV_ID: env },
    authProvider: {}, page: '',
    backend: {
      async rpc(action, args) {
        assert.equal(action, 'me');
        assert.equal(args.token, digest(token));
        return { status: 200, books: [page.entitlement] };
      },
      async record() { usage++; },
      withdrawals: (...args) => policy.withdrawals(bucket, ...args),
      async pageGuide(revision, removed) {
        const row = await page.signedPageGuide(bucket, env, revision, removed);
        if (row) for (const obj of [row.units[0], ...row.units[0].parts.questions, ...row.audio]) {
          assert.ok(obj.url.startsWith(stub));
          obj.url = obj.url.replace(stub, base + '/objects/');
        }
        return row;
      },
    },
  });
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, base);
    if (url.pathname.startsWith('/cotutor-beta/objects/')) {
      const key = url.pathname.slice('/cotutor-beta/objects/'.length);
      if (req.headers.authorization || !signed.has(key) || url.search !== '?signed=simulated') {
        res.writeHead(403); res.end(); return;
      }
      downloads.push({ sha256: digest(files.get(key)), bytes: files.get(key).length });
      objects++;
      res.writeHead(200); res.end(files.get(key)); return;
    }
    await handler(req, res);
    calls.push([url.searchParams.get('current'), res.statusCode]);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    base = 'http://127.0.0.1:' + server.address().port + '/cotutor-beta';
    process.env.HOME = process.env.USERPROFILE = home;
    process.env.COTUTOR_MEMBER_URL = base;
    const session = join(home, '.config/cotutor/member-sessions');
    mkdirSync(session, { recursive: true, mode: 0o700 });
    writeFileSync(join(session, digest(base) + '.json'), JSON.stringify({ base, token }), { mode: 0o600, flag: 'wx' });
    const live = globalThis.fetch;
    return {
      base, calls, downloads, publish,
      fetch(input, init) {
        const url = new URL(input.url || input);
        assert.equal(url.origin, new URL(base).origin);
        assert.ok(url.pathname.startsWith('/cotutor-beta/'));
        return live(input, init);
      },
      async withdraw(check) {
        const args = ['page-guides', '59'];
        const preview = await withdrawGuide(args, bucket);
        const result = await withdrawGuide([...args, '--apply', '--sha256', preview.sha256], bucket);
        assert.equal(result.state, '已撤回');
        const before = { usage, objects, offset: calls.length };
        await check();
        assert.equal(usage, before.usage);
        assert.equal(objects, before.objects);
        assert.deepEqual(calls.slice(before.offset), [['59', 410]]);
      },
      close() { server.close(); },
    };
  } catch (e) { server.close(); throw e; }
}
