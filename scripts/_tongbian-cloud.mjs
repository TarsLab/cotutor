/**
 * 统编语文孩子端云端验收。只向本机配置的千问配音服务发送选定课文的朗读稿。
 * 独立的音频缓存保留云端回包的字时间，复跑浏览器时不再计费。临时老师、浏览器均不持有真实凭据。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cachedTimed, estimateTtsCharacters, synthesizeTimed, ttsModelOf, ttsTarget } from '../src/media/tts.ts';
import { mp3DurationMs } from '../src/media/mp3.ts';

const sha = (v) => createHash('sha256').update(v).digest('hex');

export async function cloudClip({ root, home, slug, unit, say, cache, cacheOnly = false }) {
  const env = { HOME: home };
  const { voice, text } = say;
  const model = ttsModelOf(voice), dir = join(root, '配音', slug, unit);
  const file = join(dir, '来源.json');
  if (!cacheOnly) mkdirSync(dir, { recursive: true });
  const previous = await cachedTimed(say, dir);
  if (cacheOnly && (!previous || !existsSync(file))) {
    throw Object.assign(Error('缺少可复核的云端配音缓存：' + slug + ' ' + unit), { code: 'CACHE_MISS' });
  }
  const start = Date.now();
  if (!previous) {
    const target = ttsTarget(model, env);
    if ('error' in target) throw Error(target.error);
    const url = new URL(target.url);
    assert.ok(url.protocol === 'https:' && (/^[a-z0-9-]+\.cn-beijing\.maas\.aliyuncs\.com$/i.test(url.hostname) ||
      url.hostname === 'token-plan.maas.qianwenaiapi.com'), '只允许正式的千问配音端点');
  }
  const result = previous ?? await synthesizeTimed(say, { cacheDir: dir, env });
  if (!result.file) {
    const why = result.error?.match(/HTTP \d+|[A-Za-z.]+Error|超时|空的|合成被拒|限流|没合成完|连不上百炼/)?.[0] ?? '合成失败';
    throw Error('千问云端配音 ' + why);
  }
  const { words } = result;
  const bytes = readFileSync(result.file), audio = basename(result.file, '.mp3');
  assert.equal(sha(bytes).slice(0, 24), audio);
  const meta = readdirSync(dir).find(n => n.endsWith('.words.json') &&
    JSON.parse(readFileSync(join(dir, n))).audio === audio + '.mp3');
  assert.ok(meta && words.length && mp3DurationMs(bytes) > 0);
  const origin = previous ? JSON.parse(readFileSync(file)) :
    { start: new Date(start).toISOString(), at: new Date().toISOString(), wait: Date.now() - start, voice, model };
  assert.equal(origin.voice, voice);
  assert.equal(origin.model, model);
  const record = { ...origin, sha256: sha(bytes), textHash: sha(text), meta, audio, ms: mp3DurationMs(bytes),
    characters: estimateTtsCharacters(text), wordsHash: sha(JSON.stringify(words)), wordCount: words.length };
  if (cacheOnly || (previous && origin.sha256)) assert.deepEqual(record, origin, '已存入的云端声音或字时间有变');
  if (!cacheOnly) writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
  if (cache) {
    mkdirSync(cache, { recursive: true });
    for (const f of [meta, audio + '.mp3']) copyFileSync(join(dir, f), join(cache, f));
    const hit = await cachedTimed(say, cache);
    assert.equal(basename(hit.file), audio + '.mp3');
  }
  return { ...record, unit, words, text, sse: true };
}

// 只把配音和字表带入隔离家庭。孩子端按正式 HTTP 请求重新装配，并核验 MP3 和时间表是否相符。
export async function prepareCloud({ root, home, slug, cache, voice, text, unit, cacheOnly = false }) {
  const { readingTakes, needsReadingRepair } = await import('../src/media/tts-reading.ts');
  const recorded = new Map();
  const get = async (line, instruction, pronunciation) => {
    const id = line === text ? unit : '分段/' + sha(pronunciation ? JSON.stringify([line, pronunciation]) : instruction ? line+'\n'+instruction : line).slice(0, 16);
    if (!recorded.has(id)) recorded.set(id, cloudClip({root,home,slug,unit:id,say:{text: line,voice,instruction,pronunciation},cache,cacheOnly}));
    const r = await recorded.get(id);
    return { file: join(cache,r.audio+'.mp3'), words: r.words, error:null, id };
  };
  const original = await get(text);
  const replace = unit === '正文' && needsReadingRepair(text,original.words);
  const clips = replace ? await readingTakes(text, get) : [original];
  assert.ok(clips.length);
  const requests = await Promise.all(recorded.values());
  const sources = clips.map(c => c.id);
  const words = [], chunks = [];
  let duration = 0;
  for (const c of clips) {
    const r = await recorded.get(c.id);
    const bytes = readFileSync(c.file);
    // 使用文件长度与采样率核对分段时钟，而非读回播放接口自身给出的 times。
    chunks.push(replace ? bytes.subarray(bytes.length - Math.round(r.ms * 20)) : bytes);
    words.push(...c.words.map(w => ({ ...w, begin_time: w.begin_time + duration, end_time: w.end_time + duration })));
    duration += r.ms;
  }
  const combined = Buffer.concat(chunks);
  const mp3 = sha(combined);
  const output = join(root, '配音', slug, unit + '验收.mp3');
  if (!cacheOnly) writeFileSync(output, combined);
  const bill = requests.reduce((sum, c) => sum + c.characters, 0);
  return {text,voice,sse:true,model:requests[0].model, words, original:requests[0].audio, repaired:replace,
    audio:mp3.slice(0,24), sha256:mp3, ms:duration, sources, bill, requests: requests.length,
    wait: requests.reduce((sum, c) => sum + c.wait, 0)};
}

// 每个原字占一个时间槽位。云端有时用同音字代替字形，切点按原稿的累计字数另算一遍。
export async function verifyClip(page, clip, expected, meta, cache) {
  const bytes = readFileSync(join(cache,meta.audio+'.mp3'));
  assert.equal(sha(bytes), clip.sha256, '孩子端配音不同');
  const clean = s => [...s.replace(/[\s\p{P}\p{S}]/gu,'')];
  const chars = [];
  let pieces = false;
  for (const w of clip.words) {
    if (/^\p{P}*\[[^\]]*\]$/u.test(w.text)) {
      if (!pieces || !w.text.startsWith('[')) chars.push({at:w.begin_time});
      pieces = true;
    } else {
      pieces = false;
      chars.push(...clean(w.text).map(c => ({ c, at:w.begin_time })));
    }
  }
  assert.equal(chars.length,clean(clip.text).length,'云端字数与课文不同');
  let i=0;
  clip.starts = expected.map(x => {
    const start=chars[i].at;
    i+=clean(x.text).length;
    return start;
  });
  assert.equal(i,chars.length);
  assert.deepEqual(meta.times.flat(),clip.starts,'与逐字回包的分句起点不同');
  assert.ok(clip.starts.every((at,i,a)=>!i || at>a[i-1]),'分句时间重叠');
  const pcm = await page.evaluate(async b => {
    const ctx=new OfflineAudioContext(1,1,24000);
    const a=await ctx.decodeAudioData(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
    const data=a.getChannelData(0);
    let peak=0;
    for(const v of data) peak=Math.max(peak,Math.abs(v));
    return {peak,duration:Math.round(a.duration*1000)};
  },bytes.toString('base64'));
  assert.ok(pcm.peak>0.005 && Math.abs(pcm.duration-clip.ms)<=50,'声音为空或时长不符');
  clip.peak=pcm.peak;
}
