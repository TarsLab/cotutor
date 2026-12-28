/**
 * probe-mixed-book --resources 在临时副本里运行。使用真实册和本机草稿，逐份改动颜色或速度，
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
import { bookReadTexts, zoneBlocks } from '../src/chalk/index.ts';
import { bookLessonKey } from '../src/schema/textbook.ts';
import { walkZones, zoneFile } from '../src/schema/zones.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { resourceFiles } from '../src/memory/textbook-guide-resources.ts';

const digest = data => createHash('sha256').update(data).digest('hex');
const read = file => JSON.parse(readFileSync(file, 'utf8'));

// 园地多题共用目录键，合篇和子篇各有一套块序。和孩子端一样用公开文字层选题名。
async function locate(request, b, generation, lesson, title, { page, zone }) {
  const q = { b, generation, p: lesson.pages.join('-'), e: bookLessonKey(lesson) };
  const { pages, zones } = await request('kid/textbook/lines', q);
  const sheet = zones.find(s => s.page === page);
  assert.ok(sheet && !sheet.scene, q.e + ' 文字层应有题区且不预取动景');
  let target;
  walkZones(sheet.zones, z => { if (z.id === zone) target = z; });
  assert.ok(target, q.e + ' 缺少动景题区 ' + zone);
  const parts = bookReadTexts(pages, zoneBlocks(pages, zones));
  const hits = parts.flatMap((t, k) => t.line.n === page && (lesson.kind === 'garden'
    ? target.storyTitle && t.storyTitle && t.label
    : !t.label && t.no === 0 && t.sents[0] === title) ? [k] : []);
  assert.equal(hits.length, 1, q.e + ' 对应的题名块不唯一 ' + zone);
  const wrong = parts.findIndex(t => !t.storyTitle && (t.label || t.no !== 0));
  assert.ok(wrong >= 0, q.e + ' 缺少可用于错题测试的正文或练习');
  return { e: q.e, p: q.p, k: hits[0], wrong };
}

function revise(file) {
  const data = read(file);
  const change = c => c === '#346a81' ? '#346a82' : '#346a81';
  // 与发布相同的完整指令。改《乌鸦喝水》的进场横移，其余逐篇调整一处绘图常量。
  if (data.v === 3) {
    const original = JSON.stringify(data);
    if (data.renderer === 'pebbles') return original.replace('["*",83,["-",1,["$","enter"]]]', '["*",13,["-",1,["$","enter"]]]');
    const edited = original.replace(/#[0-9a-f]{6}/i, change);
    return edited === original ? original.replace('"speed":1','"speed":2') : edited;
  }
  if (data.v !== 2) return JSON.stringify(data).replace(/#[0-9a-f]{6}/i, change);
  // 只改六位色值，保留画笔模板规定的位数。没有六位色的篇目改速度。
  const key = data.palette.findIndex(c => /^#[0-9a-f]{6}$/i.test(c));
  if (key >= 0) data.palette[key] = change(data.palette[key]);
  else {
    assert.equal(data.speed, 1);
    data.speed = 2;
  }
  return JSON.stringify(data);
}

export async function check([, pdf, input, previous, edited], keys) {
  const home = probeDir('cotutor-member-probe-'), base = resolve(input), b = basename(pdf);
  const report = read(join(base, 'report.json')), { source } = report;
  assert.ok(report.resources?.length && report.mode === 'draft');
  const math = !!report.audio;
  let cloud, service;
  try {
    cloud = await bookMember(home, previous || base, undefined, keys, undefined, source);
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
    const locations = new Map();
    async function play(r, q) {
      const offer = await request('kid/textbook/film', q);
      assert.deepEqual(offer, { available: false, canvas: true });
      const data = await request('kid/textbook/film', { ...q, play: 'landscape' });
      assert.equal(data.page, r.targets[0].page);
      assert.equal(data.design.renderer, r.kind);
      assert.equal(digest(JSON.stringify(data.layers)), r.sha256);
      for (const key of ['ink', 'far', 'near']) assert.equal(digest(Buffer.from(data[key].split(',')[1], 'base64')), r.assets[key].sha256);
    }
    async function open(r, generation, old = false) {
      const { page, zone: id, entry } = r.targets[0];
      const params = { b, generation, id, page, kind: r.kind };
      if (!entry) {
        const response = await fetch(service.base + '/api/kid/textbook/instrument?' + new URLSearchParams({ ...params, id: 'wrong' }));
        assert.equal(response.status, 404);
        const json = await request('kid/textbook/instrument', params);
        assert.equal(json.kind, r.kind);
        assert.equal(digest(JSON.stringify(json)), r.sha256);
      } else {
        if (!locations.has(r.kind)) {
          const { lessons } = read(join(base, 'units', r.targets[0].unit + '.zones.json')).content;
          const lesson = lessons.find(l => bookLessonKey(l) === entry);
          assert.ok(lesson, entry);
          const at = l => locate(request, b, generation, l, lesson.title, r.targets[0]);
          locations.set(r.kind, await at(lesson));
          if (lesson.part) {
            const parent = lessons.find(l => l.title === lesson.parent && l.pages[0] <= page && page <= l.pages[1]);
            assert.ok(parent, entry + ' 缺少合篇目录');
            const { e, p, k } = await at(parent);
            await play(r, { b, generation, e, p, k });
          }
        }
        const { e, p, k, wrong } = locations.get(r.kind);
        const q = { b, generation, e, p, k };
        await play(r, q);
        if (old) {
          // 同一旧课仍能打开正确题名。改成正文块或错页时不得借用旧课、新课或相邻篇的文件。
          for (const mismatch of [{ k: wrong }, { p: String(page + 1) }])
            await assert.rejects(request('kid/textbook/film', { ...q, ...mismatch, play: 'landscape' }), /film 404/);
        }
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
    if (edited) {
      // 新旧讲稿沿用所有声音与独立脚本。单改动作时不能重下整单元或错误复用上一代的题稿。
      const prior = read(join(previous, 'report.json')), next = read(join(edited, 'report.json'));
      const questions = r => r.units.flatMap(u => u.parts.questions);
      const changed = (a, b) => {
        const old = new Set(questions(a).map(q => q.sha256));
        return questions(b).filter(q => !old.has(q.sha256));
      };
      for (const r of [prior, next]) {
        assert.equal(r.source, source);
        for (const key of ['audio', 'resources']) assert.deepEqual(r[key], report[key]);
        const programs = book => book.programs.map(({ questionSha256, ...p }) => p);
        assert.deepEqual(programs(r), programs(report));
      }
      assert.ok(prior.revision < report.revision && report.revision < next.revision);
      assert.equal(report.minCotutor, '0.6.13');
      const migrated = changed(prior, report), delta = changed(report, next);
      assert.equal(migrated.length, questions(report).length);
      assert.equal(delta.length, 1);
      const [{ page, zone }] = delta;
      const follow = async generation =>
        (await request('kid/textbook/guide', { b, generation, page, id: zone })).follow;
      await visit([...prior.units, ...prior.audio, ...prior.programs, ...refs], prior.title + ' 旧版');
      const old = active(), plain = await follow(old);
      assert.ok(plain.entries.every(e => !e.stage));
      await cloud.publish(base);
      await visit(migrated, '迁移教具编排，复用全部声音和脚本');
      const first = active(), before = await follow(first);
      assert.ok(before.entries.every(e => e.stage));
      await cloud.publish(edited);
      await visit(delta, '单改 ' + zone + ' 编排');
      const last = active(), after = await follow(last);
      assert.notDeepEqual(before, after);
      const remove = draft => draft.entries.map(({ stage, ...words }) => words);
      assert.deepEqual(remove(before), remove(after));
      assert.deepEqual(remove(before), plain.entries);
      await visit([], '编排再次检查');
      await service.restartOffline();
      assert.deepEqual(await follow(last), after);
      assert.deepEqual(await follow(first), before);
      assert.deepEqual(await follow(old), plain);
      assert.equal(service.offlineFetches, 0);
      console.log('旧课、本次编排和单改编排断网重开一致');
      return;
    }
    if (previous) {
      const prior = read(join(previous, 'report.json'));
      assert.equal(source, prior.source);
      assert.ok(!math && !prior.audio && report.revision > prior.revision);
      assert.deepEqual(prior.units, report.units, '扩展资源不应改变单元');
      const old = [...resourceFiles(prior.resources).values()];
      await visit([...prior.units, ...old], prior.title + ' 上一版');
      const first = active();
      for (const ref of prior.resources) await open(ref, first);
      const seen = new Set(old.map(f => f.sha256));
      const missing = refs.filter(f => !seen.has(f.sha256));
      assert.ok(missing.length);
      await cloud.publish(base);
      await visit(missing, report.title + ' 仅补新增动景');
      assert.notEqual(active(), first);
      for (const ref of prior.resources) await open(ref, first, true);
      await visit([], '扩充后复查');
      await service.restartOffline();
      for (const ref of report.resources) await open(ref, active());
      assert.equal(service.offlineFetches, 0);
      console.log(report.title, '扩充动景、旧课和离线复读通过');
      return;
    }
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
      const raw = revise(file);
      assert.notEqual(digest(raw), ref.sha256);
      assert.equal(Buffer.byteLength(raw), ref.bytes, ref.kind + ' 等长更新应按摘要识别');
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
      await open(report.resources.find(x => x.kind === ref.kind), first, true);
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
