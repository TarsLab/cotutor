/**
 * 假百炼配音(Qwen-Audio-TTS 非实时,不花钱):测试经 COTUTOR_TTS_ENDPOINT 指到它(src/media/tts.ts)。
 * POST {model, input: {text, voice}} → {output: {audio: {url}}, usage};GET 那个 url 拿「音频」,内容是 fake-mp3:<音色>:<字>。
 * 带 X-DashScope-SSE: enable(点读整篇,src/media/tts.ts 的 synthesizeTimed):回 text/event-stream,一个事件带整份音频(base64)和每个字的时间
 * (一个字 WORD_MS,从 WORD_MS 起;空白不算),内容同上;WAV 照字数一样长(不封顶)。
 * 音色是 fail 时回 400 InvalidParameter「音色不存在」;requests 记每次合成(看缓存省没省;sse 标出走的哪种)。
 * 静音 WAV 留下解码、播放时钟和逐字时间，WebKit 不向扬声器发声。tone 用于显式试听或需要非零输入的语音检测探针。
 * 视频配音测试给 mp3 样本量时长，rejectText 模拟逐句制作中断。
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** SSE 回的字:一个字多少毫秒 */
export const WORD_MS = 150;

/** 同一段解得开的 24k 单声道 16 位 WAV，静音与试听只差采样值。 */
function testWav(text: string, tone: boolean, sec?: number): Buffer {
  const rate = 24000;
  const n = Math.round(rate * (sec ?? Math.min(4, 0.4 + 0.15 * Array.from(text).length)));
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  if (tone) for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 300 * i) / rate) * 0.3 * 32767), 44 + i * 2);
  return b;
}

interface RecordedSay { model: string; voice: string; text: string; instruction?: string; pronunciation?: Record<string, string>[]; sse?: boolean }

export async function startFakeTts(opts: { wav?: 'silent' | 'tone'; vadVoice?: string; mp3?: Buffer; rejectText?: string } = {}): Promise<{ url: string; requests: RecordedSay[]; close(): Promise<void> }> {
  const { wav } = opts;
  const tone = wav === 'tone';
  const requests: RecordedSay[] = [];
  const audio = new Map<string, Buffer>();
  const server = createServer(async (req, res) => {
    if (req.method === 'GET' && req.url?.startsWith('/audio/')) {
      const bytes = audio.get(req.url);
      if (!bytes) res.writeHead(404).end();
      else res.writeHead(200, { 'content-type': 'audio/mpeg' }).end(bytes);
      return;
    }
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(Buffer.from(c));
    const body = JSON.parse(Buffer.concat(chunks).toString() || '{}') as { model?: string; input?: { text?: string; voice?: string; instruction?: string; hot_fix?: { pronunciation?: Record<string, string>[] } } };
    const voice = body.input?.voice ?? '';
    const text = body.input?.text ?? '';
    const sse = req.headers['x-dashscope-sse'] === 'enable';
    const pronunciation = body.input?.hot_fix?.pronunciation;
    requests.push({ model: body.model ?? '', voice, text, ...(body.input?.instruction ? { instruction: body.input.instruction } : {}), ...(pronunciation ? { pronunciation } : {}), ...(sse ? { sse: true } : {}) });
    res.setHeader('content-type', 'application/json');
    if (voice === 'fail' || text === opts.rejectText) {
      res.writeHead(400).end(JSON.stringify({ request_id: 'r-fail', code: 'InvalidParameter', message: '音色不存在' }));
      return;
    }
    if (sse) {
      const cs = Array.from(text).filter((c) => !/\s/.test(c));
      const words = cs.map((c, i) => ({ text: c, begin_index: i, end_index: i + 1, begin_time: WORD_MS * (i + 1), end_time: WORD_MS * (i + 2) }));
      const bytes = opts.mp3 ?? (wav ? testWav(text, tone, (WORD_MS * (cs.length + 2)) / 1000) : Buffer.from(`fake-mp3:${voice}:${text}${pronunciation ? JSON.stringify(pronunciation) : ''}`));
      const ev = { request_id: `r-${requests.length}`, output: { type: 'sentence-end', audio: { data: bytes.toString('base64') }, sentence: { index: 0, words } }, usage: { characters: cs.length } };
      res.writeHead(200, { 'content-type': 'text/event-stream' }).end(`id:1\nevent:result\ndata:${JSON.stringify(ev)}\n\n`);
      return;
    }
    const path = `/audio/${requests.length}.mp3`;
    // 一直听的打字探针用 OfflineAudioContext 把这个特定音色解成麦克风输入，纯零无法触发开口。
    audio.set(path, opts.mp3 ?? (wav ? testWav(text, tone || voice === opts.vadVoice) : Buffer.from(`fake-mp3:${voice}:${text}`)));
    res.writeHead(200).end(JSON.stringify({ request_id: `r-${requests.length}`, output: { audio: { url: `${base}${path}` } }, usage: { characters: text.length } }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    url: `${base}/api/v1/services/audio/tts/SpeechSynthesizer`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
