/**
 * 数学真书探针的连续作答路径。孩子可跨组连续写，批改服务只接收一张卷面。
 * 固定转录和屏幕上的笔迹必须按同一顺序排列，留空的组不占识图回复中的行。
 */
import assert from 'node:assert/strict';
import { selectedCell } from './_book-paper-scroll.mjs';
import { pageGroups, pageNumber } from '../src/schema/book-squares.ts';
import { handIn } from './_book-hand-in.mjs';
import { writeBlank } from './_book-squares.mjs';

export const wrongProduct = '8×3=25';
export function batchAnswers(zone, lines) {
  if (zone === '75-1') {
    const [axis, ...rest] = lines.slice(2, 6).join('\n').split('\n');
    return [[lines[0], lines[1].replace('8×3=24', wrongProduct), lines[6]].join('\n'), '8×3=24', rest.join('\n'), axis];
  }
  if (zone === '39-3') {
    const [first, second] = lines;
    return [[...first.split('\n').slice(0, -1), second].join('\n'), first];
  }
  return [lines.join('\n')];
}

export async function probeBatch({ page, pad, q, shot, rows }) {
  const zone = q.id, groups = pageGroups(zone).map(row => row.map(key => pageNumber(zone) + '.' + key));
  const confirm = pad.locator('.bk-paper-confirm');
  const zoom = pad.locator('.bk-blank-zoom');
  const paths = id => pad.locator('.bk-page-field[data-cell="' + id + '"] path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const write = async (i, skip) => {
    let mistaken;
    const values = rows[i].split(' ');
    for (const [j, id] of groups[i].entries()) {
      if (j === skip) continue;
      const mistake = zone === '75-1' && i === 1 && j === 1;
      const strokes = await writeBlank(page, pad, id, mistake ? wrongProduct : values[j]);
      if (mistake) mistaken = strokes;
    }
    return mistaken;
  };
  const passed = new Set();
  let posts = 0, sends = 0;
  const sent = r => { if (r.method() === 'POST' && r.url().includes('/grid-grade?')) posts++; };
  page.on('request', sent);
  const submit = async (ids, mistake) => {
    assert.equal(posts, sends, '滚动、落笔和去补写都不能自动发起批改');
    await shot(zone + '-交卷前' + sends);
    const response = await handIn(page, pad, q);
    assert.equal(posts, ++sends, '点一次只发一次交卷请求');
    assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), ids, '只批本次交的原笔');
    const result = await response.json();
    assert.equal(result.verdict, mistake ? 'retry' : 'correct', JSON.stringify(result));
    for (const id of ids) if (id !== mistake) passed.add(id);
    assert.deepEqual(new Set(result.passed), passed, '跨组批改、订正保留已通过的空');
    assert.equal(result.medal, passed.size === groups.flat().length, '整题完成才颁章');
  };
  try {
    await write(0, zone === '39-3' ? groups[0].length - 1 : undefined);
    if (zone === '75-1') {
      const ink = await paths(groups[0][0]);
      await pad.locator('.bk-page-submit').tap();
      await confirm.waitFor({ timeout: 2000 });
      assert.equal(await zoom.count(), 0);
      assert.equal(await confirm.locator('.bk-paper-resume').innerText(), '去补写');
      assert.equal(await confirm.locator('.bk-paper-anyway').innerText(), '先交');
      assert.equal(posts, 0, '仅提示漏填时不发起批改');
      await shot(zone + '-提示漏填');
      await confirm.locator('.bk-paper-resume').tap();
      assert.equal(await zoom.getAttribute('data-cell'), groups[1][0], '去补写打开第一个未填格');
      assert.deepEqual(await paths(groups[0][0]), ink);
    }
    const original = await write(1);
    if (zone === '75-1') {
      // 空着中间四行，从最后一行交卷，定位较早一行的错式、保留原笔。
      await write(6);
      const mistake = groups[1][1];
      await submit([...groups[0], ...groups[1], ...groups[6]], mistake);
      assert.equal(await selectedCell(pad), mistake);
      assert.deepEqual(await paths(mistake), original, '订正前保留错式的每一笔');
      await shot(zone + '-跨行定位');
      await writeBlank(page, pad, mistake, '8×3=24');
      await submit([mistake]);
      // 四八算式和口诀都写了，故意空着数轴。四行同时交后只需补这一格。
      await write(2, 0);
      for (let i = 3; i < 6; i++) await write(i);
      await submit(groups.slice(2, 6).flat().slice(1));
      assert.equal(await selectedCell(pad), groups[2][0]);
      await shot(zone + '-漏填数轴');
      await writeBlank(page, pad, groups[2][0], rows[2].split(' ')[0]);
      await submit([groups[2][0]]);
    } else if (zone === '39-3') {
      // 同一行的分法、答句和除法必须一致。补最后一格时同一行一起复核。
      await submit([...groups[0].slice(0, -1), ...groups[1]]);
      await writeBlank(page, pad, groups[0].at(-1), rows[0].split(' ').at(-1));
      await submit(groups[0]);
    } else {
      for (let i = 2; i < groups.length; i++) await write(i);
      if (zone === '77-1') assert.equal(groups.flat().length, 45);
      await submit(groups.flat());
    }
    assert.equal(posts, sends);
  } finally {
    page.off('request', sent);
  }
}
