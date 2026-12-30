/**
 * 用二上大卷的合成笔迹验收生产转写和分块解析。先用同一批整册稿运行 probe-book-explanation.mjs
 * 的 --squares --browser webkit --batch --lesson-page 88 或 94，并各给一个空的 --out 目录。
 * node scripts/probe-book-transcription.mjs --batch <88 的输出目录> <94 的输出目录> [--live] [--blank] [--control]
 * 缺省用已知抄录检查分区、提示和格序。--live 会向千问发送模拟答卷及转写提示，按配置计费。
 * 只传探针生成的测试目录，不用家庭图片。--blank 单独测未提交的空白，--control 对照原坐标提示。
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { activities, gradings } from '../tests/_book-current.ts';
import { DICTATION_DEFAULT } from '../src/schema/config.ts';
import { lookAt } from '../src/media/vision.ts';
import { transcript } from '../src/runtime/journal/book-paper-judge.ts';
import { studyAnswers } from './_book-study.mjs';
import { productAnswers } from './_book-connections.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  batch: { type: 'boolean' }, live: { type: 'boolean' }, blank: { type: 'boolean' }, control: { type: 'boolean' },
} });
if (!values.batch || positionals.length !== 2) throw Error('需要 --batch 和二上第 88、94 页两个模拟交卷目录');
const { model } = DICTATION_DEFAULT;

// 两次提交都从实际 HTTP 交卷图恢复。首交去掉未写格，补交只有改动的三格，整张图保留未改的原笔。
function samples(zone, dir, answers) {
  const names = readdirSync(dir).filter(name => name.startsWith('webkit-交卷图-') && name.endsWith('-' + zone + '.json')).sort();
  assert.equal(names.length, 2, zone + ' 需要同一次 --batch 模拟的首交和补交');
  const { page, groups } = activities[zone];
  const ids = groups.flat().map(cell => page + '.' + cell);
  const [first, retry] = names.map(name => {
    const { fields, ids: cells } = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    assert.deepEqual(fields.map(f => f.cell), ids);
    const data = readFileSync(join(dir, name.slice(0, -5) + '.jpg'));
    assert.ok(data.length > 0 && data.length <= 2 * 1024 * 1024);
    return { cells, paper: { fields, image: { data, mime: 'image/jpeg' } } };
  });
  assert.deepEqual(first.cells, ids.filter((_, i) => i !== 36));
  assert.deepEqual(retry.cells, [ids[4], ids[36], ids[zone === '88-1' ? 61 : 157]]);
  const [initial, revisions] = answers.map(text => text.split('\n'));
  const final = new Map(first.cells.map((id, i) => [id, initial[i]]));
  retry.cells.forEach((id, i) => final.set(id, revisions[i]));
  const cases = [
    { ...first, kind: '首交', truth: initial },
    { ...retry, kind: '补交', truth: revisions },
    { paper: retry.paper, kind: '订正后重读整卷', cells: ids, truth: ids.map(id => final.get(id)) },
  ];
  if (values.blank) cases.push({ paper: first.paper, kind: '未交空格诊断', cells: [ids[36]], truth: ['?'] });
  return cases.map(item => ({ zone, dir, ...item }));
}

const cases = [
  ...samples('88-1', positionals[0], studyAnswers('88-1')),
  ...samples('94-2', positionals[1], productAnswers()),
];

async function measure({ zone, dir, kind, cells, truth, paper }, control) {
  assert.equal(truth.length, cells.length);
  assert.ok(truth.every(Boolean));
  const requests = [], before = Date.now();
  let offset = 0;
  const got = await transcript(zone, paper, cells, model, async options => {
    const n = Number(options.prompt.match(/共(\d+)行/)?.[1]);
    const part = { n }, index = requests.push(part), start = offset;
    offset += n;
    if (kind === '首交' || kind === '补交') {
      // 和探针记录的本次模拟输入对照，避免把不同批次的转写图、题稿和笔迹混在一起。
      const stem = join(dir, ['webkit', '识图区', kind === '首交' ? 1 : 2, zone, index].join('-'));
      assert.equal(options.prompt, readFileSync(stem + '.txt', 'utf8'));
      assert.ok(options.image.data.equals(readFileSync(stem + '.jpg')), '识图区图片与模拟交卷不符');
    }
    if (control) {
      // 原提示也有蓝色编号与整卷定位，区别仅在是否给出逐格抄写提示。
      const boxes = new Map(paper.fields.map(f => [f.cell, f.box.map(Math.round)]));
      options.prompt = [...options.prompt.split('\n').slice(0, 4),
        ...cells.slice(start, offset).map((id, i) => (i + 1) + ' [' + boxes.get(id).join(',') + ']')].join('\n');
    }
    const reply = values.live ? await lookAt(options) : {
      ok: true, ms: 0, text: truth.slice(start, offset).map((s, i) => (i + 1) + ':' + s).join('\n'),
    };
    part.ms = reply.ms;
    if (!reply.ok) part.error = reply.error;
    else {
      const lines = reply.text.trim().split(/\r?\n/);
      part.numbered = lines.length === n && lines.every((line, i) =>
        Number(line.normalize('NFKC').trim().match(/^(\d+)\s*:(.+)$/)?.[1]) === i + 1);
    }
    return reply;
  }, gradings[zone].hints);
  assert.equal(offset, cells.length);
  assert.equal(got.length, truth.length);
  const mismatch = got.flatMap((v, i) => v === truth[i] ? [] : [cells[i]]);
  const unavailable = requests.filter(p => !p.numbered).reduce((sum, p) => sum + p.n, 0);
  console.log(JSON.stringify({
    zone, kind, control, model: values.live ? model : '本机替身', requests, elapsed: Date.now() - before,
    cells: cells.length, exact: got.length - mismatch.length, unavailable, mismatch,
  }));
  // 空白格只用于探测模型自行填数的倾向，实际提交不会请求它。对照组也不计入产品结果。
  if (!control && kind !== '未交空格诊断' && (unavailable || mismatch.length)) process.exitCode = 1;
}

for (const sample of cases) await measure(sample, false);
if (values.control) for (const sample of cases) {
  if (sample.kind === '首交' || sample.kind === '未交空格诊断') await measure(sample, true);
}
