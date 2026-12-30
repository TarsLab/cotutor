/**
 * 由 probe-mixed-book 在临时副本中加载。全程回环，检查自动补齐、坏包重试、旧代点题和故障恢复。
 * 关闭模拟会员端后重启家庭服务，逐题核实本机文件。可加跑 Chrome 的真实播放器和音轨。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { programDefine } from './book-program-build.mjs';
import { QUIET_ARGS } from './_quiet.mjs';
import { bookMember } from './_book-guide-member.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { PACKAGE_VERSION } from '../src/app/cli/skeleton.ts';
import { guideObjectsDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { guideProgramReceipt } from '../src/memory/textbook-guide-programs.ts';
import { readZoneBook } from '../src/memory/textbook-zones.ts';
import { SQUARES_SOURCE as source } from '../src/schema/book-squares.ts';
import { INDEPENDENT_MIN_VERSION } from '../src/schema/book-answer.ts';
import { memberCompatible } from '../src/schema/member.ts';
import { programPublicKey } from '../src/schema/guide-programs.ts';

const hash = data => createHash('sha256').update(data).digest('hex');
const questions = release => release.units.flatMap(u => u.parts.questions);
let file;
const firstId = '80-1.1', secondId = '80-1.2';
let cloud, service;
let request, tap;
export function mixedApi(service, file) {
  async function request(path, params, body) {
    const r = await fetch(service.base + '/api/' + path + '?' + new URLSearchParams(params), {
      redirect: 'error', signal: AbortSignal.timeout(body ? 300_000 : 30_000),
      ...(body && { method: 'POST', headers: { origin: service.base, 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    assert.equal(r.status, 200, path + ' ' + r.status + (r.ok ? '' : await r.text()));
    return r.json();
  }

  async function tap(generation, p, expectTicket) {
    const data = await request('kid/textbook/guide', { b: file, generation, page: p.page, id: p.zone, program: 1 });
    assert.equal(!!data.programTicket, expectTicket, p.zone + ' 只给当前代发故障票据');
    assert.equal(data.programs?.length, 1, p.zone + ' 点题应只返回本题程序');
    const [entry] = data.programs;
    assert.equal(entry.id, p.sha256.slice(0, 16));
    assert.equal(hash(entry.bundle.source), p.sha256);
    const clips = entry.bundle.clips.map(({ id, text, mp3 }) => ({ id, text, sha256: hash(Buffer.from(mp3, 'base64')) }));
    assert.deepEqual(clips, p.clips.map(({ id, text, sha256 }) => ({ id, text, sha256 })));
    return { ticket: data.programTicket, bundle: entry.bundle };
  }
  return { request, tap };
}

// 用正式播放器和隔离 Worker 执行家庭端实际返回的程序。新旧脚本可以共用源码，须核对界面上的动作。
export async function playPrograms(old, next, other, lower = false) {
  const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
  const ui = await build({
    stdin: {
      loader: 'tsx', resolveDir: fileURLToPath(new URL('.', import.meta.url)),
      contents: `
        import { createRoot } from 'react-dom/client';
        import { ProgramPlayer } from '../src/ui/stage/book-program-player.tsx';
        createRoot(document.getElementById('root')).render(<ProgramPlayer bundle={window.example}
          saved="" save={() => {}} fallback={() => document.body.textContent = 'fallback'} />);
      `,
    },
    bundle: true, jsx: 'automatic', write: false, minify: true, outdir: 'probe',
    define: { ...await programDefine(), __COTUTOR_STAGE__: 'true', 'process.env.NODE_ENV': '"production"' },
  });
  const part = ext => ui.outputFiles.find(f => f.path.endsWith(ext)).text;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: QUIET_ARGS });
  try {
    const runs = lower ? [[old, '小树转第1次', false], [next, '小树转第1次', true]]
      : [[old, '走一段', false], [next, '走一段', true], [other, '贴一行', false]];
    for (const [example, step, back] of runs) {
      const tab = await browser.newPage({ offline: true, serviceWorkers: 'block' });
      tab.setDefaultTimeout(7000);
      await tab.setContent('<div id="root" style="height:90vh;display:flex"></div>');
      await tab.evaluate(bundle => { window.example = bundle; }, example);
      await tab.addStyleTag({ content: part('.css') });
      await tab.addScriptTag({ content: part('.js') });
      const button = name => tab.getByRole('button', { name, exact: true });
      const wait = n => tab.locator('.bk-program[aria-busy="false"][data-state="' + n + '"]').waitFor();
      if (lower) {
        await wait('');
        assert.equal(await button('撤回这一转').count(), 0);
        await button(step).click();
        await button('小树转第2次').waitFor();
        assert.equal(await button('撤回这一转').count(), back ? 1 : 0);
        if (back) { await button('撤回这一转').click(); await wait(''); }
        await tab.close();
        continue;
      }
      await wait(0);
      await button(step).click();
      await wait(1);
      assert.equal(await button('退一段').count(), back ? 1 : 0);
      await button(back ? '退一段' : '再来一次').click();
      await wait(0);
      await tab.close();
    }
    console.log(lower ? '离线播放器只在新转盘转过后显示撤回，点按后回到开局' : '离线播放器验证旧题、新玩法和相邻题');
  } finally { await browser.close(); }
}

async function offline(generation, release, dir) {
  let count = 0;
  for (const q of questions(release)) {
    const data = await request('kid/textbook/guide', { b: file, generation, page: q.page, id: q.zone });
    const raw = readFileSync(join(dir, 'questions', q.sha256 + '.json'));
    assert.equal(hash(raw), q.sha256);
    const { audio, ...expected } = JSON.parse(raw).explanation;
    assert.deepEqual(data, expected, q.zone + ' 普通点题只取本代题稿');
    count++;
  }
  assert.equal(count, 294);
  console.log('断网重启，点读核对全部', count, '题');
}

export async function check([pdf, base, script, line], { privateKey, publicKey }) {
  assert.ok(memberCompatible(PACKAGE_VERSION, INDEPENDENT_MIN_VERSION));
  assert.ok(publicKey.equals(programPublicKey), '须在装有对应临时公钥的副本中运行');
  file = basename(pdf);
  const home = probeDir('cotutor-member-probe-');
  try {
    cloud = await bookMember(home, base, { privateKey, publicKey });
    const { downloads, batches, checks, first } = cloud;
    assert.equal(first.minCotutor, INDEPENDENT_MIN_VERSION);
    assert.ok(memberCompatible(PACKAGE_VERSION, first.minCotutor));
    assert.deepEqual(first.programs.map(p => p.zone), [firstId, secondId]);
    service = await pageService(probeDir('cotutor-probe-mixed-book-'), {
      mathTextbook: resolve(pdf), textbookPreset: false, member: { home, url: cloud.base }, autoGuides: true,
    });
    ({ request, tap } = mixedApi(service, file));
    const root = installedZonesDir(service.workspace, source);
    const active = () => readFileSync(join(root, '.current'), 'utf8');
    const revision = async () => (await readZoneBook(root))?.pack?.revision;
    const checkFiles = refs => {
      // 同一脚本可以用多个编号，安装和签名都按内容去重。
      const files = [...new Map(refs.map(f => [f.sha256, f])).values()];
      const wanted = files.map(f => f.sha256).sort().join();
      assert.ok(downloads.splice(0).sort().join() === wanted, '实际下载与预期不符');
      assert.ok(batches.splice(0).flat().sort().join() === wanted, '签名范围与实际下载不符');
      console.log('下载', files.length, '个文件，共', files.reduce((n, f) => n + f.bytes, 0), '字节');
    };
    async function visit(status) {
      const before = await revision(), start = checks.length;
      if (status) await service.advanceGuideDay();
      await request('kid/home');
      await service.guideIdle();
      if (status) assert.deepEqual(checks.slice(start), [{ current: String(before), status }]);
    }
    const result = await request('parent/books/fetch', { file, source: 'member' }, {});
    assert.equal(result.pages, 100);
    assert.equal(await revision(), first.revision);
    checkFiles([...first.units, ...first.audio, ...first.programs, ...first.tools.scripts]);
    const old = active();
    await tap(old, first.programs[0], true);
    await visit();
    checkFiles([]);

    const objects = guideObjectsDir(service.workspace, source);
    const damaged = first.programs[0], lost = damaged.clips[0];
    writeFileSync(join(objects, 'scripts', damaged.sha256 + '.js'), 'broken');
    rmSync(join(objects, 'audio', lost.sha256 + '.mp3'));
    const bad = await request('kid/textbook/guide', { b: file, generation: old, page: damaged.page, id: damaged.zone, program: 1 });
    assert.ok(!bad.programs && !bad.programTicket && bad.methods, '损坏脚本不下发，仍能打开普通讲解');
    writeFileSync(join(root, '.packages', old, guideProgramReceipt), '{}');
    await visit(200);
    checkFiles([damaged, lost]);
    assert.equal(active(), old);
    await tap(old, damaged, true);
    console.log('首装缺失录音、损坏脚本和清单在下一次检查时自动补齐，安装代不变');

    const second = await cloud.publish(script);
    assert.deepEqual(second.units, first.units);
    assert.deepEqual(second.audio, first.audio);
    assert.deepEqual(second.programs[1], first.programs[1]);
    const changed = second.programs[0];
    assert.notEqual(changed.sha256, first.programs[0].sha256);
    cloud.damageOnce(changed.sha256);
    await visit(200);
    checkFiles([changed]);
    assert.equal(active(), old);
    console.log('损坏脚本未切代，重试只取该脚本');
    await visit(200);
    checkFiles([changed]);
    assert.equal(await revision(), second.revision);
    const middle = active();
    assert.notEqual(middle, old);
    const original = await tap(old, first.programs[0], false);
    await tap(middle, changed, true);
    const third = await cloud.publish(line);
    assert.deepEqual(third.programs[1], first.programs[1]);
    assert.equal(third.programs[0].sha256, changed.sha256);
    const known = new Set(second.audio.map(c => c.sha256));
    const extra = third.audio.filter(c => !known.has(c.sha256));
    assert.equal(extra.length, 1);
    const delta = questions(third).filter(q => !questions(second).some(x => x.sha256 === q.sha256));
    assert.deepEqual(delta.map(q => q.zone), [firstId]);
    await visit(200);
    checkFiles([...delta, ...extra]);
    assert.equal(await revision(), third.revision);
    const current = active();
    assert.notEqual(current, middle);
    await tap(middle, changed, false);
    await visit(200);
    checkFiles([]);
    await cloud.close();
    cloud = undefined;
    await service.restartOffline();
    await visit();
    assert.equal(active(), current);
    await offline(current, third, line);
    const a = await tap(current, third.programs[0], true);
    const b = await tap(current, third.programs[1], true);
    await tap(middle, changed, false);
    if (process.env.PLAYWRIGHT_CORE) {
      await playPrograms(original.bundle, a.bundle, b.bundle);
      const { play } = await import('./_guide-play.mjs');
      const samples = [a, b].flatMap(t => t.bundle.clips.map(c => Buffer.from(c.mp3, 'base64')));
      console.log('Chrome 断网播放完成', await play(samples), '段互动录音');
    }

    const report = ticket => request('kid/textbook/program-failure', {}, { ticket });
    await report(a.ticket);
    await report(a.ticket);
    await report(b.ticket);
    assert.equal(active(), current, '重复票据或不同题的反馈不可触发恢复');
    await report((await tap(current, third.programs[0], true)).ticket);
    assert.equal(active(), middle, '同一道题两次加载异常，应恢复上版');
    await tap(middle, changed, true);
    await tap(middle, second.programs[1], true);
    assert.equal(service.offlineFetches, 0);
    console.log('两道互动题的自动更新、旧代读取、断网点题与故障恢复通过');
  } finally {
    try { await service?.close(); }
    finally { await cloud?.close(); rmSync(home, { recursive: true, force: true }); }
  }
}
