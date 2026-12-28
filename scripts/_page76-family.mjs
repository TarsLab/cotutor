/**
 * 第 76 页孩子端的临时家庭。先在内存桶首发 58，课中才发布 59。
 * 仅推进检查时钟，借另一个窗口打开首页的同一 HTTP 请求触发家庭服务的后台任务。
 * 两次切换都核对本机代号和实际对象请求。冷启动时关掉会员服务，另用未登录的 HOME。
 */
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { downloadPage76Trial, requestPage76Trial } from '../src/app/textbook-download.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { readZoneBook } from '../src/memory/textbook-zones.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { SQUARES_SOURCE as source } from '../src/schema/book-squares.ts';
import { SQUARES_PAGE as page, SQUARES_ZONE as zone } from '../tests/_book-page76.ts';
import { probeDir } from './_guard.mjs';
import { localPageMember } from './_page76-member.mjs';
import { pageService } from './_page-service.mjs';

export async function startPage76Family({ pdf, base, update }) {
  const file = basename(pdf), home = probeDir('cotutor-member-probe-');
  const before = ['HOME', 'USERPROFILE', 'COTUTOR_MEMBER_URL'].map(name => [name, process.env[name]]);
  let member, service;
  const close = async () => {
    member?.close();
    try { await service?.close(); }
    finally { rmSync(home, { recursive: true, force: true }); }
  };
  try {
    member = await localPageMember(home, [base]);
    service = await pageService(probeDir('cotutor-probe-page76-'), {
      mathTextbook: resolve(pdf), textbookPreset: false, squareAnswers: ['32'],
      member: { home, url: member.base }, autoGuides: true,
    });
    const ws = loadWorkspace(service.workspace);
    const root = installedZonesDir(ws.root, source);
    const active = () => readFileSync(join(root, '.current'), 'utf8');
    const revision = async () => (await readZoneBook(root))?.pack?.revision;
    const initial = await requestPage76Trial(ws, file, 58);
    const installed = await downloadPage76Trial(ws, initial);
    assert.equal(installed.guideAudio.reused, 0);
    assert.equal(await revision(), 58);
    const first = active();
    const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file, 'installed', first);
    const title = index.lessons.find(l => l.pages[0] === page).title;
    const lesson = title + '@' + page;
    await rememberBook(ws, file, title, new Date(), undefined, lesson, source);
    const homeRequest = async () => {
      const res = await fetch(service.base + '/api/kid/home', { redirect: 'error', signal: AbortSignal.timeout(10_000) });
      assert.equal(res.status, 200);
      await res.json();
      await service.guideIdle();
    };
    // 明确验证打开同版只取清单，再让孩子开课。
    const count = member.downloads.length;
    await homeRequest();
    assert.deepEqual(member.calls.at(-1), ['58', 200]);
    assert.equal(member.downloads.length, count);
    return {
      file, lesson, workspace: ws.root, first,
      get url() { return service.base; },
      get generation() { return active(); },
      get offlineFetches() { return service.offlineFetches; },
      async advance() {
        assert.equal(active(), first);
        const next = await member.publish(update);
        assert.equal(next.revision, 59);
        await service.advanceGuideDay();
        const offset = member.calls.length;
        await homeRequest();
        await homeRequest();
        assert.deepEqual(member.calls.slice(offset), [['58', 200]]);
        const question = next.units[0].parts.questions.find(q => q.zone === zone);
        const extra = next.audio.filter(c => !initial.audio.some(a => a.sha256 === c.sha256));
        assert.equal(extra.length, 1);
        assert.deepEqual(member.downloads.slice(count), [question, ...extra].map(({ sha256, bytes }) => ({ sha256, bytes })));
        assert.equal(await revision(), 59);
        assert.notEqual(active(), first);
        console.log('家庭首页自动更新 58 → 59，题稿', question.bytes, '字节，录音', extra[0].bytes, '字节');
        return active();
      },
      async offline() {
        const current = active();
        await service.guideIdle();
        member.close();
        member = undefined;
        await service.restartOffline();
        await homeRequest();
        assert.equal(active(), current);
        assert.equal(await revision(), 59);
        assert.equal(service.offlineFetches, 0);
        return service.base;
      },
      close,
    };
  } catch (e) { await close(); throw e; }
  finally {
    for (const [key, value] of before) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}
