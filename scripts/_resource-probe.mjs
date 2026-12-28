/**
 * probe-mixed-book --resources 在临时副本里运行。使用真实册和本机草稿，逐份改动颜色，
 * 核对首装、错误绑定、半途损坏、上一代、按摘要签发与断网重启。原成品与家庭均只读。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { bookMember } from './_book-guide-member.mjs';
import { mixedApi } from './_mixed-book-probe.mjs';
import { loadWorkspace } from '../src/app/workspace.ts';
import { zoneFile } from '../src/schema/zones.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { resourceFiles } from '../src/memory/textbook-guide-resources.ts';

const digest = data => createHash('sha256').update(data).digest('hex');
const read = file => JSON.parse(readFileSync(file, 'utf8'));

export async function check([, pdf, input], keys) {
  const home = probeDir('cotutor-member-probe-'), base = resolve(input), b = basename(pdf);
  const report = read(join(base, 'report.json')), { source } = report;
  assert.ok(report.resources?.length && report.mode === 'draft');
  const math = !!report.audio;
  let cloud, service;
  try {
    cloud = await bookMember(home, base, undefined, keys, undefined, source);
    service = await pageService(probeDir('cotutor-probe-scenes-'), {
      [math ? 'mathTextbook' : 'chineseTextbook']: resolve(pdf), textbookPreset: false,
      member: { home, url: cloud.base }, autoGuides: true,
    });
    const { request } = mixedApi(service, b);
    const root = installedZonesDir(service.workspace, source);
    const active = () => readFileSync(join(root, '.current'), 'utf8');
    async function visit(files, label) {
      await service.advanceGuideDay();
      await request('kid/home');
      await service.guideIdle();
      const refs = new Map(files.map(f => [f.sha256, f.bytes]));
      const expected = [...refs.keys()].sort();
      const actual = cloud.downloads.splice(0).sort();
      console.log(label, actual.length, '个对象', actual.reduce((n, id) => n + refs.get(id), 0), '字节');
      assert.deepEqual(actual, expected);
      assert.deepEqual(cloud.batches.splice(0).flat().sort(), expected);
    }
    async function open(r, generation) {
      const { page, zone: id, entry } = r.targets[0];
      const params = { b, generation, id, page, kind: r.kind };
      if (!entry) {
        const response = await fetch(service.base + '/api/kid/textbook/instrument?' + new URLSearchParams({ ...params, id: 'wrong' }));
        assert.equal(response.status, 404);
        const json = await request('kid/textbook/instrument', params);
        assert.equal(json.kind, r.kind);
        assert.equal(digest(JSON.stringify(json)), r.sha256);
      } else {
        const { lessons } = read(join(base, 'units', r.targets[0].unit + '.zones.json')).content;
        const lesson = lessons.find(l => l.title + '@' + l.pages[0] === entry);
        const q = { b, generation, p: lesson.pages.join('-'), e: entry, k: 0 };
        const offer = await request('kid/textbook/film', q);
        assert.deepEqual(offer, { available: false, canvas: true });
        const data = await request('kid/textbook/film', { ...q, play: 'landscape' });
        assert.equal(data.design.renderer, r.kind);
        assert.equal(digest(JSON.stringify(data.layers)), r.sha256);
        for (const key of ['ink', 'far', 'near']) assert.equal(digest(Buffer.from(data[key].split(',')[1], 'base64')), r.assets[key].sha256);
      }
    }
    const path = join(loadWorkspace(service.workspace).paths.textbooks, b);
    renameSync(path, path + '.absent');
    await visit([], '尚无原件');
    assert.deepEqual(cloud.checks, []);
    renameSync(path + '.absent', path);
    await service.setTextbookEnabled(false);
    await visit([], '已下载但未启用');
    assert.deepEqual(cloud.checks, []);
    await service.setTextbookEnabled(true);
    const refs = [...resourceFiles(report.resources).values()];
    await visit([...report.units, ...report.audio ?? [], ...report.programs ?? [], ...refs], report.title);
    const first = active();
    for (const ref of report.resources) await open(ref, first);
    const one = report.resources[0], dir = join(root, '.packages', first);
    const [name] = Object.entries(read(join(dir, 'book.json')).pages).find(([, v]) => v.pdf === one.targets[0].page);
    const sheet = join(dir, zoneFile(name));
    const saved = readFileSync(sheet);
    try {
      writeFileSync(sheet, Buffer.concat([saved, Buffer.from(' ')]));
      await assert.rejects(open(one, first), /404|canvas/);
    } finally { writeFileSync(sheet, saved); }
    const count = cloud.checks.length;
    await service.setTextbookEnabled(false);
    await visit([], '下架后');
    assert.equal(cloud.checks.length, count);
    for (const ref of report.resources) await assert.rejects(open(ref, first), /404|canvas/);
    await service.setTextbookEnabled(true);
    await visit([], '重新启用，同版复查');
    const next = join(home, 'changed');
    cpSync(base, next, { recursive: true });
    const updated = structuredClone(report);
    for (const ref of updated.resources) {
      const before = active();
      const file = join(next, 'resources', ref.sha256 + '.json');
      const raw = readFileSync(file, 'utf8').replace(/#[0-9a-f]{6}/i, c => c === '#346a81' ? '#346a82' : '#346a81');
      assert.notEqual(digest(raw), ref.sha256);
      unlinkSync(file);
      ref.sha256 = digest(raw);
      ref.bytes = Buffer.byteLength(raw);
      writeFileSync(join(next, 'resources', ref.sha256 + '.json'), raw);
      updated.revision++;
      writeFileSync(join(next, 'report.json'), JSON.stringify(updated));
      await cloud.publish(next);
      cloud.damageOnce(ref.sha256);
      await visit([ref], ref.kind + ' 损坏拒切');
      assert.equal(active(), before);
      await visit([ref], ref.kind + ' 重试');
      assert.notEqual(active(), before);
      await open(ref, active());
      await open(report.resources.find(x => x.kind === ref.kind), first);
    }
    await visit([], '再次检查');
    await service.restartOffline();
    for (const ref of updated.resources) await open(ref, active());
    assert.equal(service.offlineFetches, 0);
    console.log(report.title, '首次取得、增量、旧课和离线复读通过');
  } finally {
    await service?.close();
    await cloud?.close();
    rmSync(home, { recursive: true, force: true });
  }
}
