/**
 * 人教二下全册只由家庭首页唤醒。独立临时家庭和回环服务，验第 61 页原签名试点与整册的衔接，
 * 再演练一次只改 JS、一次只改普通讲词、下载中断、离线冷启和运行异常恢复。
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { bookMember } from './_book-guide-member.mjs';
import { offlineBook, guideSound } from './_book-guide-offline.mjs';
import { probeDir } from './_guard.mjs';
import { mixedApi, playPrograms } from './_mixed-book-probe.mjs';
import { pageService } from './_page-service.mjs';
import { memberCompatible } from '../src/schema/member.ts';
import { PACKAGE_VERSION } from '../src/app/cli/skeleton.ts';
import { programAction } from '../src/app/member/program.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { activeZoneDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { isGuideBlocked } from '../src/memory/textbook-guide-safety.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { installProgramPatch, programPatchStatus } from '../src/memory/textbook-program-patch.ts';
import { hash } from '../src/memory/textbook-update.ts';
import { readZoneBook } from '../src/memory/textbook-zones.ts';
import { readSheet, updateSheet } from '../src/runtime/journal/book-ink.ts';
import { workCells } from '../src/schema/book-explore-work.ts';
import { decodeOral, encodeOral, MATH_2B_SOURCE as source } from '../src/schema/book-squares.ts';
import { verifyGuidePrograms } from '../src/schema/guide-programs.ts';
import { zoneFile } from '../src/schema/zones.ts';
import { next as trial } from '../tests/_signed-program.ts';

const initialFiles = r => [...r.units, ...r.audio, ...r.programs, ...r.resources ?? []];
const questions = release => release.units.flatMap(u => u.parts.questions);
const spinner = release => release.programs.find(p => p.zone === trial.zone);
const total = rows => rows.reduce((n, f) => n + f.bytes, 0);
const unique = files => [...new Map(files.map(f => [f.sha256, f])).values()];

async function family(cloud, home, pdf) {
  const service = await pageService(probeDir('cotutor-probe-lower-'), {
    mathTextbook: resolve(pdf), textbookPreset: false, member: { home, url: cloud.base }, autoGuides: true,
  });
  const ws = loadWorkspace(service.workspace), root = installedZonesDir(ws.root, source);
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
    })), '并发首页只查一次，各自使用试点和整册的修订');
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

// 旧包按发布公钥验签。给旧玩法的独立记录纸写入一局和两笔，再从整册和恢复后的试点分别读取。
async function upgradeTrial(cloud, home, pdf, bytes) {
  const { service, ws, file, root, active, request, visit, tap, report, checkFiles } = await family(cloud, home, pdf);
  const { first } = cloud;
  try {
    await installProgramPatch(ws, bytes, trial);
    const original = active();
    const old = async () => request('kid/textbook/guide', { b: file, generation: original, page: 66, id: trial.zone, program: 1 });
    cloud.ownsBook = false;
    await visit(false, [[null, 403], [trial.revision, 200]]);
    checkFiles([], '仅试点权益');
    const prior = await old();
    const [program] = prior.programs;
    assert.ok(prior.programTicket);
    const [cell] = workCells(66, trial.zone, 0, { program, pages: ['记录'] });
    const ink = [[[10, 20], [30, 40]], [[100, 120], [140, 150]]];
    const turns = '12031230123';
    await updateSheet(ws.root, source, 66, sheet => {
      sheet.cells[cell.play] = encodeOral(turns);
      sheet.cells[cell.drawing] = ink;
      return true;
    });
    async function checkPaper() {
      const sheet = await readSheet(ws.root, source, 66);
      assert.equal(decodeOral(sheet.cells[cell.play]), turns);
      assert.deepEqual(sheet.cells[cell.drawing], ink);
    }
    await checkPaper();
    cloud.ownsBook = true;
    const page = join(await activeZoneDir(root), zoneFile('61'));
    const saved = readFileSync(page);
    writeFileSync(page, Buffer.concat([saved, Buffer.from('\n')]));
    await visit(true, [[trial.revision, 200]]);
    assert.equal(active(), original);
    checkFiles([], '试点页手校保护');
    writeFileSync(page, saved);
    await visit(true, [[null, 200]]);
    checkFiles(initialFiles(first), '试点转整册');
    const installed = active();
    assert.notEqual(installed, original);
    assert.equal(await programPatchStatus(ws, source), undefined);
    assert.equal((await readZoneBook(root)).pack.revision, first.revision);
    assert.notEqual(spinner(first).sha256.slice(0, 16), program.id, '两套规则分开记局');
    const a = await tap(installed, spinner(first), true);
    await tap(installed, first.programs.find(p => p.zone === '61-1.3'), true);
    const opened = await old();
    assert.ok(!opened.programTicket);
    assert.deepEqual(opened.programs, prior.programs);
    await checkPaper();
    await assert.rejects(programAction(ws, file, 'check', {}), /随整册/);
    await assert.rejects(installProgramPatch(ws, bytes, trial), /随整册/);
    assert.equal(active(), installed);
    await report(a.ticket);
    await report((await tap(installed, spinner(first), true)).ticket);
    assert.equal(active(), original, '整册首版异常应恢复试点');
    assert.equal(await isGuideBlocked(root, first.revision, 'book'), true);
    assert.equal(await isGuideBlocked(root, trial.revision, 'program'), false);
    await visit(true, [[null, 200], [trial.revision, 200]]);
    checkFiles([], '隔离后的整册不会重装');
    await service.restartOffline();
    assert.deepEqual((await old()).programs, prior.programs);
    assert.equal(active(), original);
    await checkPaper();
    assert.equal(service.offlineFetches, 0);
    console.log('试点升级、旧页重开、禁止反向覆盖、整册异常恢复原签名试点，保留十一转和两笔');
  } finally { await service.close(); }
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

export async function check([pdf, base, script, line, trialPath, basic], keys) {
  const home = probeDir('cotutor-member-probe-');
  let cloud, current, clean;
  try {
    cloud = await bookMember(home, base, undefined, keys, trial);
    const { first } = cloud;
    verifyGuidePrograms(first);
    assert.equal(first.source, source);
    assert.ok(memberCompatible(PACKAGE_VERSION, first.minCotutor));
    const firstQuestion = JSON.parse(readFileSync(join(base, 'questions', questions(first)[0].sha256 + '.json')));
    const staged = firstQuestion.explanation.follow.entries.some(e => e.stage);
    assert.equal(first.minCotutor, staged ? '0.6.13' : first.resources ? '0.6.10' : '0.6.9');
    assert.equal(first.units.length, 7);
    assert.equal(questions(first).length, 302);
    assert.deepEqual(first.programs.map(p => p.zone).sort(), ['61-1.3', '61-1.4', '78-2', '78-4.4', '79-3.1'].sort());
    await upgradeTrial(cloud, home, pdf, readFileSync(trialPath));
    if (basic) clean = await upgradeBasic(cloud, home, pdf, basic);

    current = await family(cloud, home, pdf);
    const { service, root, file, active, revision, request, visit, tap, report, checkFiles } = current;
    cloud.ownsBook = false;
    await visit(false, [[null, 403]]);
    assert.ok(!existsSync(join(root, '.current')));
    checkFiles([], '新家庭只有试点权限');
    cloud.ownsBook = true;
    await visit(true, [[null, 200]]);
    checkFiles(initialFiles(first), '新家庭自动首装');
    assert.equal(await revision(), first.revision);
    assert.equal(Object.keys((await readZoneBook(root)).pages).length, 97);
    const old = active();
    const initial = await tap(old, spinner(first), true);
    await visit(false, []);
    checkFiles([], '同日再次使用');

    const second = await cloud.publish(script);
    assert.deepEqual(second.units, first.units);
    assert.deepEqual(second.audio, first.audio);
    const same = release => release.programs.filter(p => p.zone !== trial.zone);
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
    assert.equal(total([...delta, ...extra]), estimate.totalBytes);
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
    const play = [];
    let a;
    for (const p of third.programs) {
      const got = await tap(latest, p, true);
      if (p.zone === trial.zone) a = got;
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
    assert.equal(await isGuideBlocked(root, third.revision, 'book'), true);
    assert.equal(service.offlineFetches, 0);
    console.log('首页自动取得二下、逐题更新与中断恢复、旧代同读、断网冷启和故障切回上一版通过');
  } finally {
    try { await Promise.all([current?.service.close(), clean?.service.close()]); }
    finally { await cloud?.close(); rmSync(home, { recursive: true, force: true }); }
  }
}
