/**
 * 数学二上整册离线交付验收。用内存桶、正式会员处理器、临时家庭进程和同一份原件。
 * node scripts/probe-guide-book.mjs <二上.pdf> <初版目录> <仅改 76-1.3 的新版目录>
 * --damage 另验损坏重试和本机模拟撤回。
 * 首装走家长获取，后台只由首页唤醒。断开会员服务并启动新进程后再按题验证全部本地音轨。
 */
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { runSigned } from './_book-signed-probe.mjs';
import { guideSound, offlineBook } from './_book-guide-offline.mjs';
import { bookMember } from './_book-guide-member.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { PACKAGE_VERSION } from '../src/app/cli/skeleton.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { readZoneBook } from '../src/memory/textbook-zones.ts';
import { SQUARES_SOURCE as source } from '../src/schema/book-squares.ts';
import { SQUARES_ZONE as changed } from '../tests/_book-page76.ts';
import { INDEPENDENT_MIN_VERSION } from '../src/schema/book-answer.ts';
import { memberCompatible } from '../src/schema/member.ts';

if (import.meta.main) await runSigned('probe-guide-book', process.argv.slice(2));

export async function check(args, keys) {
  const { positionals, values: { damage } } = parseArgs({
    args, allowPositionals: true, options: { damage: { type: 'boolean' } },
  });
  const [pdf, base, update] = positionals;
  assert.ok(pdf && base && update && positionals.length === 3, '需要原件、初版和新版三个路径');
  assert.ok(memberCompatible(PACKAGE_VERSION, INDEPENDENT_MIN_VERSION), '请用支持独立答卷的本地构建');
  const questions = release => release.units.flatMap(u => u.parts.questions);
  const file = basename(pdf);
  const home = probeDir('cotutor-member-probe-');
  let cloud, service;
  async function request(path, post = false) {
    return fetch(service.base + '/api/' + path, {
      redirect: 'error', signal: AbortSignal.timeout(post ? 300_000 : 30_000),
      ...(post && { method: 'POST', headers: { origin: service.base, 'content-type': 'application/json' }, body: '{}' }),
    });
  }

  try {
    cloud = await bookMember(home, base, keys);
    const { downloads, batches, checks } = cloud;
    const { first } = cloud;
    assert.equal(first.minCotutor, INDEPENDENT_MIN_VERSION);
    service = await pageService(probeDir('cotutor-probe-guide-book-'), {
      mathTextbook: resolve(pdf), textbookPreset: false, member: { home, url: cloud.base }, autoGuides: true,
    });
    const root = installedZonesDir(service.workspace, source);
    const active = () => readFileSync(join(root, '.current'), 'utf8');
    const revision = async () => (await readZoneBook(root))?.pack?.revision;
    const fetchBook = async () => {
      const r = await request('parent/books/fetch?' + new URLSearchParams({ file, source: 'member' }), true);
      const data = await r.json();
      assert.equal(r.status, 200, data.message);
      return data;
    };
    const visit = async () => {
      const r = await request('kid/home');
      assert.equal(r.status, 200);
      await r.json();
      await service.guideIdle();
    };
    const checkFiles = refs => {
      // 同一脚本可以用多个编号，安装和签名都按内容去重。
      const files = [...new Map(refs.map(f => [f.sha256, f])).values()];
      const wanted = files.map(f => f.sha256).sort();
      assert.ok(downloads.slice().sort().join() === wanted.join(), '实际下载与预期不符');
      assert.ok(batches.flat().sort().join() === wanted.join(), '重复签名或签名了未下载的文件');
      console.log('下载文件', wanted.length, '批次', batches.length, '正文及录音字节', files.reduce((n, f) => n + f.bytes, 0));
      downloads.length = batches.length = 0;
    };
    const result = await fetchBook();
    assert.equal(result.pages, 100);
    assert.equal(await revision(), first.revision);
    assert.equal(result.guideAudio.reused, 0);
    checkFiles([...first.units, ...first.audio, ...first.tools.scripts]);
    const old = active();
    await visit();
    checkFiles([]);
    const next = await cloud.publish(update);
    assert.deepEqual(next.tools.scripts, first.tools.scripts);
    const renewed = next.tools.indexes.filter(i => !first.tools.indexes.some(j => j.sha256 === i.sha256));
    assert.deepEqual(renewed.map(i => i.unit), ['multiplication-7-9']);
    const original = questions(first).find(q => q.zone === changed);
    const delta = questions(next).filter(q => !questions(first).some(x => x.sha256 === q.sha256));
    const known = new Set(first.audio.map(c => c.sha256));
    const extra = next.audio.filter(c => !known.has(c.sha256));
    assert.deepEqual(delta.map(q => q.zone), [changed]);
    assert.equal(extra.length, 1);
    const advance = async status => {
      await service.advanceGuideDay();
      const start = checks.length, before = await revision();
      await visit();
      assert.deepEqual(checks.slice(start), [{ current: String(before), status }]);
    };
    cloud.ownsBook = false;
    await advance(403);
    checkFiles([]);
    assert.equal(active(), old);
    cloud.ownsBook = true;
    if (damage) {
      cloud.damageOnce(extra[0].sha256);
      await advance(200);
      checkFiles([...delta, ...extra]);
      assert.equal(active(), old);
      console.log('录音损坏保留原版，重试复用已还原单元');
      await advance(200);
      checkFiles(extra);
    } else {
      await advance(200);
      checkFiles([...delta, ...extra]);
    }
    assert.equal(await revision(), next.revision);
    const current = active();
    assert.notEqual(current, old);
    await advance(200);
    checkFiles([]);
    const oldScript = JSON.parse(readFileSync(join(base, 'questions', original.sha256 + '.json'))).explanation;
    await guideSound(service, file, old, changed, 0, 0, oldScript.audio.clips[0].sha256);
    if (damage) {
      await cloud.withdraw(next.revision);
      await advance(410);
      checkFiles([]);
      assert.equal(active(), old);
      console.log('已撤回新版，家庭自动恢复上版，未下载旧文件');
    }
    await cloud.close();
    cloud = undefined;
    await service.restartOffline();
    await visit();
    assert.equal(active(), damage ? old : current);
    if (damage) await offlineBook(service, file, base, first, old);
    else await offlineBook(service, file, update, next, current);
    console.log('整册首装、逐题自动更新、旧课读取、断网重启通过');
  } finally {
    try { await service?.close(); }
    finally { await cloud?.close(); rmSync(home, { recursive: true, force: true }); }
  }
}
