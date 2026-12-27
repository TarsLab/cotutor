/**
 * 二上三图及二下逐题断网跟学验收，供两项课本探针的 --guide-audio 使用。
 * 预取和试听都不能证明孩子听到了哪句。跟踪响应字节到 Web Audio 真正启动的音源，保留原始解码与播放时长。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { bookPlan } from '../src/schema/book-activity.ts';
import { followCues } from '../src/schema/book-grid-voice.ts';
import { guideMp3Frames } from '../src/shared/guide-mp3.ts';

const digest = data => createHash('sha256').update(data).digest('hex');

async function localOnly(page, service) {
  const external = [];
  await page.context().route(/^https?:/, route => {
    const url = new URL(route.request().url());
    if (url.origin === service.base) return route.continue();
    external.push(url.origin);
    return route.abort();
  });
  await page.addInitScript(host => {
    // 兼容尚未提供 routeWebSocket 的 WebKit 探针。
    window.WebSocket = class extends WebSocket {
      constructor(url, ...rest) {
        if (new URL(url, location.href).host !== host) throw new Error('断网探针禁止外部连接');
        super(url, ...rest);
      }
    };
    window.guideDigest = bytes => crypto.subtle.digest('SHA-256', bytes).then(data =>
      Array.from(new Uint8Array(data), n => n.toString(16).padStart(2, '0')).join(''));
  }, new URL(service.base).host);
  return () => {
    assert.deepEqual(external, [], '浏览器不能请求家庭服务之外的资源');
    assert.equal(service.offlineFetches, 0, '家庭服务不能访问外网');
  };
}

export async function watchGuideAudio(page, service, question, audio) {
  assert.equal(question.id, '76-1.3');
  const { follow, audio: { clips } } = question.explanation;
  const { starts } = bookPlan(question.id);
  // 第一排滑过八格后，列式前从第一排的「八」重新累计。题稿按原文去重，播放要保留这次重复。
  const expected = follow.entries.flatMap(({ cues }, i) => {
    const words = i ? cues : [...cues.slice(0, 11), cues[7], ...cues.slice(11)];
    return words.map(text => {
      const clip = clips.find(c => c.textSha256 === digest(text));
      assert.ok(clip, '讲稿缺少录音 ' + text);
      assert.equal(digest(Buffer.from(audio[clip.sha256], 'base64')), clip.sha256);
      return [starts[i], cues.indexOf(text), clip.sha256];
    });
  });
  const { offline, played } = await trackAudio(page, service);
  return () => {
    offline();
    const heard = played.filter(p => !p.feedback);
    assert.ok(heard.every(p => p.ready && p.bound && p.zone === question.id), '从本代讲稿启动每句跟学录音');
    assert.deepEqual(heard.map(p => p.cue), [...expected, ...expected], '首听、重进重听的每句录音和讲稿包摘要一致');
    console.log('76-1.3 断网冷启，无家庭配音缓存。首听和重听各', expected.length,
      '句随包录音，含复用。另播放本机模拟交卷讲评', played.length - heard.length, '次，外网请求 0 次');
  };
}

/** 二下跟学按小问取音。进入后切到其他小问时，允许第一问的开场被打断，选定的一问必须完整。 */
export async function watchExploreAudio(page, service, question, audio, start, frames) {
  const { follow, audio: { clips } } = question.explanation;
  const { starts } = bookPlan(question.id);
  const texts = followCues(follow, starts, start);
  const expected = frames.flatMap(f => [f.speech, ...f.counts ?? []]).map(text => {
    const clip = clips.find(c => c.textSha256 === digest(text));
    assert.ok(clip && texts.includes(text), '讲稿缺少录音 ' + text);
    assert.equal(digest(Buffer.from(audio[clip.sha256], 'base64')), clip.sha256);
    return [start, texts.indexOf(text), clip.sha256];
  });
  assert.ok(expected.length);
  const { played, ended, offline } = await trackAudio(page, service);
  const selected = p => !p.feedback && p.cue[0] === start && !p.peek;
  return {
    offline,
    async checkPeek(text, generation) {
      const clip = clips.find(c => c.textSha256 === digest(text));
      assert.ok(clip, '本问观察句缺少录音');
      const until = Date.now() + 30000;
      while (!ended.length && Date.now() < until) await page.waitForTimeout(100);
      assert.equal(played.length, 1, '只播放本问的观察句');
      assert.deepEqual(ended, played);
      const [p] = ended;
      assert.ok(p.peek && p.generation === generation && p.ready && p.zone === question.id && p.bound);
      assert.deepEqual(p.cue, [start, null, clip.sha256]);
      assert.equal(digest(Buffer.from(audio[clip.sha256], 'base64')), clip.sha256);
      offline();
    },
    async repeatStep(index) {
      // 先等这一句真的播完。回题面再续做，应只重播这一句，数数从续做后的手势开始。
      const at = frames.slice(0, index).reduce((n, frame) => n + 1 + (frame.counts?.length ?? 0), 0);
      const until = Date.now() + 30000;
      while (ended.filter(selected).length <= at && Date.now() < until) await page.waitForTimeout(100);
      assert.deepEqual(ended.filter(selected).map(p => p.cue), expected.slice(0, at + 1), '回题前每句按序播完');
      expected.splice(at + 1, 0, expected[at]);
    },
    check(generation) {
      offline();
      assert.ok(generation && played.every(p => !p.feedback && p.zone === question.id && p.bound && p.ready &&
        p.generation === generation && p.cue[0] === start), '跟学只能从本题本代所选小问开始');
      assert.deepEqual(played.filter(selected).map(p => p.cue), expected, '小问每句的播放次序和录音摘要');
      assert.deepEqual(ended.filter(selected).map(p => p.cue), expected, '选定小问的每句录音都应播完');
      console.log(question.id, '起点', start, '断网冷启，完整播放随包录音', expected.length, '句，逐句摘要一致');
    },
  };
}

