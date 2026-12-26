/**
 * 数学二上整册离线交付验收。用内存桶、正式会员处理器、临时家庭进程和同一份原件。
 * node scripts/probe-guide-book.mjs <二上.pdf> <初版目录> <仅改 76-1.3 的新版目录>
 * --previous <制稿提交> 先装没有录音的旧版。--damage 另验损坏重试和本机模拟撤回。
 * 首装走家长获取，后台只由首页唤醒。断开会员服务并启动新进程后再按题验证全部本地音轨。
 */
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { bookMember } from './_book-guide-member.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { PACKAGE_VERSION } from '../src/app/cli/skeleton.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { guideTrack } from '../src/app/http/guide-track.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { readZoneBook } from '../src/memory/textbook-zones.ts';
import { questionText } from '../src/memory/textbook-questions.ts';
import { SQUARES_SOURCE as source, SQUARES_ZONE as changed } from '../src/schema/book-squares.ts';
import { memberCompatible } from '../src/schema/member.ts';
import { followCues } from '../src/schema/book-grid-voice.ts';
import { guideMp3Frames } from '../src/shared/guide-mp3.ts';

const { positionals, values: { previous, damage } } = parseArgs({
  allowPositionals: true, options: { previous: { type: 'string' }, damage: { type: 'boolean' } },
});
const [pdf, base, update] = positionals;
assert.ok(pdf && base && update && positionals.length === 3, '需要原件、初版和新版三个路径');
assert.ok(memberCompatible(PACKAGE_VERSION, '0.6.7'), '整册逐题验收须用 0.6.7 或更新的本地构建');
const hash = data => createHash('sha256').update(data).digest('hex');
const questions = release => release.units.flatMap(u => u.parts.questions);
const file = basename(pdf);
const home = probeDir('cotutor-member-probe-');
let cloud, service;
async function request(path, post = false) {
  return fetch(service.base + '/api/' + path, {
    redirect: 'error', signal: AbortSignal.timeout(post ? 300_000 : 30_000),
    ...(post && { method: 'POST', headers: { origin: service.base, 'content-type': 'application/json' }, body: '{}' }),
  });
}

async function sound(generation, zone, start, cue, expected) {
  const params = new URLSearchParams({ b: file, generation, tutor: 'math-tutor', zone, start, cue });
  const r = await request('kid/textbook/grid-voice?' + params);
  assert.equal(r.status, 200, zone + ' 跟学声音不可用');
  const data = Buffer.from(await r.arrayBuffer());
  assert.equal(hash(data), expected, zone + ' 跟学声音与安装版本不符');
  return data;
}

async function offline(dir, release, generation) {
  const ws = loadWorkspace(service.workspace);
  const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file, 'installed', generation);
  assert.equal(index.sha256, source);
  let count = 0, entries = 0, spoken = 0, methods = 0, steps = 0;
  const used = new Set(), samples = [];
  for (const unit of release.units) {
    let sampled = false;
    for (const q of unit.parts.questions) {
      const raw = readFileSync(join(dir, 'questions', q.sha256 + '.json'));
      assert.equal(hash(raw), q.sha256);
      const script = JSON.parse(await questionText(ws.root, index, q.page, q.zone));
      assert.deepEqual(script, JSON.parse(raw).explanation);
      count++;
      const clips = new Map(script.audio.clips.map(c => [c.textSha256, c]));
      const starts = script.methods[0].steps.flatMap((step, i) => !i || step.hit ? [i] : []);
      assert.equal(starts.length, script.follow.entries.length);
      for (const start of starts) {
        const cues = followCues(script.follow, starts, start);
        assert.ok(cues.length);
        entries++;
        for (const [i, text] of cues.entries()) {
          const clip = clips.get(hash(text));
          const data = await sound(generation, q.zone, start, i, clip.sha256);
          if (!sampled) { samples.push(data); sampled = true; }
          used.add(clip.sha256);
          spoken++;
        }
      }
      for (const method of script.methods) {
        const track = await guideTrack(ws, source, script, method.steps, 'parent');
        const frames = method.steps.map(({ say }) => {
          const clip = clips.get(hash(say));
          used.add(clip.sha256);
          return guideMp3Frames(readFileSync(join(dir, 'clips', clip.sha256 + '.mp3')), clip.durationMs).frames;
        });
        assert.ok(track && readFileSync(track.file).equals(Buffer.concat(frames)), q.zone + ' 连播音轨不符');
        assert.equal(track.times.length, method.steps.length);
        steps += method.steps.length;
        methods++;
      }
    }
  }
  assert.deepEqual(used, new Set(release.audio.map(c => c.sha256)));
  assert.equal(count, 294);
  assert.equal(samples.length, 8);
  assert.equal(service.offlineFetches, 0);
  console.log('离线核对', { count, entries, spoken, methods, steps, audio: used.size });
  if (process.env.PLAYWRIGHT_CORE) {
    const { play } = await import('./_guide-play.mjs');
    console.log('Chrome 离线静音播放完成', await play(samples), '个单元');
  }
}

