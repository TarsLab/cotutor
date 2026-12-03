/** 走视频制作技能用的真实 CLI 入口，拿假百炼的 MP3 和字时间检验换稿、缓存与中断后的时间表。 */
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { mp3DurationMs } from '../src/media/mp3.ts';
import type { VideoDubTimeline } from '../src/schema/index.ts';
import { check, done } from './_check.ts';
import { startFakeTts, WORD_MS } from './_fake-tts.ts';
import { keysHome } from './_keys.ts';

const run = promisify(execFile);
const home = keysHome({ payg: 'sk-test', workspaceId: 'llm-test' });
const mp3 = readFileSync(new URL('../grades/grade-2/examples/2026-10-27-pingjunfen/audio/step-1.mp3', import.meta.url));
const duration = mp3DurationMs(mp3)!;
const fake = await startFakeTts({ mp3, rejectText: '失败' });
const cli = fileURLToPath(new URL('../bin/cotutor.js', import.meta.url));
const env = { ...process.env, HOME: home, USERPROFILE: home, COTUTOR_TTS_ENDPOINT: fake.url };
const workspace = join(home, 'school');
const script = join(home, '逐句稿.json'), out = join(home, '配音'), index = join(out, 'timeline.json');
const lines = [{ id: 'look', text: '饼干', pauseAfterMs: 1300 }, { id: 'again', text: '饼干' }];
const put = (items: typeof lines) => writeFileSync(script, JSON.stringify({ lines: items }));
const dub = (file: string, ...args: string[]) => run(process.execPath, [cli, 'chalk', 'dub', file, '--workspace', workspace, '--json', ...args], { env });
const say = (...args: string[]) => dub(script, '--tutor', 'math-tutor', '--out', out, ...args);
const read = (): VideoDubTimeline => JSON.parse(readFileSync(index, 'utf8'));
async function rejects(p: Promise<unknown>, code: number, why: string) {
  try { await p; } catch (err) {
    const e = err as { code: number; stdout: string; stderr: string };
    return e.code === code && (e.stderr + e.stdout).includes(why);
  }
  return false;
}

try {
  await run(process.execPath, [cli, 'init', 'demo', '--dir', workspace], { env });
  const config = join(workspace, 'cotutor.json'), cfg = JSON.parse(readFileSync(config, 'utf8'));
  const voice = 'qwen-audio-3.0-tts-plus-test';
  cfg.tutors['math-tutor'].voice = voice;
  writeFileSync(config, JSON.stringify(cfg));
  put(lines);
  const plan = JSON.parse((await say('--dry-run')).stdout);
  check('试算识别两句相同的词，只算一次费用，不创建目录或请求合成', plan.voice === voice && plan.pending === 1 && plan.characters === 4 && plan.lines.length === 2 && !existsSync(out) && !fake.requests.length);
  await say();
  const t = read(), [first, second] = t.lines;
  const end = Math.ceil((duration + 1300) / 1000) * 1000;
  check('实际调用老师的点读音色、使用流式字时刻，两句只合成一次', fake.requests.length === 1 && fake.requests[0].sse && fake.requests[0].voice === voice && t.voice === voice && t.model === fake.requests[0].model);
  check('时长由输出音频测得，按原稿留白后取整秒；字时间以本句为零点', first.durationMs === duration && first.startMs === 0 && first.pauseAfterMs === end - duration && second.startMs === end && t.totalMs === end + Math.ceil(duration / 1000) * 1000 &&
    second.words[1].text === '干' && second.words[1].startMs === 2 * WORD_MS && second.words[1].endMs === 3 * WORD_MS);
  check('时间表引用可直接剪辑的相对路径', first.file === second.file && first.file.startsWith('audio/') && readFileSync(join(out, first.file)).equals(mp3));
  await say();
  check('重跑沿用缓存', fake.requests.length === 1 && JSON.parse((await say('--dry-run')).stdout).pending === 0);
  const cache = join(workspace, '.cotutor/tts');
  const meta = join(cache, readdirSync(cache).find(name => name.endsWith('.words.json'))!);
  const original = JSON.parse(readFileSync(meta, 'utf8'));
  writeFileSync(meta, JSON.stringify(original.words));
  writeFileSync(meta.replace(/\.words\.json$/, '.mp3'), mp3);
  await say();
  check('已安装版本的同名 MP3 和旧词表也能直接用', fake.requests.length === 1 && read().lines[0].words[0].startMs === WORD_MS);
  put([lines[0], { id: 'share', text: '平分' }]);
  await say();
  check('只重配讲稿有改动的那句', fake.requests.length === 2 && fake.requests[1].text === '平分' && read().lines[0].file === first.file);
  await say('--instruction', '慢一点');
  check('语气随请求发给服务且参与缓存，重配后写入时间表', fake.requests.length === 4 && fake.requests.slice(2).every(r => r.instruction === '慢一点') && read().instruction === '慢一点' && JSON.parse((await say('--dry-run', '--instruction', '慢一点')).stdout).pending === 0);
  const good = readFileSync(index, 'utf8');
  put([{ id: 'new', text: '每份' }, { id: 'bad', text: '失败' }]);
  check('中途失败保留上一份完整时间表和所有被引用音轨', await rejects(say(), 1, 'bad') && readFileSync(index, 'utf8') === good && read().lines.every(line => existsSync(join(out, line.file))));
  const calls = fake.requests.length;
  put([lines[0], { id: 'look', text: '新的一句' }]);
  check('重复镜头名在配音前报错', await rejects(say(), 1, '重复') && fake.requests.length === calls && readFileSync(index, 'utf8') === good);
  check('板书和视频误用对方的输出选项指向帮助，退出码为 2', await rejects(dub(script, '--bundles', out), 2, 'cotutor chalk --help') && await rejects(dub('old-bundle', '--out', out), 2, 'cotutor chalk --help'));
  const doc = join(home, 'lecture.md');
  writeFileSync(doc, '# 换音色\n\n0:00 饼干\n0:59 平分\n');
  await dub(doc);
  const imported: VideoDubTimeline = JSON.parse(readFileSync(join(home, 'lecture.audio/timeline.json'), 'utf8'));
  check('已有的 lecture.md 按正文重配，沿用已有音频，以新时长重算镜头', fake.requests.length === calls && imported.lines[0].id === 'line-1' && imported.lines[1].text === '平分' && imported.lines[1].startMs === Math.ceil(duration / 1000) * 1000);
} finally {
  await fake.close();
  rmSync(home, { recursive: true, force: true });
}
done();