async function trackAudio(page, service) {
  const cache = join(service.workspace, '.cotutor', 'tts');
  assert.deepEqual(existsSync(cache) ? readdirSync(cache, { recursive: true }) : [], [], '首次进门前不能有家庭配音缓存');
  const offline = await localOnly(page, service), played = [], ended = [];
  await page.exposeFunction('guideEnded', record => { ended.push(record); });
  await page.exposeFunction('guideStarted', record => { played.push(record); });
  await page.addInitScript(() => {
    if (window === window.top) return;
    const inputs = new WeakMap(), outputs = new WeakMap();
    const read = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this);
      if (this.url && new URL(this.url).pathname === '/api/kid/textbook/grid-voice') {
        const query = new URL(this.url).searchParams;
        // 原始 ArrayBuffer 在交给解码器后就不可读了。
        inputs.set(bytes, { query, hash: window.guideDigest(bytes) });
      }
      return bytes;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = async function (bytes, ...rest) {
      const clip = inputs.get(bytes);
      const result = await decode.call(this, bytes, ...rest);
      if (clip) outputs.set(result, clip);
      return result;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = start.apply(this, args);
      const clip = outputs.get(this.buffer);
      if (clip) {
        const { hash, query } = clip;
        if (query.has('feedback')) void window.guideStarted({ feedback: true });
        else {
          const ready = this.context.state === 'running' && this.buffer.getChannelData(0).some(v => Math.abs(v) > .001);
          const began = this.context.currentTime, duration = this.buffer.duration;
          const record = hash.then(sha => ({
            ready, zone: query.get('zone'), generation: query.get('generation'),
            bound: !!query.get('b') && !!query.get('generation'),
            peek: query.get('peek') === '1',
            cue: [Number(query.get('start')), query.has('cue') ? Number(query.get('cue')) : null, sha],
          }));
          void record.then(r => window.guideStarted(r));
          // stop() 也会触发 ended。另核对音频时钟，不能把中途切走当作播完。
          this.addEventListener('ended', () => {
            if (this.context.currentTime - began >= duration - .04) void record.then(r => window.guideEnded(r));
          }, { once: true });
        }
      }
      return result;
    };
  });
  return { offline, played, ended };
}

