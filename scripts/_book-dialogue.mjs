/** 数学课本探针。只预置第一句漏算，用孩子实际听到的回复和一句中性提醒分别续答。
 * 两道新题各从改完原题的时刻分开试，第二道只作对照，不让第一道的反馈变成提示。 */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { askStudent } from './_book-student.mjs';
import { checkSum } from './_book-check.ts';

const system = '模拟二年级孩子，接着对话说你现在的想法。第一行用一两句口头话讲做法和结果，拿不准可以说不知道。第二行用阿拉伯数字写自己的算式和等号右边的结果，写不出来就留空。';

export async function dialogue(out, demo, mistake, teach) {
  const students = [];
  async function answer(id, prompt, rows) {
    assert.doesNotMatch(prompt, /##|备课核对|建议按钮|\[\[/u);
    const reply = await askStudent(system, prompt);
    const [spoken, ...rest] = reply.speech.split(/\n+/u);
    assert.ok(spoken.trim());
    students.push({ id, ...reply, rows, check: checkSum(rows, rest.join(' ')) });
    writeFileSync(join(out, 'students.json'), JSON.stringify(students, null, 2) + '\n');
    return spoken;
  }

  const feedback = await teach('mistake', mistake);
  const previous = '刚才听过上一题的讲解「' + demo + '」\n你说「' + mistake + '」\n';
  let guided = previous + '老师说「' + feedback + '」';
  let neutral = previous + '老师说「再看一遍，想好就说。」';
  const flags = [1, 2, 3, 8, 9];
  const retry = await answer('teacher-retry', guided, flags);
  const control = await answer('neutral-retry', neutral, flags);
  let closing = await teach('retry', retry);
  guided += '\n你说「' + retry + '」\n老师说「' + closing + '」';
  neutral += '\n你说「' + control + '」\n老师说「嗯，我听到了。」';
  // 算式只留给验收者。孩子口头还没说得数时，等他回答老师的追问再换题。
  if (/[？?]/u.test(closing)) {
    const finish = await answer('teacher-finish', guided, flags);
    closing = await teach('finish', finish);
    guided += '\n你说「' + finish + '」\n老师说「' + closing + '」';
    assert.doesNotMatch(closing, /[？?]/u, '仍在追问原题，不自动进入新题');
  }

  // 先记录全部首次回答，之后才让老师听到第一道新题的解法。题目和数量在两组间完全相同。
  const tasks = [
    { id: 'flowers', rows: [4, 2, 8, 6, 7], unit: '朵花' },
    { id: 'books', rows: [2, 4, 6, 7, 9], unit: '本书' },
  ];
  let next;
  for (const { id, rows, unit } of tasks) {
    const question = '五排从上到下分别有' + rows.join('、') + unit + '，一共有多少' + unit + '？';
    const task = '\n请自己试这道新题。' + question;
    const first = await answer('teacher-' + id, guided + task, rows);
    await answer('neutral-' + id, neutral + task, rows);
    next ??= { task, first, rows, text: '我又自己做了一道口头题。' + question + first };
  }
  const question = await teach('fresh', next.text);
  if (/[?？]/u.test(question)) {
    const follow = await answer('teacher-clarify', guided + next.task + '\n你说「' + next.first + '」\n老师问「' + question + '」', next.rows);
    await teach('clarify', follow);
  }
}
