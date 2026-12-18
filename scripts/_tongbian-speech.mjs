/**
 * 统编语文浏览器实测用的本机配音。用 macOS Tingting 写文件，Chrome 另加 --mute-audio。
 * 只替换合成服务，仍由 cotutor 请求、缓存、算句子起点，浏览器解码和播放。
 * 每句按实际波形定起点，句内按发音字数匀分。系统音色不接受百炼的拼音或语气参数。
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const hz = 24000;
const bytesPerMs = (2 * hz) / 1000;
const silence = (ms) => Buffer.alloc(bytesPerMs * ms);
const letters = (text) => text.replace(/[\s\p{P}\p{S}]/gu, '');

// say 在 WAV 的数据块前还会写 FLLR。只取单声道、16 位 PCM。
function pcm(wav) {
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  let valid = false;
  for (let i = 12; i + 8 <= wav.length;) {
    const type = wav.toString('ascii', i, i + 4),
      n = wav.readUInt32LE(i + 4);
    i += 8;
    assert.ok(i + n <= wav.length);
    if (type === 'fmt ') {
      valid =
        wav.readUInt16LE(i) === 1 &&
        wav.readUInt16LE(i + 2) === 1 &&
        wav.readUInt32LE(i + 4) === hz &&
        wav.readUInt16LE(i + 14) === 16;
    }
    if (type === 'data' && valid) return wav.subarray(i, i + n);
    i += n + (n % 2);
  }
  throw new Error('Tingting 未生成 24 kHz 单声道 PCM');
}

function toWav(samples) {
  const header = Buffer.alloc(44);
  header.write('RIFF');
  header.writeUInt32LE(samples.length + 36, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(hz, 24);
  header.writeUInt32LE(2 * hz, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(samples.length, 40);
  return Buffer.concat([header, samples]);
}

async function say(text, rate) {
  const dir = await mkdtemp(join(tmpdir(), 'cotutor-speech-'));
  const file = join(dir, 'voice.wav');
  try {
    await new Promise((resolve, reject) => {
      const child = execFile(
        '/usr/bin/say',
        ['-v', 'Tingting', '-r', String(rate), '--file-format=WAVE', '--data-format=LEI16@24000', '-o', file, '-f', '-'],
        { timeout: 60_000 },
        (err) => (err ? reject(err) : resolve()),
      );
      child.stdin.on('error', reject);
      child.stdin.end(text);
    });
    return pcm(await readFile(file));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// 每句间插入一段长静音，按实测采样位置分开，再把间隔缩回自然停顿。
// 个别系统不支持停顿命令，或出现额外长停顿时，改为逐句写文件。
async function clips(lines, rate) {
  const raw = await say(lines.join('[[slnc 2800]]'), rate);
  if (lines.length === 1) return [raw];
  const chunks = [];
  let start = 0,
    end = 0;
  for (let i = 0; i < raw.length; i += 2) {
    if (Math.abs(raw.readInt16LE(i)) < 8) continue;
    if (end && i - end > 750 * bytesPerMs) {
      chunks.push(raw.subarray(start, end));
      start = i;
    }
    end = i + 2;
  }
  chunks.push(raw.subarray(start, end));
  if (chunks.length === lines.length) return chunks;
  const separate = [];
  for (const line of lines) separate.push(await say(line, rate));
  return separate;
}

async function synthesize(lines, rate) {
  const parts = await clips(lines, rate);
  assert.equal(parts.length, lines.length);
  const samples = [],
    words = [],
    starts = [];
  let pos = 0,
    peak = 0;
  for (const [i, part] of parts.entries()) {
    let loud = 0,
      first = -1,
      last = 0;
    for (let j = 0; j < part.length; j += 2) {
      const level = Math.abs(part.readInt16LE(j));
      if (level < 8) continue;
      if (first < 0) first = j;
      last = j + 2;
      loud = Math.max(loud, level);
    }
    assert.ok(loud > 100, '第 ' + (i + 1) + ' 句没有有效人声');
    const clip = part.subarray(first, last);
    peak = Math.max(peak, loud);
    const gap = silence(i ? 160 : 100);
    samples.push(gap, clip);
    pos += gap.length;
    // 引号和顿号等随下一个字带回，末尾的标点并入末字，均不单占播放时间。
    const chars = [];
    let prefix = '';
    for (const c of lines[i]) {
      if (/\s/u.test(c)) continue;
      if (!letters(c)) {
        prefix += c;
        continue;
      }
      chars.push(prefix + c);
      prefix = '';
    }
    assert.ok(chars.length);
    chars[chars.length - 1] += prefix;
    const at = (n) => Math.round((pos + (clip.length * n) / chars.length) / bytesPerMs);
    starts.push(at(0));
    for (const [j, text] of chars.entries()) {
      words.push({ text, begin_index: words.length, end_index: words.length + 1, begin_time: at(j), end_time: at(j + 1) });
    }
    pos += clip.length;
  }
  samples.push(silence(120));
  const bytes = toWav(Buffer.concat(samples));
  const audio = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
  return { bytes, audio, starts, words, peak, ms: (bytes.length - 44) / bytesPerMs };
}

/** 用 sentences.set(readLessonText(parts), parts.flatMap(p => p.sents)) 登记诗歌等特殊分句。 */
export async function startTongbianSpeech({ rate = 350 } = {}) {
  assert.ok(Number.isInteger(rate) && rate >= 100 && rate <= 500);
  const requests = [],
    sentences = new Map(),
    cache = new Map(),
    downloads = new Map();
  const path = '/' + randomUUID();
  async function serve(req, res) {
    if (req.method === 'GET' && downloads.has(req.url)) {
      res.writeHead(200, { 'content-type': 'audio/wav' }).end(downloads.get(req.url));
      return;
    }
    if (req.method !== 'POST' || req.url !== path) return res.writeHead(404).end();
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const {
      input: { text, voice },
    } = JSON.parse(Buffer.concat(chunks).toString());
    assert.ok(text && text.length < 16000 && !text.includes('[['));
    const sse = req.headers['x-dashscope-sse'] === 'enable';
    const record = { text, voice, sse };
    const id = String(requests.push(record));
    const registered = sentences.get(text);
    const lines = (registered ?? text.split(/\n+|(?<=[。！？])(?=[^”’」』。！？])/u).filter(letters)).map((s) => s.trim());
    assert.ok(lines.length && lines.every(letters) && letters(lines.join('')) === letters(text), '配音分句与请求不一致');
    const key = JSON.stringify(lines);
    if (!cache.has(key))
      cache.set(
        key,
        synthesize(lines, rate).catch((err) => {
          cache.delete(key);
          throw err;
        }),
      );
    const { bytes, ...info } = await cache.get(key);
    Object.assign(record, info);
    const usage = { characters: info.words.length };
    if (sse) {
      const output = {
        type: 'sentence-end',
        sentence: { index: 0, words: info.words },
        audio: { data: bytes.toString('base64') },
      };
      const data = JSON.stringify({ request_id: id, output, usage });
      res.writeHead(200, { 'content-type': 'text/event-stream' }).end('id:1\nevent:result\ndata:' + data + '\n\n');
    } else {
      const name = path + '/' + id + '.wav';
      downloads.set(name, bytes);
      const output = { audio: { url: base + name } };
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ request_id: id, output, usage }));
    }
  }
  const server = createServer((req, res) => {
    serve(req, res).catch((err) => {
      console.error('统编语文本机配音', err.message);
      res.writeHead(400).end(JSON.stringify({ message: err.message }));
    });
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  return { url: base + path, requests, sentences, close: () => new Promise((resolve) => server.close(resolve)) };
}
