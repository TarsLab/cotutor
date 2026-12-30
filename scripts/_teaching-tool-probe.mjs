/**
 * probe-mixed-book --tools 专用。用本地会员路由和临时家庭实际发两代，内容身份全部来自报告。
 * GUIDE_COMMIT、GUIDE_BOOK_PATH 可指定首版制稿提交和册目录。GUIDE_NEXT_COMMIT 可再验更新版。
 * 可用 TOOL_ZONE 指定含滑杆、按钮和单选的验收题，复用同一脚本的其他问仍检查逐问许可。
 * 两个提交都从 GUIDE_CHECKOUT 或相邻制稿仓重建。设 PLAYWRIGHT_CORE 另走孩子端操作。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { bookMember } from './_book-guide-member.mjs';
import { mixedApi } from './_mixed-book-probe.mjs';
import { loadWorkspace } from '../src/app/workspace.ts';
import { installedZonesDir, guideObjectsDir } from '../src/memory/textbook-disk.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');
const objects = r => [...r.units, ...r.audio ?? [], ...r.programs ?? [], ...r.tools.scripts];

export async function check([, pdf, input, updated], keys) {
  const b = basename(pdf), first = read(join(input, 'report.json')), next = read(join(updated, 'report.json'));
  const { source } = first;
  assert.equal(hash(readFileSync(pdf)), source);
  assert.equal(next.source, source);
  assert.ok(next.revision > first.revision);
  for (const k of ['units', 'audio', 'resources', 'programs']) assert.deepEqual(next[k], first[k], k + ' 不应改变');
  const before = new Set(objects(first).map(r => r.sha256));
  const changes = objects(next).filter(r => !before.has(r.sha256));
  const [script, ...rest] = next.tools.scripts.filter(r => !before.has(r.sha256));
  assert.ok(script && !rest.length);
  assert.deepEqual(changes, [script]);
  assert.notDeepEqual(next.tools.indexes, first.tools.indexes);
  const all = first.tools.indexes.flatMap(ref => read(join(input, 'tools', ref.sha256 + '.json')).bindings);
  const bindings = all.filter(row => row.id === script.id).sort((a, b) => a.start - b.start);
  const slots = bindings.map(({ page, zone: id, start, slot }) => ({ b, page, id, start, slot }));
  const [main] = slots;
  assert.ok(main && bindings.every(r => r.modes.includes('guide')));
  const { GUIDE_COMMIT: commit, GUIDE_BOOK_PATH: bookPath } = process.env;
  assert.equal(!!commit, !!bookPath);
  const checkout = process.env.GUIDE_CHECKOUT || fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
  const proof = commit ? { commit, bookPath, checkout } : undefined;
  const second = process.env.GUIDE_NEXT_COMMIT;
  if (second) assert.ok(proof);
  const home = probeDir('cotutor-member-probe-');
  let cloud, service;
  try {
    cloud = await bookMember(home, resolve(input), undefined, keys, undefined, source, proof);
    if (proof) console.log('已从提交重建首版', commit);
    service = await pageService(probeDir('cotutor-probe-tools-'), {
      mathTextbook: resolve(pdf), textbookPreset: false, member: { home, url: cloud.base }, autoGuides: true,
    });
    const { request } = mixedApi(service, b);
    const root = installedZonesDir(service.workspace, source);
    const active = () => readFileSync(join(root, '.current'), 'utf8');
    const tool = (generation, params = {}) => request('kid/textbook/tool', { ...main, generation, mode: 'guide', ...params });
    const refused = (generation, params) => assert.rejects(tool(generation, params), /tool 404/);
    const visit = async () => {
      await service.advanceGuideDay();
      await request('kid/home');
      await service.guideIdle();
    };
    const files = (label, expected) => {
      const refs = new Map(expected.map(f => [f.sha256, f.bytes]));
      const want = [...refs.keys()].sort();
      assert.deepEqual(cloud.downloads.splice(0).sort(), want, label);
      assert.deepEqual(cloud.batches.splice(0).flat().sort(), want);
      console.log(label, want.length, '件', [...refs.values()].reduce((n, v) => n + v, 0), '字节');
    };
    const originalPath = join(loadWorkspace(service.workspace).paths.textbooks, b);
    renameSync(originalPath, originalPath + '.absent');
    await visit();
    files('缺少原件', []);
    renameSync(originalPath + '.absent', originalPath);
    await service.setTextbookEnabled(false);
    await visit();
    files('尚未启用', []);
    await service.setTextbookEnabled(true);
    await visit();
    files('整册首次安装', objects(first));
    const a = active();
    // 自评等题的教具只在跟学编排里声明，没有逐问答卷。用同一个取件接口检查许可边界。
    const staged = new Set();
    for (const { page, zone: id, start, slot, modes, script, questionSha256 } of all) {
      if (!modes.includes('guide') || staged.has(questionSha256)) continue;
      const q = read(join(input, 'questions', questionSha256 + '.json'));
      if (!q.explanation.follow?.entries.some(e => e.stage?.instrument)) continue;
      staged.add(questionSha256);
      const address = { page, id, start, slot };
      const file = await tool(a, address);
      assert.equal(hash(file.source), script);
      assert.ok(file.programTicket);
      for (const mode of ['paper', 'answer', 'judge']) await refused(a, { ...address, mode, known: script });
    }
    if (staged.size) console.log('独立跟学教具逐题取件、拒绝其他用途', staged.size);
    const original = await tool(a);
    assert.equal(hash(original.source), bindings[0].script);
    assert.ok(original.programTicket);
    for (const [i, params] of slots.entries()) {
      for (const mode of bindings[i].modes) {
        const result = await tool(a, { ...params, mode, known: original.sha256 });
        assert.equal(result.sha256, original.sha256);
        assert.equal(result.source, undefined);
      }
      const guide = await request('kid/textbook/guide', { ...params, generation: a });
      assert.ok(guide.follow && !guide.programs && !guide.teacher && !JSON.stringify(guide).includes(original.source));
    }
    for (const mismatch of [{ slot: 'missing' }, { id: 'missing' }, { start: -1 }, { start: 99999 }, { mode: 'unsupported' }])
      await refused(a, { ...mismatch, known: original.sha256 });
    await service.setTextbookEnabled(false);
    await refused(a, { known: original.sha256 });
    await service.setTextbookEnabled(true);
    const oldFile = join(guideObjectsDir(service.workspace, source), 'tools', original.sha256 + '.js');
    const unit = first.units.find(u => u.parts.questions.some(q => q.page === main.page && q.zone === main.id));
    const index = first.tools.indexes.find(i => i.unit === unit.id);
    const at = join(guideObjectsDir(service.workspace, source), 'tools', index.sha256 + '.json');
    writeFileSync(at, Buffer.alloc(index.bytes));
    await refused(a);
    await visit();
    files('从本机单元重建损坏的索引', []);
    assert.equal(active(), a);
    assert.deepEqual(readFileSync(at), readFileSync(join(input, 'tools', index.sha256 + '.json')));
    assert.equal((await tool(a)).source, original.source);
    writeFileSync(oldFile, 'damaged');
    await refused(a);
    await visit();
    files('损坏修复', first.tools.scripts.filter(s => s.id === script.id));
    assert.equal(active(), a);
    assert.equal((await tool(a)).source, original.source);
    await cloud.publish(resolve(updated), second ? { ...proof, commit: second } : undefined);
    if (second) console.log('已从提交重建脚本更新', second);
    cloud.damageOnce(script.sha256);
    await visit();
    assert.equal(active(), a, '下载损坏不能切代');
    assert.equal((await tool(a)).source, original.source);
    assert.ok(cloud.downloads.includes(script.sha256));
    cloud.downloads.length = cloud.batches.length = 0;
    await visit();
    files('只更新脚本', changes);
    const c = active();
    assert.notEqual(c, a);
    const renewed = await tool(c, { known: original.sha256 });
    assert.equal(hash(renewed.source), script.sha256);
    const paper = slots.filter((s, i) => s.page === main.page && s.id === main.id && s.slot === main.slot && bindings[i].modes.includes('paper'));
    if (paper.length > 1) {
      const starts = paper.slice(0, 2).map(s => s.start);
      const get = (generation, extra) => request('kid/textbook/tool', {
        b, generation, id: main.id, page: main.page, slot: main.slot, mode: 'paper', starts: starts.join(','), ...extra,
      });
      const pack = await get(c, { known: script.sha256 });
      assert.equal(pack.source, undefined);
      assert.deepEqual(pack.grants.map(g => g.start), starts);
      assert.ok(pack.grants.every(g => g.programTicket));
      assert.equal(new Set(pack.grants.map(g => g.programTicket)).size, starts.length);
      const prior = await get(a);
      assert.equal(prior.source, original.source);
      assert.ok(prior.grants.every(g => !g.programTicket));
      for (const bad of [{ starts: starts[0] + ',99999' }, { starts: starts[0] + ',' + starts[0] },
        { start: starts[0] }, { mode: 'guide' }, { slot: 'judge' }]) await assert.rejects(get(c, bad), /tool 404/);
    }
    const old = await tool(a);
    assert.ok(old.source === original.source && !old.programTicket);
    await visit();
    files('重查无更新', []);
    await cloud.close();
    cloud = undefined;
    await service.restartOffline();
    assert.equal(active(), c);
    for (const params of slots) {
      assert.equal((await tool(c, params)).source, renewed.source);
      assert.equal((await tool(a, params)).source, original.source);
    }
    if (process.env.PLAYWRIGHT_CORE) {
      const { checkToolStage } = await import('./_tool-stage-probe.mjs');
      const selected = slots.filter(({ id }, i) => bindings[i].modes.includes('paper') &&
        (!process.env.TOOL_ZONE || id === process.env.TOOL_ZONE));
      if (process.env.TOOL_ZONE) assert.ok(selected.length, '指定的试做题没有引用本次更新的教具');
      // 同题可有多行试做。只选第一次进入这道题的位置，答卷另核对各行的许可。
      const seen = new Set();
      for (const params of selected) if (!seen.has(params.id)) {
        seen.add(params.id);
        await checkToolStage(service, b, { ...params, source });
      }
    }
    const report = ticket => request('kid/textbook/program-failure', {}, { ticket });
    const one = await tool(c);
    await report(one.programTicket);
    await report(one.programTicket);
    if (slots.length > 1) await report((await tool(c, slots[1])).programTicket);
    assert.equal(active(), c, '同票重用、跨问误报不能回退');
    await report((await tool(c)).programTicket);
    assert.equal(active(), a);
    await refused(c);
    assert.equal((await tool(a)).source, original.source);
    assert.equal(service.offlineFetches, 0);
    console.log('验证通过', script.id, slots.map(s => [s.page, s.id, s.start]), '旧课固定、断网重开、同问两次故障回退');
  } finally {
    try { await service?.close(); }
    finally { await cloud?.close(); rmSync(home, { recursive: true, force: true }); }
  }
}
