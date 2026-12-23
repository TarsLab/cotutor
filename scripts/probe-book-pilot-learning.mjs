#!/usr/bin/env node
/**
 * 二上 73–83 页五道多讲法题的独立对照。开发者运行 node scripts/probe-book-pilot-learning.mjs --out <空目录>，
 * 默认只查材料，加 --live-brain 才用本机额度（5 次口头老师，32 次模拟作答）。同一题每一组都开新会话。
 * 只有 76 页另比较来自孩子端示范层的关键帧，不读取家庭 PDF。最后一行只对得数，做法要逐条复核。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { transformSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { bookGuideAreas } from '../src/chalk/kit/book-guide.ts';
import { parseActivity, renderTutorSection } from '../src/runtime/activity.ts';
import { guideEnd, guideStarts } from '../src/schema/book-explanation.ts';
import { askStudent } from './_book-student.mjs';

const { values: opt } = parseArgs({ options: { out: { type: 'string' }, 'live-brain': { type: 'boolean' } } });
if (!opt.out) throw new Error('需要 --out <空目录>');
const out = resolve(opt.out);
mkdirSync(out, { recursive: true });
assert.equal(readdirSync(out).length, 0, '请用空目录，避免不同批次混在一起');
const write = (name, value) => writeFileSync(join(out, name + '.json'), JSON.stringify(value, null, 2) + '\n');
const read = path => readFileSync(new URL('../grades/grade-2/' + path, import.meta.url), 'utf8');
const pack = JSON.parse(read('textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json'));
const guides = pack.content.pages.flatMap(p => bookGuideAreas(p));
const teacher = renderTutorSection(parseActivity(read('agents/math-tutor/activities/课本.md')).activity);
assert.ok(teacher);
const student = '模拟小学二年级孩子的第一次回答。用一两句口头话说你是怎么算的，最后一行单独用阿拉伯数字写结果。拿不准可以说不知道。';

// 先固定一种已有想法，再只变帮助条件。备选讲法由实验指定，是否真能选中另在孩子端验证。
const tasks = [
  { id: '76-1.3', hit: '右图', alternative: '配十',
    original: '右图小楼梯从上到下有 1、3、5、7、9 个方格，共几个方格？', first: '我没看懂怎么转，我想按排加。',
    fresh: '记分板五行星星从上到下有 4、1、8、6、9 颗，合起来几颗？', answer: 25, spoken: '二十五', next: 28 },
  { id: '77-1', hit: '七个九', alternative: '凑十',
    original: '每天染一瓣梅花，每朵有 9 瓣。染完 7 朵要几天？', first: '前一句口诀我忘了，我会算几个十。',
    fresh: '画册每页有 9 幅画，5 页有几幅？', answer: 63, spoken: '六十三', next: 45 },
  { id: '80-1.4', hit: '十个杯子', alternative: '分成两份',
    original: '一个杯子 9 元，买 10 个要多少钱？', first: '九个我不会算，我会算五个。',
    fresh: '一支钢笔 8 元，买 10 支一共多少元？', answer: 90, spoken: '九十', next: 80 },
  { id: '81-2', hit: '五十六除以八', alternative: '想乘法',
    original: '56 个方格，每 8 格分成一组，能分成几组？', first: '我总分不清横竖，我记得乘法口诀。',
    fresh: '30 个苹果，每袋装 5 个，装满几袋？', answer: 7, spoken: '七', next: 6 },
  { id: '83-1', hit: '每舱四人坐满三舱', alternative: '一舱换两辆',
    original: '3 只轿厢，每只坐 4 人。大家下来改坐每辆 2 人的碰碰车，需要几辆？', first: '我想一只轿厢一只轿厢地换。',
    fresh: '4 盒彩笔，每盒 6 支，重新装成每袋 3 支。能装几袋？', answer: 6, spoken: '六', next: 8 },
];
assert.deepEqual(guides.filter(g => g.script.methods.length > 1).map(g => g.id).sort(), tasks.map(t => t.id));

function noAnswer(t, text) {
  assert.doesNotMatch(text.normalize('NFKC'), new RegExp('\\b' + t.answer + '\\b|' + t.spoken, 'u'), t.id + ' 的提示可能已经给出原题得数，请核查');
}

function excerpt(t, method, from, hint) {
  const steps = method.steps;
  assert.ok(from >= 0 && (!method.forHit || method.forHit === t.hit), t.id + ' 小问不符');
  const end = hint ? guideEnd(steps, from, 'hint') : (guideEnd(steps, from, 'part') ?? steps.length);
  assert.ok(end > from, t.id + ' 缺少 ' + method.id + ' 片段');
  const cues = steps.slice(from, end);
  if (hint) {
    assert.ok(!cues.some(c => c.write?.length), t.id + ' 提示不能示范填格');
    for (const c of cues) noAnswer(t, [c.say, c.caption, c.paper].join(' '));
  }
  return { method: method.id, from, end, text: cues.map(c => c.say).join('') };
}

// 只转译舞台示范和教具依赖的 TSX。离线取帧沿用播放器的几何画面，省略页面样式和 PDF 纹理。
async function stageLayer() {
  const file = new URL('../src/ui/stage/book-explanation.tsx', import.meta.url);
  const hooks = registerHooks({ load(url, context, next) {
    if (!url.startsWith(new URL('./', file).href)) return next(url, context);
    if (url.endsWith('.css')) return { source: '', format: 'module', shortCircuit: true };
    if (!url.endsWith('.tsx')) return next(url, context);
    const source = transformSync(readFileSync(new URL(url), 'utf8'), { loader: 'tsx', jsx: 'automatic', format: 'esm' }).code;
    return { source, format: 'module', shortCircuit: true };
  } });
  try { return await import(file.href); } finally { hooks.deregister(); }
}

async function frames(area, clip) {
  const { BookExplanationLayer, guideNotes } = await stageLayer();
  const { box, rows } = area.script.grids['右图'];
  const width = box[2] - box[0], height = width * rows.length / Math.max(...rows.map(([x, n]) => x + n));
  const sy = height / (box[3] - box[1]);
  const guide = { ...area, sy, images: {} };
  const steps = guide.script.methods.find(m => m.id === clip.method).steps;
  const images = [];
  for (let step = clip.from; step < clip.end; step++) {
    const cue = steps[step];
    assert.equal(cue.grid?.id, '右图');
    for (const fraction of cue.grid.cut === 'move' ? [.5, 1] : [1]) {
      const play = { method: clip.method, from: clip.from, fraction, clip: 'hint' };
      const notes = guideNotes(steps, clip.from, step, guide.box[0]);
      const layer = renderToStaticMarkup(createElement(BookExplanationLayer, { guide, play, step, notes }));
      const view = [box[0] - 10, box[1] * sy - 22, width + 20, height + 32].join(' ');
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="' + view + '">' + layer + '</svg>';
      const canvas = createCanvas(600, 400), ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 600, 400);
      ctx.drawImage(await loadImage(Buffer.from(svg)), 0, 0);
      const name = '76-' + clip.method + '-' + (images.length + 1) + '.png';
      writeFileSync(join(out, name), canvas.toBuffer('image/png'));
      images.push(name);
    }
  }
  return images;
}

const cases = [];
for (const task of tasks) {
  const area = guides.find(g => g.id === task.id);
  const [main, second] = area.script.methods;
  assert.equal(second.id, task.alternative);
  const from = task.hit ? main.steps.findIndex(s => s.hit === task.hit) : 0;
  const starts = guideStarts(area.script, second);
  const other = starts ? starts[from] : 0;
  const normal = excerpt(task, main, from, true);
  const adapted = excerpt(task, second, other, true), full = excerpt(task, second, other, false);
  assert.ok(full.end > adapted.end);
  const views = task.id === '76-1.3' ? { normal: await frames(area, normal), adapted: await frames(area, adapted) } : {};
  cases.push({ task, normal, adapted, full, views });
}
const digest = createHash('sha256').update(JSON.stringify({ teacher, student, cases })).digest('hex');
write('materials', { digest, teacher, student, cases });
if (!opt['live-brain']) process.exit(0);

const results = [], spoken = [];
for (const { task: t, normal, adapted, full, views } of cases) {
  const prior = '题目是「' + t.original + '」\n你说「' + t.first + '」';
  const prompt = '我复习时卡在这道口头题。' + t.original + t.first + '请你只用嘴说一句提示，先让我自己试。';
  const reply = await askStudent(teacher, prompt);
  spoken.push({ id: t.id, model: reply.model, prompt, speech: reply.speech });
  write('oral', spoken);
  noAnswer(t, reply.speech);
  assert.doesNotMatch(reply.speech, /##|\[\[/u, '口头提示不能混入备课或动作');
  const answer = async (group, help, fresh, images = []) => {
    const heard = help ? '\n老师说「' + help + '」' : '';
    const ask = fresh ? '\n换一道新题，自己试。' + t.fresh : '\n现在自己解这道题。';
    const text = prior + heard + ask;
    assert.doesNotMatch(text, /##|备课|建议按钮|\[\[/u);
    const response = await askStudent(student, text, images.map(name => join(out, name)));
    const result = response.speech.split('\n').at(-1).normalize('NFKC').trim();
    const expected = fresh ? t.next : t.answer;
    const correct = /^\d+$/u.test(result) ? Number(result) === expected : null;
    results.push({ id: t.id, group, images, ...response, expected, correct });
    write('results', results);
    console.log(t.id, group, response.model, correct, response.speech);
  };
  await answer('original-oral', reply.speech, false);
  await answer('original-default', normal.text, false);
  await answer('original-adapted', adapted.text, false);
  if (views.normal) {
    await answer('original-default-frames', normal.text, false, views.normal);
    await answer('original-adapted-frames', adapted.text, false, views.adapted);
  }
  await answer('fresh-alone', '', true);
  await answer('fresh-adapted', adapted.text, true);
  await answer('fresh-full', full.text, true);
}