/** 家长按讲法播放一整条。逐步核对题稿、音轨中的 MP3 帧和画面切换，另用浏览器完整解码核对时长。 */
export async function probeGuideMethods(browser, service, file, { id: zone, explanation }, audio, out) {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const offline = await localOnly(page, service), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.muted = true;
      window.guideTrack = this;
      return play.call(this);
    };
  });
  assert.deepEqual(explanation.methods.map(m => m.steps.length), [9, 3]);
  for (const { id: method, steps } of explanation.methods) {
    const times = [];
    let end = 0;
    const frames = steps.map(({ say }) => {
      const clip = explanation.audio.clips.find(c => c.textSha256 === digest(say));
      const bytes = Buffer.from(audio[clip.sha256], 'base64');
      assert.equal(digest(bytes), clip.sha256);
      const take = guideMp3Frames(bytes, clip.durationMs);
      times.push(end);
      end += take.ms;
      return take.frames;
    });
    const sha = digest(Buffer.concat(frames));
    const query = new URLSearchParams({ file, lesson: '7～9的乘法口诀@78', page: '81', zone, method, step: '1' });
    const wait = audio => page.waitForResponse(r => {
      const { pathname, searchParams: q } = new URL(r.url());
      return pathname === '/api/parent/books/guide-read' && q.get('method') === method && q.has('audio') === audio;
    });
    const [meta] = await Promise.all([wait(false), page.goto(service.base + '/parent/book-guides?' + query)]);
    assert.equal(meta.status(), 200);
    const version = new URL(meta.url()).searchParams.get('version');
    assert.ok(version);
    assert.deepEqual(await meta.json(), { times, end, audio: sha.slice(0, 24) });
    await page.locator('.player .voice').filter({ hasText: /^随题录音$/ }).waitFor();
    assert.deepEqual(await page.locator('.steps .step .say').allTextContents(), steps.map(s => s.say));
    const [track] = await Promise.all([wait(true), page.getByRole('button', { name: '从这一步放', exact: true }).click()]);
    assert.ok([200, 206].includes(track.status()));
    assert.equal(new URL(track.url()).searchParams.get('version'), version);
    await page.waitForFunction(() => window.guideTrack?.currentTime > 0);
    const decoded = await page.evaluate(async url => {
      const res = await fetch(url, { redirect: 'error' });
      const bytes = await res.arrayBuffer();
      const hash = await window.guideDigest(bytes);
      const buffer = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(bytes);
      return { hash, ms: Math.round(buffer.duration * 1000) };
    }, track.url());
    assert.equal(decoded.hash, sha);
    assert.ok(Math.abs(decoded.ms - end) <= 150, method + ' 解码时长 ' + decoded.ms + 'ms，应为 ' + end + 'ms');
    for (const i of steps.keys()) await page.locator('.steps .step.cur[data-step="' + i + '"]').waitFor({ state: 'attached', timeout: 16000 });
    await page.waitForFunction(() => window.guideTrack.ended, undefined, { timeout: 16000 });
    // WebKit 的音频结束事件和最后一次画面更新不一定同帧，等播放器收尾，再验末步。
    await page.getByRole('button', { name: '从这一步放', exact: true }).waitFor({ timeout: 3000 });
    assert.equal(await page.locator('.steps .step.cur').getAttribute('data-step'), String(steps.length - 1));
    assert.equal(await page.locator('.timeline .head').evaluate(head => head.style.left), '100%');
    const [position, total] = (await page.locator('.player .time').innerText()).split(' / ');
    assert.equal(position, total, '讲完时画面停在整条录音的末尾');
    if (out) await page.screenshot({ path: join(out, browser.browserType().name() + '-家长试听' + method + '.png') });
    console.log('家长试听', method, steps.length, '步全部播完，音轨与逐句录音帧一致，解码', decoded.ms, 'ms，时间轴', end, 'ms');
  }
  offline();
  assert.deepEqual(errors, []);
  await page.close();
}
