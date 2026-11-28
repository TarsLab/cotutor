/** 按本地日清理运行记录。边界当天和 vault 逐字保留，预览、错误与重复运行都可核对。 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkCutoff, pruneHistory } from '../src/app/cli/prune.ts';
import { check, done } from './_check.ts';

const root = mkdtempSync(join(tmpdir(), 'cotutor-prune-'));
const put = (path: string, text = '留下') => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
};
const date = '2020-11-25';
const before = new Date(2020, 10, 24, 23, 59, 59).toISOString();
const midnight = new Date(2020, 10, 25).toISOString();
try {
  const old = [
    put('conversations/t/2020-11-24.json'),
    put('conversations/t/2020-11-24.job.live/mouth.wav'),
    put('evals/t/2020-11-24.job.log'),
    put('evals/activity-eval/t-x-2020-11-24T23-59-59-000Z.json', JSON.stringify({ at: before })),
    put('.cotutor/kid-log/2020-11-24.jsonl'),
  ];
  const oldChat = put('.cotutor/qwen/runtime/chats/thread.jsonl');
  utimesSync(oldChat, new Date(before), new Date(before));
  old.push(oldChat);
  const keep = [
    put('.cotutor/qwen/runtime/settings.json'), put('.cotutor/qwen/runtime/chats/new.jsonl'),
    put('conversations/t/2020-11-25.json'), put('conversations/t/2020-11-26.job.live/mouth.wav'),
    put('evals/t/2020-11-25.job.log'), put('evals/activity-eval/t-x-2020-11-24T23-00-00-000Z.json', JSON.stringify({ at: midnight })),
    put('.cotutor/kid-log/2020-11-25.jsonl'), put('日记/2020-11-24.md'), put('vault/记忆/t.md'), put('.backups/2020-11-24.json'),
  ];
  const contents = keep.map((f) => readFileSync(f, 'utf8'));
  const last = JSON.stringify({ at: midnight });
  const voice = put('.cotutor/voice-diag.jsonl', 'broken');
  let rejected = false;
  try { await pruneHistory(root, date, true); } catch { rejected = true; }
  check('诊断文件损坏时所有记录仍在', rejected && old.every((f) => existsSync(f)));
  const both = JSON.stringify({ at: before }) + '\n' + last;
  writeFileSync(voice, both);
  const dry = await pruneHistory(root, date, false);
  check('预览计数且不写', dry.entries === old.length && dry.voiceRows === 1 && old.every((f) => existsSync(f)) && readFileSync(voice, 'utf8') === both);
  await pruneHistory(root, date, true);
  check('删除旧轮次及其附件', old.every((f) => !existsSync(f)));
  check('保留当天全部内容、日记和记忆', keep.every((f, i) => readFileSync(f, 'utf8') === contents[i]) && readFileSync(voice, 'utf8') === last);
  const again = await pruneHistory(root, date, true);
  check('可重复运行', again.entries === 0 && again.voiceRows === 0);
  for (const bad of ['2020-11-31', '2020-2-1', '9999-12-25']) {
    let threw = false;
    try { checkCutoff(bad); } catch { threw = true; }
    check('拒绝无效日期 ' + bad, threw);
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
done();
