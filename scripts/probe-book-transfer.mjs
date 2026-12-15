#!/usr/bin/env node
/**
 * 验二上第 76 页「配十」能否用到新题。独立会话分别只读新题、听过随书原话再读新题。
 * node scripts/probe-book-transfer.mjs --live-brain --out <空目录>。用本机千问额度跑六轮。
 * 不读家庭档案，不给模型答案。同一个模型本来就可能会算，须对照两组的做法，不能据此判断孩子学会了。
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { askStudent } from './_book-student.mjs';

const { values: opt } = parseArgs({ options: { out: { type: 'string' }, 'live-brain': { type: 'boolean' } } });
if (!opt.out || !opt['live-brain']) throw new Error('需要 --live-brain --out <空目录>');
mkdirSync(opt.out, { recursive: true });
assert.equal(readdirSync(opt.out).length, 0, '请用空目录，避免不同批次混在一起');

const pack = JSON.parse(readFileSync(new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url), 'utf8'));
const shape = pack.content.pages.find(p => p.page === 81).zones[0].children.find(z => z.id === '76-1.3');
const demo = shape.explanation.methods.find(m => m.id === '配十').steps.map(s => s.say).join('');
assert.ok(demo);
// 首尾可配、要换搭档、只能直接配出一个十。三题不共用历史，防止前一题给后一题线索。
const tasks = [[1, 2, 3, 8, 9], [4, 1, 7, 6, 3], [1, 3, 5, 7, 8]];
const systemBody = '请模拟小学二年级孩子的第一次口头作答，用一两句话说你是怎么算的。最后一行单独用阿拉伯数字写总数。拿不准可以说不知道。';
const results = [];
for (const [i, rows] of tasks.entries()) {
  const question = '五排小旗从上到下分别有' + rows.join('、') + '面，一共有几面？';
  for (const heard of [false, true]) {
    const prompt = (heard ? '上一题老师讲的是「' + demo + '」\n' : '') + '请你自己做这道新题。' + question;
    const id = (i + 1) + (heard ? '-after' : '-before');
    const reply = await askStudent(systemBody, prompt);
    const expected = rows.reduce((a, b) => a + b);
    const correct = Number(reply.speech.split('\n').at(-1)) === expected;
    results.push({ id, ...reply, expected, correct });
    writeFileSync(join(opt.out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
    console.log(id, reply.model, correct, reply.speech);
  }
}
