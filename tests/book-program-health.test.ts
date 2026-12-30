/** 整册互动程序和随书教具只按两次独立加载计故障，使用合成的临时安装代。 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Workspace } from '../src/schema/index.ts';
import { programRecovery } from '../src/app/http/guide-recovery.ts';
import { activeZoneDir, installedZonesDir } from '../src/memory/textbook-disk.ts';

const root = await mkdtemp(join(tmpdir(), 'cotutor-program-health-'));
const ws = { root, paths: { textbooks: join(root, '教材') } } as Workspace;
const book = { source: '1'.repeat(64), zone: '80-1' };
const dir = installedZonesDir(root, book.source);
const sandbox = { ...ws, sandbox: { from: root, vault: root, forkedAt: new Date().toISOString() } };
try {
  let clock = 0;
  const restored: unknown[] = [];
  const health = programRecovery(() => clock, async (w, source, failure) => {
    assert.equal(w, ws);
    assert.equal(source, book.source);
    restored.push(failure);
    return true;
  });
  await mkdir(dir, { recursive: true });
  const switchTo = async () => {
    await writeFile(join(dir, '.current'), randomUUID());
    return { active: await activeZoneDir(dir), revision: 2, ...book };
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
  await health.report(ws, (await health.issue(ws, { ...current, revision: 1 }))!);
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
  assert.deepEqual(restored, [{ active: current.active, revision: current.revision }]);

  const question = (zone: string) => health.issue(ws, { ...current, zone });
  const firstQuestion = (await question('80-1.1'))!;
  await health.report(ws, firstQuestion);
  await health.report(ws, firstQuestion);
  await health.report(ws, (await question('80-1.2'))!);
  assert.equal(restored.length, 1, '整册两道题的故障不能混计，票据也不能重放');
  await health.report(ws, (await question('80-1.1'))!);
  assert.deepEqual(restored.at(-1), { active: current.active, revision: current.revision });
  assert.equal(restored.length, 2);

  // 大卷连续打开两次，第二批未用票据会挤掉第一批中的早期票据。已经上报的首问故障应另行保留。
  const positions = (kind: string, count: number) =>
    Array.from({ length: count }, (_, start) => JSON.stringify([87, '87-1.3', start, kind, kind]));
  const version = { active: current.active, revision: current.revision, source: book.source };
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
} finally { await rm(root, { recursive: true, force: true }); }
console.log('整册互动程序故障票据、过期和重放保护通过');
