/**
 * probe-mixed-book 的射线、混排卷入口。两种答卷都用当前源码、已构建的舞台和本地会员替身。
 * 第 9 版四上和第 10 版四下用迁移前的制稿提交，四上新版候选按 GUIDE_NEXT_COMMIT 复核。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { readSheet } from '../src/runtime/journal/book-ink.ts';
import { checkStage } from '../../cotutor-textbook-guides/tools/dual-columns-stage.mjs';
import { bookMember } from './_book-guide-member.mjs';
import { probeDir } from './_guard.mjs';
import { mixedApi } from './_mixed-book-probe.mjs';
import { pageService } from './_page-service.mjs';

const checkout = fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
const former = '33de0f7800e5549724954d55df8ef5927c051f38';

export async function check([mode, pdf, input, next], keys) {
  const ray = mode === '--ray';
  const [page, id] = ray ? [37, '32-2'] : [97, '92-1'];
  const b = basename(pdf), source = createHash('sha256').update(readFileSync(pdf)).digest('hex');
  const bookPath = 'books/小学/数学/人教版/四年级' + (ray ? '上册/' : '下册/') + source;
  const proof = { checkout, bookPath, commit: former };
  const home = probeDir('cotutor-member-probe-'), family = probeDir('cotutor-probe-paper-');
  let cloud, service;
  try {
    cloud = await bookMember(home, resolve(input), undefined, keys, undefined, source, proof);
    assert.equal(cloud.first.revision, ray ? 9 : 10);
    service = await pageService(family, { mathTextbook: resolve(pdf), textbookPreset: false,
      member: { home, url: cloud.base }, autoGuides: true });
    const { request } = mixedApi(service, b);
    const active = () => readFileSync(join(installedZonesDir(service.workspace, source), '.current'), 'utf8');
    async function visit(release, expected) {
      await service.advanceGuideDay();
      await request('kid/home');
      await service.guideIdle();
      const hashes = [...new Set(expected.map(o => o.sha256))].sort();
      assert.deepEqual(cloud.downloads.splice(0).sort(), hashes);
      assert.deepEqual(cloud.batches.splice(0).flat().sort(), hashes);
      console.log(release.title, '第', release.revision, '版', hashes.length, '件');
      return active();
    }
    const { units, tools } = cloud.first;
    const old = await visit(cloud.first, [...units, ...tools.scripts]);
    const ink = () => readSheet(service.workspace, source, page);
    if (ray) {
      const commit = execFileSync('git', ['rev-parse', '--verify', (process.env.GUIDE_NEXT_COMMIT || 'HEAD') + '^{commit}'],
        { cwd: checkout, encoding: 'utf8' }).trim();
      const after = await cloud.publish(resolve(next), { ...proof, commit });
      assert.equal(after.revision, 10);
      assert.equal(after.minCotutor, '0.6.18');
      const script = after.tools.scripts.find(s => s.id === 'ray-guide');
      const question = after.units.flatMap(u => u.parts.questions).find(q => q.page === page && q.zone === id);
      const index = after.tools.indexes.find(i => i.unit === 'angles');
      assert.ok(index && !tools.indexes.some(i => i.sha256 === index.sha256));
      const current = await visit(after, [question, script]);
      assert.notEqual(current, old);
      const tool = (generation, mode) => request('kid/textbook/tool', { b, generation, page, id, start: 0, slot: 'main', mode });
      const previous = tools.scripts.find(s => s.id === 'math-protractor');
      assert.equal((await tool(old, 'guide')).sha256, previous.sha256, '旧课仍取旧教具');
      assert.equal((await tool(current, 'guide')).sha256, script.sha256);
      await assert.rejects(tool(current, 'paper'), /tool 404/);
    }
    await cloud.close();
    cloud = undefined;
    const generation = active();
    await service.restartOffline();
    assert.equal(active(), generation);
    if (ray) {
      const { checkRay } = await import('./_ray-paper-stage.mjs');
      await checkRay(service, { b, id, page, source, generation, ink });
    } else {
      const digest = tools.scripts.find(s => s.id === 'paired-columns').sha256;
      await checkStage(service, b, { page, source, id, starts: [6, 9, 12], digest });
    }
    const sheet = await ink();
    await service.restartOffline();
    assert.equal(active(), generation);
    assert.deepEqual(await ink(), sheet, '冷启动保留原笔和核对凭据');
    assert.equal(service.offlineFetches, 0);
    console.log(id, '离线重启回读通过');
  } finally {
    try { await service?.close(); } finally {
      await cloud?.close();
      for (const dir of [home, family]) rmSync(dir, { recursive: true, force: true });
    }
  }
}
