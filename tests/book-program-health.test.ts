/**
 * 第 61 页签名程序故障只按两次独立加载计数。默认用临时安装代，不联网。
 * 提供 COTUTOR_TEST_PROGRAM_PDF 与 COTUTOR_TEST_PROGRAM_DIR 时加验真实签名版本的 GET、POST 和回退。
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import type { Workspace } from '../src/schema/index.ts';
import type { AppContext } from '../src/app/http/app.ts';
import { programRecovery } from '../src/app/http/guide-recovery.ts';
import { activeZoneDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { installProgramPatch } from '../src/memory/textbook-program-patch.ts';
import { isGuideBlocked, recoverGuide } from '../src/memory/textbook-guide-safety.ts';
import { record, next } from './_signed-program.ts';

const root = await mkdtemp(join(tmpdir(), 'cotutor-program-health-'));
const ws = { root, paths: { textbooks: join(root, '教材') } } as Workspace;
const dir = installedZonesDir(root, record.source);
const sandbox = { ...ws, sandbox: { from: root, vault: root, forkedAt: new Date().toISOString() } };
try {
  let clock = 0;
  const restored: unknown[] = [];
  const health = programRecovery(() => clock, async (w, source, failure) => {
    assert.equal(w, ws);
    assert.equal(source, record.source);
    restored.push(failure);
    return true;
  });
  await mkdir(dir, { recursive: true });
  const switchTo = async () => {
    await writeFile(join(dir, '.current'), randomUUID());
    return { active: await activeZoneDir(dir), revision: next.revision };
  };
  const previous = await switchTo();
  const first = (await health.issue(ws, previous))!;
  await health.report(ws, first);
  await health.report(ws, first);
  const current = await switchTo();
  const issue = async () => (await health.issue(ws, current))!;
  assert.equal(await health.issue(ws, previous), undefined, '已打开的旧讲稿不能领新票据');
  assert.equal(await health.issue(sandbox, current), undefined);
  const second = await issue(), third = await issue();
  await health.report(ws, second);
  await health.report(ws, second);
  await health.report(ws, randomUUID());
  await health.report({ ...ws, root: root + '-other' }, third);
  await health.report(sandbox, third);
  await health.report(ws, (await health.issue(ws, { ...current, revision: record.revision }))!);
  assert.equal(restored.length, 0, '伪造、重放、跨代、跨版本或跨家庭票据不能凑足两次');
  clock += 10 * 60_000;
  await health.report(ws, third);
  const oldest = await issue();
  for (let i = 0; i < 64; i++) await issue();
  await health.report(ws, oldest);
  const a = await issue(), b = await issue(), c = await issue();
  await health.report(ws, a);
  assert.equal(restored.length, 0, '过期或已淘汰的票据不计数');
  await Promise.all([b, c, a, b].map(key => health.report(ws, key)));
  assert.deepEqual(restored, [{ ...current, kind: 'program' }]);

  const question = (zone: string) => health.issue(ws, { ...current, book: { source: record.source, zone } });
  const firstQuestion = (await question('80-1.1'))!;
  await health.report(ws, firstQuestion);
  await health.report(ws, firstQuestion);
  await health.report(ws, (await question('80-1.2'))!);
  assert.equal(restored.length, 1, '整册两道题的故障不能混计，票据也不能重放');
  await health.report(ws, (await question('80-1.1'))!);
  assert.deepEqual(restored.at(-1), { ...current, kind: 'book' });
  assert.equal(restored.length, 2);

  // 大卷连续打开两次，第二批未用票据会挤掉第一批中的早期票据。已经上报的首问故障应另行保留。
  const positions = (kind: string, count: number) =>
    Array.from({ length: count }, (_, start) => JSON.stringify([87, '87-1.3', start, kind, kind]));
  const version = { ...current, source: record.source };
  assert.equal(await health.issueTools(sandbox, version, positions('answer', 2)), undefined);
  assert.equal(await health.issueTools(ws, { ...version, active: previous.active }, positions('answer', 2)), undefined);
  const wide = async () => {
    const keys = [...(await health.issueTools(ws, version, positions('answer', 26)))!,
      ...(await health.issueTools(ws, version, positions('paper', 20)))!];
    assert.equal(new Set(keys).size, 46);
    return keys;
  };
  const opened = await wide();
  await health.report(ws, opened[0]);
  const reopened = await wide();
  await health.report(ws, opened[0]);
  await health.report(ws, reopened[1]);
  await health.report(ws, reopened[26]);
  assert.equal(restored.length, 2, '旧票据、相邻小问或同问的另一用途不能凑足两次');
  await health.report(ws, reopened[0]);
  assert.equal(restored.length, 3, '两次开卷的首问都报错应触发恢复');
  await health.report(ws, reopened[0]);
  assert.equal(restored.length, 3);

  await health.report(ws, (await question('expired'))!);
  clock += 10 * 60_000;
  await health.report(ws, (await question('expired'))!);
  for (let i = 0; i < 64; i++) await health.report(ws, (await question('different-' + i))!);
  await health.report(ws, (await question('expired'))!);
  assert.equal(restored.length, 3, '首报也要过期，且只保留最近 64 个独立位置');

  const pdf = process.env.COTUTOR_TEST_PROGRAM_PDF, folder = process.env.COTUTOR_TEST_PROGRAM_DIR;
  if (pdf || folder) {
    assert.ok(pdf && folder);
    const { route } = await import('../src/app/http/app.ts');
    const ctx = { ws, async reload() {} } as AppContext;
    const file = '数学二年级下册-人教版.pdf';
    await rm(join(dir, '.current'));
    await mkdir(ws.paths.textbooks);
    await copyFile(pdf, join(ws.paths.textbooks, file));
    await installProgramPatch(ws, await readFile(join(folder, 'A.zones.json')), record);
    const old = await activeZoneDir(dir);
    await installProgramPatch(ws, await readFile(join(folder, 'B.zones.json')), next);
    const active = await activeZoneDir(dir);
    const load = async (generation = active, context = ctx, enabled = true) => {
      const params = new URLSearchParams({ b: file, page: '66', generation: basename(generation), id: record.zone, program: '1' });
      const res = await route('GET', '/api/kid/textbook/guide?' + params, context, undefined, 'anon');
      assert.equal(res.status, 200);
      if (!enabled) {
        assert.ok(res.body && !res.json);
        const fallback = JSON.parse(res.body.toString());
        assert.ok(!fallback.programs && !fallback.programTicket && fallback.methods);
        return;
      }
      const { programTicket, programs } = res.json as { programTicket?: string; programs: unknown[] };
      assert.equal(programs.length, 1);
      assert.ok(!programTicket || !JSON.stringify(programs).includes(programTicket));
      return programTicket;
    };
    const report = async (ticket: string, extra = {}) => {
      const res = await route('POST', '/api/kid/textbook/program-failure', ctx, { ticket, ...extra }, 'anon');
      assert.deepEqual(res.json, { ok: true });
    };
    assert.equal(await load(old), undefined);
    assert.equal(await load(active, { ...ctx, ws: sandbox }), undefined);
    const one = await load(), two = await load();
    assert.ok(one && two && one !== two);
    await report(one);
    await report(one);
    await report(two, { revision: 14 });
    assert.equal(await activeZoneDir(dir), active);
    await report(two);
    assert.equal(await activeZoneDir(dir), old);
    assert.equal(await isGuideBlocked(dir, next.revision, 'program'), true);
    await load(active, ctx, false);
    assert.equal(await recoverGuide(ws, record.source, {
      active: old, kind: 'program', revision: record.revision, withdrawn: [record.revision],
    }), false);
    assert.equal(await activeZoneDir(dir), old, '首装没有另一签名版，不能随意切换');
    await load(old, ctx, false);
    console.log('实书已签名转盘连续两次故障回退通过');
  }
} finally { await rm(root, { recursive: true, force: true }); }
console.log('转盘故障票据、过期和重放保护通过');
