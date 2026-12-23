/**
 * 数学真书探针的同题合交路径。孩子可跨组连续写，批改服务只接收一张卷面。
 * 固定转录和屏幕上的笔迹必须按同一顺序排列，留空的组不占识图回复中的行。
 */
import assert from 'node:assert/strict';
import { multiplesPlan } from '../src/schema/book-activity.ts';
import { pageGroups, pageNumber } from '../src/schema/book-squares.ts';
import { handIn } from './_book-hand-in.mjs';
import { writeBlank } from './_book-squares.mjs';

export const wrongProduct = '8×3=25';
export function batchAnswers(zone, lines) {
  if (zone === '75-1') {
    const [axis, ...rest] = lines.slice(2, 6).join('\n').split('\n');
    return [[lines[0], lines[1].replace('8×3=24', wrongProduct), lines[6]].join('\n'), '8×3=24', rest.join('\n'), axis];
  }
  if (zone === '39-2' || zone === '39-3') return [lines[1], lines[0]];
  return [lines.join('\n')];
}

export async function probeBatch({ page, pad, q, turns, shot, rows }) {
  const zone = q.id, groups = pageGroups(zone).map(row => row.map(key => pageNumber(zone) + '.' + key));
  const only = pad.locator('.bk-only-group');
  const zoom = pad.locator('.bk-blank-zoom');
  const marks = () => zoom.locator('path').evaluateAll(paths => paths.map(p => p.getAttribute('d')));
  const turn = async i => {
    const at = Number(await pad.getAttribute('data-group'));
    if (at === i) return;
    const button = !multiplesPlan(zone) ? at > i ? '.bk-group-prev' : '.bk-group-next'
      : '.bk-times-' + (Math.abs(at - i) === 1 ? 'peek' : 'jump') + '[data-group="' + i + '"]';
    await pad.locator(button).tap();
    await turns.wait(i);
  };
  const write = async (i, skip) => {
    await turn(i);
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
  const submit = async (ids, { mistake, currentOnly = false } = {}) => {
    assert.equal(posts, sends, '翻组、落笔都不能自动发起批改');
    const count = groups.filter(g => g.some(id => ids.includes(id))).length;
    if (count > 1) assert.equal(await pad.locator('.bk-page-submit small').textContent(), '共 ' + count + ' 组');
    await shot(zone + '-交卷范围' + sends);
    const response = await handIn(page, pad, q, currentOnly ? '.bk-only-group' : '.bk-page-submit');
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
    assert.equal(await only.isVisible(), false);
    const original = await write(1);
    assert.equal(await only.isVisible(), zone !== '39-3', '至少两组可交时才能选择只交本组');
    if (zone === '75-1') {
      // 跳过中间四组。在最后一组交卷，直接选中较早一组的错式，原笔可见。
      await write(6);
      const mistake = groups[1][1];
      await submit([...groups[0], ...groups[1], ...groups[6]], { mistake });
      await turns.wait(1);
      assert.equal(await turns.field(), mistake);
      assert.deepEqual(await marks(), original, '订正前保留错式的每一笔');
      await shot(zone + '-跨组定位');
      await writeBlank(page, pad, mistake, '8×3=24');
      await submit([mistake]);
      await turns.wait(2);
      assert.equal(await pad.locator('.bk-paper-feedback').count(), 0, '自动翻组后收起上一组讲评');
      // 四八算式和口诀都写了，故意空着数轴。四组同时交后只需补这一格。
      await write(2, 0);
      for (let i = 3; i < 6; i++) await write(i);
      await submit(groups.slice(2, 6).flat().slice(1));
      await turns.wait(2);
      assert.equal(await turns.field(), groups[2][0]);
      assert.match(await pad.locator('.bk-paper-feedback').textContent(), /数轴/);
      await shot(zone + '-合交漏填');
      await writeBlank(page, pad, groups[2][0], rows[2].split(' ')[0]);
      await submit([groups[2][0]]);
    } else if (zone === '39-2' || zone === '39-3') {
      // 一次主动选择只交当前组，一次由整行规则暂留未写完的算式。
      await submit(groups[1], { currentOnly: zone === '39-2' });
      await turn(0);
      if (zone === '39-3') await writeBlank(page, pad, groups[0].at(-1), rows[0].split(' ').at(-1));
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
