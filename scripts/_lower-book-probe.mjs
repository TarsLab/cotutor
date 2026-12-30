/**
 * 人教二年级整册只由家庭首页唤醒。独立临时家庭和回环服务，验证空册与纯分块两种首装路径，
 * 逐题核验独立项目的跟学教具和答卷绑定，再演练只改 JS、只改普通讲词、下载中断、离线冷启和运行异常恢复。
 * 设 PLAYWRIGHT_CORE 时请先构建舞台并安装 WebKit，二下另用 CHROME_BIN 回放离线录音。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { bookMember } from './_book-guide-member.mjs';
import { offlineBook, guideSound } from './_book-guide-offline.mjs';
import { probeDir } from './_guard.mjs';
import { mixedApi, playPrograms } from './_mixed-book-probe.mjs';
import { checkPaperStage } from './_lower-paper-stage.mjs';
import { pageService } from './_page-service.mjs';
import { memberCompatible } from '../src/schema/member.ts';
import { PACKAGE_VERSION } from '../src/app/cli/skeleton.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { activeZoneDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { isGuideBlocked } from '../src/memory/textbook-guide-safety.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { withBookActivities, lessonActivities } from '../src/memory/textbook-activities.ts';
import { gradeSquares, squareRule } from '../src/runtime/journal/book-grid-grade.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { gradingRows } from '../src/runtime/journal/book-grade-rules.ts';
import { installedZonePage, readZoneBook } from '../src/memory/textbook-zones.ts';
import { SQUARES_SOURCE, MATH_2B_SOURCE as source } from '../src/schema/book-squares.ts';
import { GUIDANCE_MIN_VERSION } from '../src/schema/book-answer.ts';
import { verifyGuidePrograms } from '../src/schema/guide-programs.ts';
import { zoneFile } from '../src/schema/zones.ts';

const initialFiles = r => [...r.units, ...r.audio, ...r.programs ?? [], ...r.resources ?? [], ...r.tools.scripts];
const questions = release => release.units.flatMap(u => u.parts.questions);
const spinnerId = '61-1.4';
const spinner = release => release.programs.find(p => p.zone === spinnerId);
const total = rows => rows.reduce((n, f) => n + f.bytes, 0);
const unique = files => [...new Map(files.map(f => [f.sha256, f])).values()];

// 不开预览通道。直接从断网家庭的签名安装代取判据，验错答、改写、再打开。
async function installedGrading({ root, ws }, release) {
  const source = release.source, zone = source === SQUARES_SOURCE ? '76-1.3' : '3-1.2';
  const { page } = questions(release).find(q => q.zone === zone);
  const sheet = await installedZonePage(root, page);
  const plans = lessonActivities([sheet], source);
  await withBookActivities(plans, async () => {
    const rule = squareRule(sheet, zone);
    const ids = gradingRows(zone).flat(), cell = ids[0];
    const paper = { image: { data: Buffer.alloc(1), mime: 'image/jpeg' },
      fields: ids.map((cell, i) => ({ cell, box: [100 * i, 0, 100 * i + 90, 90] })) };
    const book = { notebook: { source } };
    const submit = async (n, text) => {
      const strokes = [[[0, 0], [n, 200]]];
      await updateSheet(ws.root, source, page, stored => { stored.cells[cell] = strokes; return true; });
      const look = async () => ({ ok: true, text, ms: 1 });
      return gradeSquares(ws.root, book, '本地转写', look, { cell, strokes }, rule, undefined, undefined, paper);
    };
    assert.equal((await submit(100, '999')).verdict, 'retry');
    assert.equal((await submit(101, rule.answers.get(cell))).verdict, 'correct');
    const status = await gradeSquares(ws.root, book, '', undefined, undefined, rule);
    assert.deepEqual(status.passed, [cell]);
    console.log('离线签名判据错答、订正、重开通过', zone);
  }, source);
}

// 从已安装、已断网的真实课本逐题申请答卷。命中缓存也须重新授权题号、行号、槽和用途。
async function checkPapers(request, b, generation, release, dir) {
  let papers = 0, rows = 0, fields = 0;
  const seen = new Set();
  const pages = new Map(), slots = new Map(), approved = new Set();
  for (const { zone: id, page, sha256 } of questions(release)) {
    const { teacher, explanation } = JSON.parse(readFileSync(join(dir, 'questions', sha256 + '.json')));
    const starts = explanation.methods[0].steps.flatMap((step, i) => !i || step.hit ? [i] : []);
    for (const [index, entry] of (explanation.follow?.entries ?? []).entries()) {
      for (const [slot, name] of Object.entries(entry.stage?.views ?? {})) {
        const script = release.tools.scripts.find(s => s.id === name);
        const address = { b, generation, page, id, start: starts[index], mode: 'paper', slot };
        const get = more => request('kid/textbook/tool', { ...address, ...more });
        const cached = approved.has(name), result = await get(cached ? { known: script.sha256 } : {});
        assert.equal(result.sha256, script.sha256);
        assert.equal(result.bytes, script.bytes);
        if (cached) assert.equal(result.source, undefined);
        else {
          assert.equal(createHash('sha256').update(result.source).digest('hex'), script.sha256);
          approved.add(name);
          for (const change of [{ mode: 'guide' }, { mode: 'answer' }, { slot: 'judge' },
            { generation: 'missing' }, { start: 99999 }, { id: 'missing' }]) {
            await assert.rejects(get({ ...change, known: script.sha256 }), /tool 404/);
          }
        }
        slots.set(slot, (slots.get(slot) ?? 0) + 1);
      }
    }
    if (!teacher.paper) continue;
    papers++;
    if (!pages.has(page)) {
      const summary = await request('kid/textbook/lines', { b, generation, p: page, summary: 1 });
      assert.equal(summary.generation, generation);
      for (const item of Object.values(summary.activities)) assert.equal(item.paper, undefined, '原页不带整卷');
      pages.set(page, summary.activities);
    }
    const { paperKey: key } = pages.get(page)[id];
    assert.match(key, /^[0-9a-f]{64}$/);
    const detail = changes => request('kid/textbook/paper', { b, generation, page, id, key, ...changes });
    const current = await detail();
    assert.equal(jsonDigest(current), key, id + ' 按题读取的答卷摘要不符');
    assert.deepEqual(current, { paper: teacher.paper }, id + ' 只下发签名卷面');
    if (papers === 1) {
      for (const changes of [{ key: '0'.repeat(64) }, { page: page + 1 }, { id: 'missing' }, { generation: 'missing' }])
        await assert.rejects(detail(changes), /paper 404/);
    }
    const ref = release.tools.scripts.find(s => s.id === teacher.grading.id);
    assert.equal(ref.sha256, teacher.grading.sha256);
    assert.equal(ref.bytes, teacher.grading.bytes);
    assert.equal(teacher.grading.keys.length, teacher.paper.rows.flatMap(r => r.cells).length);
    const get = opts => request('kid/textbook/tool', { b, generation, page, id, mode: 'answer', slot: 'answer', ...opts });
    const groups = new Map();
    for (const [i, row] of teacher.paper.rows.entries()) {
      rows++;
      fields += row.cells.length;
      if (!groups.has(row.sheet.id)) groups.set(row.sheet.id, []);
      groups.get(row.sheet.id).push(i);
    }
    for (const [name, indices] of groups) {
      const file = release.tools.scripts.find(s => s.id === name);
      const cached = seen.has(file.sha256);
      const tool = await get({ ...(indices.length === 1 ? { start: indices[0] } : { starts: indices.join(',') }),
        ...(cached && { known: file.sha256 }) });
      assert.equal(tool.sha256, file.sha256);
      if (cached) assert.equal(tool.source, undefined);
      else assert.equal(createHash('sha256').update(tool.source).digest('hex'), file.sha256);
      if (indices.length > 1) assert.deepEqual(tool.grants.map(g => g.start), indices);
      seen.add(file.sha256);
    }
    if (papers === 1) {
      for (const params of [{ start: 0, mode: 'guide' }, { start: 0, slot: 'judge' },
        { start: teacher.paper.rows.length }, { starts: '0,' + teacher.paper.rows.length }])
        await assert.rejects(get(params), /tool 404/);
    }
  }
  const upper = release.source === SQUARES_SOURCE;
  assert.ok(upper ? slots.get('page') === 30 && slots.has('example') && slots.has('overview')
    : slots.has('trial') && slots.has('demo'));
  console.log('附加画面逐问取件、摘要复用和越界拒绝通过', Object.fromEntries(slots));
  assert.deepEqual([papers, rows, fields], upper ? [233, 289, 1604] : [207, 509, 817]);
  console.log('断网逐题核对原页摘要、签名卷面、作答授权、缓存及越界拒绝通过', { pages: pages.size, papers, rows, fields });
}

async function checkClues(request, file, generation, release) {
  const script = release.tools.scripts.find(s => s.id === 'scene-explore-clues');
  assert.equal(script.api, 2);
  for (const { page, zone: id } of release.programs) {
    const address = { b: file, generation, page, id };
    const guide = await request('kid/textbook/guide', address);
    assert.equal(guide.programs, undefined);
    const ref = guide.follow.entries[0].stage.instrument;
    assert.equal(ref.id, script.id);
    assert.equal(ref.api, script.api);
    assert.deepEqual(ref.modes, ['guide']);
    const get = params => request('kid/textbook/tool', {
      ...address, start: 0, slot: ref.slot, mode: 'guide', ...params,
    });
    const tool = await get();
    assert.equal(tool.sha256, script.sha256);
    assert.equal(Buffer.byteLength(tool.source), script.bytes);
    assert.equal(createHash('sha256').update(tool.source).digest('hex'), script.sha256);
    const cached = { known: script.sha256 };
    assert.equal((await get(cached)).source, undefined);
    await assert.rejects(get({ ...cached, slot: 'missing' }), /tool 404/);
    await assert.rejects(get({ ...cached, mode: 'paper' }), /tool 404/);
  }
  console.log('独立项目逐题取得跟学教具，校验缓存命中和越权拒绝', release.programs.map(p => p.zone));
}

async function family(cloud, home, pdf, fingerprint = source) {
  const service = await pageService(probeDir('cotutor-probe-lower-'), {
    mathTextbook: resolve(pdf), textbookPreset: false, member: { home, url: cloud.base }, autoGuides: true,
  });
  const ws = loadWorkspace(service.workspace), root = installedZonesDir(ws.root, fingerprint);
  const file = basename(pdf), { request, tap } = mixedApi(service, file);
  const active = () => readFileSync(join(root, '.current'), 'utf8');
  const revision = async () => (await readZoneBook(root))?.pack?.revision;
  const visit = async (next, expected) => {
    const pos = cloud.checks.length;
    if (next) await service.advanceGuideDay();
    await Promise.all([request('kid/home'), request('kid/home')]);
    await service.guideIdle();
    assert.deepEqual(cloud.checks.slice(pos), expected.map(([current, status]) => ({
      current: current ? String(current) : null, status,
    })), '并发首页只查一次，带上已安装的整册修订');
  };
  const report = ticket => request('kid/textbook/program-failure', {}, { ticket });
  const checkFiles = (files, label) => {
    const want = unique(files);
    const expected = want.map(f => f.sha256).sort();
    const same = (rows, message) => {
      const sent = rows.splice(0).flat().sort();
      assert.ok(expected.length === sent.length && expected.every((id, i) => id === sent[i]),
        label + message + '，预计 ' + expected.length + '，实际 ' + sent.length);
    };
    same(cloud.downloads, '文件请求不符');
    same(cloud.batches, '签名范围不符');
    console.log(label, '请求', expected.length, '个文件，完整大小', total(want), '字节');
  };
  return { service, ws, root, file, active, revision, request, visit, tap, report, checkFiles };
}

async function upgradeBasic(cloud, home, pdf, path) {
  const testing = await family(cloud, home, pdf);
  const { service, ws, root, active, visit, tap, checkFiles } = testing;
  const { first } = cloud;
  try {
    cloud.ownsBook = true;
    const result = await installZonePack(ws, readFileSync(path, 'utf8'));
    assert.equal(result.sha256, source);
    assert.equal(result.pages, 106);
    const prior = active(), page = join(await activeZoneDir(root), zoneFile('64'));
    const raw = readFileSync(page);
    writeFileSync(page, Buffer.concat([raw, Buffer.from('\n')]));
    await visit(false, []);
    assert.equal(active(), prior);
    checkFiles([], '基础分块有手校时不请求整册');
    writeFileSync(page, raw);
    await visit(true, [[null, 200]]);
    checkFiles(initialFiles(first), '纯分块家庭自动取得整册');
    assert.notEqual(active(), prior);
    await tap(active(), spinner(first), true);
    assert.ok(readFileSync(page).equals(raw));
    return testing;
  } catch (error) { await service.close(); throw error; }
}

export async function check([pdf, base, script, line, basic], keys) {
  const home = probeDir('cotutor-member-probe-');
  let cloud, current, clean;
  try {
    const fingerprint = script ? source : SQUARES_SOURCE;
    cloud = await bookMember(home, base, keys, fingerprint);
    const { first } = cloud;
    verifyGuidePrograms(first);
    assert.equal(first.source, fingerprint);
    assert.ok(memberCompatible(PACKAGE_VERSION, first.minCotutor));
    assert.equal(first.minCotutor, GUIDANCE_MIN_VERSION);
    const forged = structuredClone(first);
    forged.tools.scripts[0].sha256 = '0'.repeat(64);
    assert.throws(() => verifyGuidePrograms(forged), /签名验证/);
    if (!script) {
      assert.equal(questions(first).length, 294);
      current = await family(cloud, home, pdf, fingerprint);
      const { service, file, active, revision, request, visit, checkFiles } = current;
      await visit(false, [[null, 200]]);
      checkFiles(initialFiles(first), '二上新家庭自动首装');
      assert.equal(await revision(), first.revision);
      await cloud.close();
      cloud = undefined;
      const generation = active();
      await service.restartOffline();
      await request('kid/home');
      await service.guideIdle();
      assert.equal(active(), generation);
      if (process.env.PLAYWRIGHT_CORE) await checkPaperStage(current, first, generation);
      await checkPapers(request, file, generation, first, base);
      await installedGrading(current, first);
      assert.equal(service.offlineFetches, 0);
      return;
    }
    assert.equal(first.units.length, 7);
    assert.equal(questions(first).length, 302);
    assert.deepEqual(first.programs.map(p => p.zone).sort(), ['61-1.3', '61-1.4', '78-2', '78-4.4', '79-3.1'].sort());
    if (basic) clean = await upgradeBasic(cloud, home, pdf, basic);

    current = await family(cloud, home, pdf);
    const { service, root, file, active, revision, request, visit, tap, report, checkFiles } = current;
    cloud.ownsBook = false;
    await visit(false, [[null, 403]]);
    assert.ok(!existsSync(join(root, '.current')));
    checkFiles([], '新家庭未开通本册');
    cloud.ownsBook = true;
    await visit(true, [[null, 200]]);
    checkFiles(initialFiles(first), '新家庭自动首装');
    assert.equal(await revision(), first.revision);
    assert.equal(Object.keys((await readZoneBook(root)).pages).length, 97);
    const old = active();
    await checkClues(request, file, old, first);
    const initial = await tap(old, spinner(first), true);
    await visit(false, []);
    checkFiles([], '同日再次使用');

    const second = await cloud.publish(script);
    assert.deepEqual(second.units, first.units);
    assert.deepEqual(second.audio, first.audio);
    const same = release => release.programs.filter(p => p.zone !== spinnerId);
    assert.deepEqual(same(second), same(first));
    const changed = spinner(second);
    assert.notEqual(changed.sha256, spinner(first).sha256);
    assert.deepEqual(changed.clips, spinner(first).clips);
    if (clean) {
      await clean.visit(true, [[first.revision, 200]]);
      clean.checkFiles([changed], '正常更新转盘玩法');
      assert.equal(await clean.revision(), second.revision);
    }
    cloud.damageOnce(changed.sha256);
    await visit(true, [[first.revision, 200]]);
    checkFiles([changed], '脚本损坏');
    assert.equal(active(), old);
    await visit(true, [[first.revision, 200]]);
    checkFiles([changed], '重试只取新脚本');
    assert.equal(await revision(), second.revision);
    const middle = active();
    await tap(old, spinner(first), false);
    await tap(middle, changed, true);

    const third = await cloud.publish(line);
    assert.deepEqual(third.programs, second.programs);
    const known = new Set(second.audio.map(c => c.sha256));
    const extra = third.audio.filter(c => !known.has(c.sha256));
    assert.equal(extra.length, 1);
    const prior = new Set(questions(second).map(q => q.sha256));
    const delta = questions(third).filter(q => !prior.has(q.sha256));
    assert.deepEqual(delta.map(q => q.zone), ['94-1.1']);
    const estimate = JSON.parse(readFileSync(join(line, 'report.json'))).delta;
    assert.equal(total([...delta, ...extra]), estimate.downloadBytes);
    if (clean) {
      await clean.visit(true, [[second.revision, 200]]);
      clean.checkFiles([...delta, ...extra], '正常更新苹果题的一句讲解');
      assert.equal(await clean.revision(), third.revision);
      await guideSound(clean.service, file, clean.active(), delta[0].zone, 0, 0, extra[0].sha256);
    }
    cloud.interruptOnce(extra[0].sha256);
    await visit(true, [[second.revision, 200]]);
    checkFiles([...delta, ...extra], '苹果题录音下载中断');
    assert.equal(active(), middle);
    await tap(middle, changed, true);
    await visit(true, [[second.revision, 200]]);
    checkFiles(extra, '重试复用题稿，只补录音');
    assert.equal(await revision(), third.revision);
    const latest = active();
    assert.notEqual(middle, latest);
    await visit(true, [[third.revision, 200]]);
    checkFiles([], '整册无变化');
    if (clean) {
      // 在内存桶里撤回。第二个家庭在离线时独立靠故障证据恢复，不依赖这条通知。
      await cloud.withdraw(third.revision);
      await clean.visit(true, [[third.revision, 410]]);
      clean.checkFiles([], '已撤回修订仅切换本机旧版');
      assert.equal(await clean.revision(), second.revision);
      await clean.tap(clean.active(), changed, true);
    }
    await cloud.close();
    cloud = undefined;
    await service.restartOffline();
    await request('kid/home');
    await service.guideIdle();
    assert.equal(active(), latest);
    await checkClues(request, file, latest, third);
    if (process.env.PLAYWRIGHT_CORE) await checkPaperStage(current, third, latest);
    await checkPapers(request, file, latest, third, line);
    await installedGrading(current, third);
    const play = [];
    let a;
    for (const p of third.programs) {
      const got = await tap(latest, p, true);
      if (p.zone === spinnerId) a = got;
      play.push(...got.bundle.clips.map(c => Buffer.from(c.mp3, 'base64')));
    }
    const earlier = questions(first).find(q => q.zone === delta[0].zone);
    const clip = JSON.parse(readFileSync(join(base, 'questions', earlier.sha256 + '.json'))).explanation.audio.clips[0];
    assert.notEqual(clip.sha256, extra[0].sha256);
    await guideSound(service, file, old, earlier.zone, 0, 0, clip.sha256);
    play.push(await guideSound(service, file, latest, earlier.zone, 0, 0, extra[0].sha256));
    for (const q of questions(third)) {
      const data = await request('kid/textbook/guide', { b: file, generation: latest, page: q.page, id: q.zone });
      const { audio, ...expected } = JSON.parse(readFileSync(join(line, 'questions', q.sha256 + '.json'))).explanation;
      assert.deepEqual(data, expected, q.zone + ' 只返回当前题稿');
    }
    await offlineBook(service, file, line, third, latest);
    if (process.env.PLAYWRIGHT_CORE) {
      await playPrograms(initial.bundle, a.bundle, undefined, true);
      const sound = await import('./_guide-play.mjs');
      console.log('Chrome 断网播放脚本讲词和更改的苹果题', await sound.play(play), '段');
    }
    await report(a.ticket);
    await report(a.ticket);
    assert.equal(active(), latest, '重复报告不回退');
    await report((await tap(latest, spinner(third), true)).ticket);
    assert.equal(active(), middle);
    await tap(middle, spinner(second), true);
    await guideSound(service, file, middle, earlier.zone, 0, 0, clip.sha256);
    assert.equal(await isGuideBlocked(root, third.revision), true);
    assert.equal(service.offlineFetches, 0);
    console.log('首页自动取得二下、逐题更新与中断恢复、旧代同读、断网冷启和故障切回上一版通过');
  } finally {
    try { await Promise.all([current?.service.close(), clean?.service.close()]); }
    finally { await cloud?.close(); rmSync(home, { recursive: true, force: true }); }
  }
}
