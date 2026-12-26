/**
 * 第 76 页会员试点。node scripts/probe-page76-trial.mjs <原件.pdf> <E2首版目录> <E2更新目录>。
 * 在原件前加 --local 使用回环会员服务和内存桶，另验模拟撤回及断网恢复。
 * 默认使用独立 HOME 中已有的试点会话，另建临时教材目录。仅汇总请求数与字节，禁止打印令牌、短链或错误正文。
 * 首装用指定旧版，随后只唤醒家庭服务的自动更新，验证同日去重与次日复查。
 * 安装后由冷启动子进程禁网复核两代。提供 PLAYWRIGHT_CORE 时，另在静音 Chromium 里实际播放整段。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { memberRequest, MemberRequestError } from '../src/app/member/auth.ts';
import { downloadPage76Trial, requestPage76Trial } from '../src/app/textbook-download.ts';
import { guideUpdates } from '../src/app/member/guide-updates.ts';
import { readZoneBook } from '../src/memory/textbook-zones.ts';
import { gridVoice } from '../src/app/http/grid-voice.ts';
import { guidePreview, guideReadPreview } from '../src/app/http/book-preview.ts';
import { guideTrack } from '../src/app/http/guide-track.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { questionText } from '../src/memory/textbook-questions.ts';
import { SQUARES_SOURCE as source, SQUARES_PAGE as page, SQUARES_ZONE as zone } from '../src/schema/book-squares.ts';
import { guideMp3Frames } from '../src/shared/guide-mp3.ts';

const digest = data => createHash('sha256').update(data).digest('hex');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const endpoint = '/v1/page-guides/v4/20/' + source + '.json';
const path = '?cotutor=0.6.7';
const questionIds = Array.from({ length: 5 }, (_, i) => '76-1.' + (i + 1));
let live = globalThis.fetch;
let phase = '校验输入';
function workspace(root) {
  return { root, paths: { textbooks: join(root, '教材') }, dirs: { tts: join(root, '.cotutor', 'tts') },
    config: { tutors: { math: { subject: '数学', enabled: true } } } };
}

function expected(dir, revision) {
  const report = read(join(dir, 'report.json'));
  assert.equal(report.source, source);
  assert.equal(report.revision, revision);
  const questions = report.parts.questions.filter(q => q.page === page);
  assert.deepEqual(questions.map(q => q.zone).sort(), questionIds);
  assert.equal(report.clips.length, 37);
  return { ...report, questions };
}

// 负例单列，避免让鉴权检查计入一次成功更新。对象请求一律不带会员会话。
async function rejected(url) {
  const response = await live(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  await response.body?.cancel();
  assert.ok([400, 401, 403, 404].includes(response.status));
  return response.status;
}

async function controls(manifestUrl, release, request) {
  const anonymous = await rejected(manifestUrl);
  assert.equal(anonymous, 401);
  let oldVersion;
  await assert.rejects(request(endpoint + '?cotutor=0.6.6&revision=58'), e => {
    oldVersion = e.status;
    return e instanceof MemberRequestError && e.status === 426;
  });
  const unsigned = {};
  const [unit] = release.units;
  for (const [name, file] of Object.entries({ unit, question: unit.parts.questions.find(q => q.zone === zone), audio: release.audio[0] })) {
    const url = new URL(file.url);
    assert.ok(url.search);
    url.search = '';
    unsigned[name] = await rejected(url);
  }
  return { anonymous, oldVersion, unsigned };
}

async function install(ws, file, request, report, mode, results, updater) {
  const suffix = endpoint + path + (mode === 'first' ? '&revision=' + report.revision : '&current=' + (mode === 'update' ? 58 : report.revision));
  const stats = Object.fromEntries(['manifest', 'unit', 'question', 'audio'].map(key => [key, { requests: 0, bytes: 0 }]));
  const allowed = new Map();
  const downloaded = { unit: [], question: [], audio: [] };
  let manifestUrl, release, legacy = false;
  phase = mode + ' · 获取会员清单';
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    assert.equal(request.method, 'GET');
    assert.equal(request.redirect, 'error');
    const url = request.url;
    let kind;
    if (!manifestUrl && url.endsWith(legacy ? endpoint + path : suffix)) {
      assert.ok(request.headers.has('authorization'));
      manifestUrl = url;
      kind = 'manifest';
    } else {
      assert.ok(!request.headers.has('authorization'));
      const file = allowed.get(url);
      assert.ok(file);
      kind = file.kind;
      downloaded[kind].push(file.sha256);
    }
    const response = await live(input, init);
    // 逐句下载会并发。等本次响应读完再累加，避免跨 await 保存的旧值覆盖其他请求。
    const body = await response.clone().arrayBuffer();
    stats[kind].requests++;
    stats[kind].bytes += body.byteLength;
    if (kind === 'manifest') {
      release = JSON.parse(Buffer.from(body).toString('utf8'));
      if (mode !== 'first' && !legacy && response.status === 400 && release.reason === 'request') {
        legacy = true;
        manifestUrl = undefined;
        return response;
      }
      const [unit] = release.units;
      const files = { unit: [unit], question: unit.parts.questions, audio: release.audio };
      for (const [type, list] of Object.entries(files)) for (const file of list) {
        const url = new URL(file.url).href;
        assert.ok(!allowed.has(url));
        allowed.set(url, { kind: type, sha256: file.sha256 });
      }
    }
    return response;
  };
  if (mode === 'first') {
    const first = await requestPage76Trial(ws, file, report.revision);
    phase = '首装并统计请求';
    const { guideAudio } = await downloadPage76Trial(ws, first);
    assert.equal(guideAudio.reused, 0);
    assert.equal(guideAudio.writtenBytes, stats.audio.bytes);
  } else {
    phase = mode + ' · 自动更新';
    await Promise.all([updater.check(), updater.check()]);
    await updater.check();
  }
  globalThis.fetch = live;
  assert.equal((await readZoneBook(installedZonesDir(ws.root, source)))?.pack?.revision, report.revision);
  assert.equal(release.source, source);
  assert.equal(release.revision, report.revision);
  assert.equal(release.units.length, 1);
  const [unit] = release.units;
  assert.equal(unit.id, 'math-2a-p76');
  const files = { unit: [unit], question: unit.parts.questions, audio: release.audio };
  const descriptor = ({ sha256, bytes }) => sha256 + '/' + bytes;
  assert.deepEqual(files.question.map(descriptor).sort(), report.questions.map(descriptor).sort());
  assert.deepEqual(files.audio.map(descriptor).sort(), report.clips.map(descriptor).sort());
  const changed = report.questions.find(q => q.zone === zone);
  const wanted = mode === 'first' ? { unit: [unit.sha256], question: [], audio: report.clips.map(q => q.sha256) }
    : mode === 'update' ? { unit: [], question: [changed.sha256], audio: report.delta.added }
    : { unit: [], question: [], audio: [] };
  assert.equal(stats.manifest.requests, legacy ? 2 : 1);
  for (const kind of Object.keys(wanted)) assert.deepEqual(downloaded[kind].sort(), wanted[kind].sort());
  const requested = new Set(downloaded.audio);
  const reused = report.clips.filter(clip => !requested.has(clip.sha256)).length;
  assert.equal(stats.audio.bytes, report.clips.reduce((sum, clip) => sum + (requested.has(clip.sha256) ? clip.bytes : 0), 0));
  if (mode === 'update') {
    assert.equal(stats.audio.requests, 1);
    assert.equal(stats.question.bytes, changed.bytes);
    stats.question.zone = zone;
  }
  results[mode] = { ...stats, reused, totalBytes: Object.values(stats).reduce((sum, v) => sum + v.bytes, 0) };
  if (mode === 'first') {
    phase = '匿名请求、低版本和去签名对象';
    results.controls = await controls(manifestUrl, release, request);
  }
  return readFileSync(join(installedZonesDir(ws.root, source), '.current'), 'utf8');
}

function decoded(data) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-xerror', '-i', 'pipe:0', '-f', 's16le', '-ac', '1', '-ar', '24000', 'pipe:1'],
    { input: data, stdio: ['pipe', 'pipe', 'pipe'], timeout: 12000, maxBuffer: 8 * 1024 * 1024 });
  assert.ok(pcm.some(x => x !== 0));
  return Math.round(pcm.length / 48);
}

async function play(clips) {
  const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-mock-keychain'] });
  try {
    const tab = await browser.newPage({ offline: true, serviceWorkers: 'block' });
    const count = await tab.evaluate(async parts => {
      const ctx = new AudioContext();
      await ctx.resume();
      let count = 0;
      for (const part of parts) {
        const source = ctx.createBufferSource();
        source.buffer = await ctx.decodeAudioData(Uint8Array.from(atob(part), c => c.charCodeAt(0)).buffer);
        if (!source.buffer.getChannelData(0).some(v => Math.abs(v) > 0.001)) throw Error('无声');
        source.connect(ctx.destination);
        source.playbackRate.value = 8;
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error('超时')), 15000);
          source.onended = () => { clearTimeout(timer); resolve(); };
          source.start();
        });
        count++;
      }
      await ctx.close();
      return count;
    }, clips.map(data => data.toString('base64')));
    assert.equal(count, clips.length);
    return count;
  } finally { await browser.close(); }
}

async function offline(root, file, generation, dir, revision, active) {
  phase = '离线逐题校验';
  const ws = workspace(root);
  const report = expected(dir, revision);
  const index = await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file, 'installed', generation);
  assert.equal(index.sha256, source);
  const local = new Map();
  for (const question of report.questions) {
    const raw = readFileSync(join(dir, 'questions', question.sha256 + '.json'));
    assert.equal(digest(raw), question.sha256);
    const installed = JSON.parse(await questionText(root, index, page, question.zone));
    assert.deepEqual(installed, JSON.parse(raw).explanation);
    local.set(question.zone, installed);
  }
  const script = local.get(zone);
  const starts = script.methods[0].steps.flatMap((step, i) => !i || step.hit ? [i] : []);
  const clipFor = text => script.audio.clips.find(c => c.textSha256 === digest(text));
  phase = '离线跟学';
  const played = [], seen = new Set();
  for (const [i, entry] of script.follow.entries.entries()) {
    // 左图的首排最后一个数也用于第一次按排累计。
    const order = i === 0 ? [...entry.cues.slice(0, 11), entry.cues[7], ...entry.cues.slice(11)] : entry.cues;
    for (const text of order) {
      const query = new URLSearchParams({ tutor: 'math', b: file, generation, zone, start: starts[i], cue: entry.cues.indexOf(text) });
      const res = await gridVoice(ws, query);
      assert.equal(res.status, 200);
      const clip = clipFor(text);
      assert.equal(digest(res.body), clip.sha256);
      if (!seen.has(clip.sha256)) {
        assert.ok(Math.abs(decoded(res.body) - clip.durationMs) <= 150);
        seen.add(clip.sha256);
      }
      played.push(res.body);
    }
  }
  assert.equal(played.length, 27);
  assert.equal(seen.size, 25);
  phase = '离线讲法';
  const lesson = index.lessons.find(l => l.pages[0] === page).title + '@' + page;
  const version = active && (await guidePreview(ws, file, lesson)).json.version;
  const methods = [];
  for (const method of script.methods) {
    const times = [], frames = [];
    let end = 0;
    for (const step of method.steps) {
      const clip = clipFor(step.say);
      const take = guideMp3Frames(readFileSync(join(dir, 'clips', clip.sha256 + '.mp3')), clip.durationMs);
      times.push(end);
      frames.push(take.frames);
      end += take.ms;
    }
    let track;
    if (active) {
      const query = new URLSearchParams({ lesson, version, zone, method: method.id });
      const meta = await guideReadPreview(ws, file, query);
      query.set('audio', '1');
      const audio = await guideReadPreview(ws, file, query);
      assert.equal(meta.status, 200);
      assert.equal(audio.status, 200);
      track = { ...meta.json, file: audio.file };
    } else {
      // 旧代的家长预览不能冒充当前代。用打开的旧题稿直接验证共享拼接器。
      track = await guideTrack(ws, source, script, method.steps, 'parent');
    }
    const bytes = readFileSync(track.file);
    assert.deepEqual(track.times, times);
    assert.equal(track.end, end);
    assert.ok(bytes.equals(Buffer.concat(frames)));
    assert.equal(decoded(bytes), end);
    played.push(bytes);
    methods.push({ steps: times.length, ms: end, audio: digest(bytes).slice(0, 24) });
  }
  assert.deepEqual(methods.map(m => m.steps), [9, 3]);
  phase = 'Chromium 离线播放';
  const browserPlays = process.env.PLAYWRIGHT_CORE && active ? await play(played) : undefined;
  return { revision, checkedQuestions: local.size, gridPlays: 27, gridRecordings: seen.size, methods, browserPlays };
}

function cold(ws, file, generation, dir, revision, active) {
  const data = execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--offline', ws.root, file, generation, dir, String(revision), String(Number(active))],
    { env: { HOME: ws.root, PATH: process.env.PATH, PLAYWRIGHT_CORE: process.env.PLAYWRIGHT_CORE,
      PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH, CHROME_BIN: process.env.CHROME_BIN },
      timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(data);
}

async function run(pdf, base, update, local) {
  const original = expected(base, 58), next = expected(update, 59);
  assert.equal(digest(readFileSync(pdf)), source);
  assert.equal(next.delta.added.length, 1);
  const ws = workspace(mkdtempSync(join(tmpdir(), 'page76-trial-')));
  const file = basename(pdf), results = {};
  let mock;
  try {
    mkdirSync(ws.paths.textbooks);
    copyFileSync(pdf, join(ws.paths.textbooks, file));
    if (local) {
      phase = '临时家庭和内存桶上架';
      const { localPageMember } = await import('./_page76-member.mjs');
      mock = await localPageMember(join(ws.root, 'member-home'), [base, update]);
      globalThis.fetch = live = mock.fetch;
    }
    phase = '读取测试会话';
    const request = await memberRequest();
    const first = await install(ws, file, request, original, 'first', results);
    phase = '首版断网冷启';
    results.before = cold(ws, file, first, base, 58, true);
    let now = Date.now();
    const updater = guideUpdates(() => ws, () => false, () => now);
    const second = await install(ws, file, request, next, 'update', results, updater);
    assert.notEqual(second, first);
    now += 24 * 60 * 60_000;
    assert.equal(await install(ws, file, request, next, 'repeat', results, updater), second);
    phase = '新版与旧代断网冷启';
    results.after = cold(ws, file, second, update, 59, true);
    const retained = cold(ws, file, first, base, 58, false);
    assert.deepEqual(retained.methods, results.before.methods);
    assert.deepEqual(results.before.methods[0], results.after.methods[0]);
    assert.notEqual(results.before.methods[1].audio, results.after.methods[1].audio);
    if (mock) {
      phase = '内存桶撤回新版并复核家庭指针';
      now += 24 * 60 * 60_000;
      await mock.withdraw(() => updater.check());
      const dir = installedZonesDir(ws.root, source);
      assert.equal((await readZoneBook(dir)).pack.revision, 58);
      assert.equal(readFileSync(join(dir, '.current'), 'utf8'), first);
      phase = '撤回后断网重启';
      results.restored = cold(ws, file, first, base, 58, true);
      assert.deepEqual(results.restored, results.before);
      now += 24 * 60 * 60_000;
      await updater.check();
      assert.equal(readFileSync(join(dir, '.current'), 'utf8'), first);
    }
    updater.stop();
    return { ...results, previousStillReadable: true };
  } finally { mock?.close(); globalThis.fetch = live; rmSync(ws.root, { recursive: true, force: true }); }
}

try {
  const args = process.argv.slice(2);
  if (args[0] === '--offline') {
    let attempts = 0;
    globalThis.fetch = async () => { attempts++; throw Error('断网'); };
    const result = await offline(...args.slice(1, 5), Number(args[5]), args[6] === '1');
    assert.equal(attempts, 0);
    console.log(JSON.stringify({ ...result, networkRequests: attempts }));
  } else {
    const local = args[0] === '--local';
    if (local) args.shift();
    assert.equal(args.length, 3);
    console.log(JSON.stringify(await run(...args, local), null, 2));
  }
} catch (e) {
  // Zod 和下载器报错可能含短链。只允许阶段、行号和 HTTP 状态出现在日志。
  const line = e.stack?.match(/probe-page76-trial\.mjs:(\d+):\d+/)?.[1];
  console.error('第 76 页验收失败', phase, e instanceof MemberRequestError ? e.status : '', line ? '行 ' + line : '');
  if (/^第 76 页验收失败 [^\n]{1,80}\n$/.test(e.stderr?.toString())) console.error(e.stderr.toString().trim());
  process.exitCode = 1;
}