try {
  cloud = await bookMember(home, base, previous);
  const { downloads, batches, checks } = cloud;
  let first = cloud.first;
  service = await pageService(probeDir('cotutor-probe-guide-book-'), {
    mathTextbook: resolve(pdf), textbookPreset: false, member: { home, url: cloud.base }, autoGuides: true,
  });
  const root = installedZonesDir(service.workspace, source);
  const active = () => readFileSync(join(root, '.current'), 'utf8');
  const revision = async () => (await readZoneBook(root))?.pack?.revision;
  const fetchBook = async () => {
    const r = await request('parent/books/fetch?' + new URLSearchParams({ file, source: 'member' }), true);
    const data = await r.json();
    assert.equal(r.status, 200, data.message);
    return data;
  };
  const visit = async () => {
    const r = await request('kid/home');
    assert.equal(r.status, 200);
    await r.json();
    await service.guideIdle();
  };
  const checkFiles = files => {
    const wanted = files.map(f => f.sha256).sort();
    assert.ok(downloads.slice().sort().join() === wanted.join(), '实际下载与预期不符');
    assert.ok(batches.flat().sort().join() === wanted.join(), '重复签名或签名了未下载的文件');
    console.log('下载文件', wanted.length, '批次', batches.length, '正文及录音字节', files.reduce((n, f) => n + f.bytes, 0));
    downloads.length = batches.length = 0;
  };
  const result = await fetchBook();
  assert.equal(result.pages, 100);
  assert.equal(await revision(), first.revision);
  if (previous) {
    assert.equal(result.guideAudio, undefined);
    checkFiles(first.units);
    // 无录音旧目录的 GET 总会给齐单元短链，即使没有新修订也如此。核对这次没下载，再独立计新版。
    await visit();
    assert.deepEqual(downloads, []);
    assert.deepEqual(batches.splice(0), [first.units.map(u => u.sha256)]);
    const former = first;
    first = await cloud.publish(base);
    await service.advanceGuideDay();
    await visit();
    assert.equal(await revision(), first.revision);
    console.log('无录音整册自动升级', former.revision, '→', first.revision);
    checkFiles([...questions(first), ...first.audio]);
  } else {
    assert.equal(result.guideAudio.reused, 0);
    checkFiles([...first.units, ...first.audio]);
  }
  const old = active();
  await visit();
  checkFiles([]);
  const next = await cloud.publish(update);
  const original = questions(first).find(q => q.zone === changed);
  const delta = questions(next).filter(q => !questions(first).some(x => x.sha256 === q.sha256));
  const known = new Set(first.audio.map(c => c.sha256));
  const extra = next.audio.filter(c => !known.has(c.sha256));
  assert.deepEqual(delta.map(q => q.zone), [changed]);
  assert.equal(extra.length, 1);
  const advance = async status => {
    await service.advanceGuideDay();
    const start = checks.length, before = await revision();
    await visit();
    assert.deepEqual(checks.slice(start), [{ current: String(before), status }]);
  };
  cloud.ownsBook = false;
  await advance(403);
  checkFiles([]);
  assert.equal(active(), old);
  cloud.ownsBook = true;
  if (damage) {
    cloud.damageOnce(extra[0].sha256);
    await advance(200);
    checkFiles([...delta, ...extra]);
    assert.equal(active(), old);
    console.log('录音损坏保留原版，重试复用已还原单元');
    await advance(200);
    checkFiles(extra);
  } else {
    await advance(200);
    checkFiles([...delta, ...extra]);
  }
  assert.equal(await revision(), next.revision);
  const current = active();
  assert.notEqual(current, old);
  await advance(200);
  checkFiles([]);
  const oldScript = JSON.parse(readFileSync(join(base, 'questions', original.sha256 + '.json'))).explanation;
  await sound(old, changed, 0, 0, oldScript.audio.clips[0].sha256);
  if (damage) {
    await cloud.withdraw(next.revision);
    await advance(410);
    checkFiles([]);
    assert.equal(active(), old);
    console.log('已撤回新版，家庭自动恢复上版，未下载旧文件');
  }
  await cloud.close();
  cloud = undefined;
  await service.restartOffline();
  await visit();
  assert.equal(active(), damage ? old : current);
  if (damage) await offline(base, first, old);
  else await offline(update, next, current);
  console.log('整册首装、逐题自动更新、旧课读取、断网重启通过');
} finally {
  try { await service?.close(); }
  finally { await cloud?.close(); rmSync(home, { recursive: true, force: true }); }
}
